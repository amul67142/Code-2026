"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getMyProfile } from "@/app/(app)/settings/profile/actions";
import { format, subDays, isAfter } from "date-fns";
import {
  buildTeamReport,
  istDay,
  type ReportActivity,
  type ReportLead,
  type TeamReport,
} from "@/lib/reports/team";

export async function getDashboardMetrics(days: number = 30) {
  const supabase = await createClient();
  const profileRes = await getMyProfile();
  if (!profileRes || !profileRes.profile) return redirect("/login");
  const profile = profileRes.profile;

  // Calculate the cutoff date
  const cutoffDate = periodStart(days);

  // Fetch leads
  // Since we might have more than 1000 leads, we should technically paginate,
  // but for the sake of simplicity in this phase, we fetch up to 10000.
  const { data: leads, error: leadsError } = await supabase
    .from("leads")
    .select(`
      id,
      source,
      created_at,
      stage:pipeline_stages(id, name, color),
      assigned_user:users!leads_assigned_to_id_fkey(id, name)
    `)
    .eq("company_id", profile.company_id)
    .limit(10000);

  if (leadsError) {
    console.error("Error fetching leads for reports:", leadsError);
    throw new Error("Failed to fetch report data");
  }

  // Filter leads within the date range (if needed, though usually you query it. 
  // We'll query all and filter in memory so we can also show "All Time" easily)
  const filteredLeads = leads?.filter(lead => 
    days === 0 ? true : isAfter(new Date(lead.created_at), cutoffDate)
  ) || [];

  // 1. Trend Metrics (Leads created per day)
  const trendsMap: Record<string, number> = {};
  filteredLeads.forEach(lead => {
    const dateStr = format(new Date(lead.created_at), "MMM dd");
    trendsMap[dateStr] = (trendsMap[dateStr] || 0) + 1;
  });
  // Sort by date could be tricky with just "MMM dd", but let's trust the insertion order or sort the original array.
  const sortedLeadsForTrend = [...filteredLeads].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const orderedTrendsMap: Record<string, number> = {};
  sortedLeadsForTrend.forEach(lead => {
    const dateStr = format(new Date(lead.created_at), "MMM dd");
    orderedTrendsMap[dateStr] = (orderedTrendsMap[dateStr] || 0) + 1;
  });
  const trendMetrics = Object.entries(orderedTrendsMap).map(([date, count]) => ({
    date,
    count
  }));

  // 2. Pipeline Metrics (Leads by Stage)
  const pipelineMap: Record<string, { count: number; color: string }> = {};
  filteredLeads.forEach(lead => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stage = lead.stage as any;
    if (stage) {
      const name = stage.name;
      if (!pipelineMap[name]) {
        pipelineMap[name] = { count: 0, color: stage.color || "#3b82f6" };
      }
      pipelineMap[name].count += 1;
    } else {
      if (!pipelineMap["Unassigned Stage"]) pipelineMap["Unassigned Stage"] = { count: 0, color: "#cbd5e1" };
      pipelineMap["Unassigned Stage"].count += 1;
    }
  });
  const pipelineMetrics = Object.entries(pipelineMap).map(([name, data]) => ({
    name,
    count: data.count,
    fill: data.color
  })).sort((a, b) => b.count - a.count);

  // 3. Source Metrics
  const sourceMap: Record<string, number> = {};
  filteredLeads.forEach(lead => {
    const source = (lead.source || "UNKNOWN").replace(/_/g, " ");
    sourceMap[source] = (sourceMap[source] || 0) + 1;
  });
  const sourceMetrics = Object.entries(sourceMap).map(([name, value]) => ({
    name,
    value
  })).sort((a, b) => b.value - a.value);

  // 4. Agent Metrics
  const agentMap: Record<string, number> = {};
  filteredLeads.forEach(lead => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const agent = lead.assigned_user as any;
    const name = agent ? agent.name : "Unassigned";
    agentMap[name] = (agentMap[name] || 0) + 1;
  });
  const agentMetrics = Object.entries(agentMap).map(([name, count]) => ({
    name,
    count
  })).sort((a, b) => b.count - a.count);

  return {
    totalLeads: filteredLeads.length,
    trendMetrics,
    pipelineMetrics,
    sourceMetrics,
    agentMetrics
  };
}

/** Start of the period: "Today" (1) starts at midnight India time. */
function periodStart(days: number): Date {
  if (days === 1) return new Date(`${istDay(new Date())}T00:00:00+05:30`);
  return subDays(new Date(), days);
}

// ── Team report: per salesperson (lib/reports/team.ts) ─────────
const PAGE = 1000; // the most PostgREST returns in one request
const SEES_TEAM = new Set(["SUPER_ADMIN", "ADMIN", "TEAM_LEAD"]);

/** Load every row of a query, a page at a time. */
async function loadAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const all: T[] = [];
  for (;;) {
    const { data, error } = await page(all.length, all.length + PAGE - 1);
    if (error) throw error;
    all.push(...(data || []));
    if (!data || data.length < PAGE) return all;
  }
}

/**
 * What each salesperson did in the period and where their leads stand now.
 * `days`: 1 is today, 7 the last 7 days including today, 0 all time.
 * Admins and team leads see everyone; an agent sees only themselves.
 */
export async function getTeamReport(days: number = 30): Promise<TeamReport> {
  const supabase = await createClient();
  const profileRes = await getMyProfile();
  if (!profileRes || !profileRes.profile) return redirect("/login");
  const profile = profileRes.profile;
  const companyId = profile.company_id;

  const now = new Date();
  const today = istDay(now);
  let from: string | null = null;
  if (days > 0) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (Math.floor(days) - 1));
    from = d.toISOString().slice(0, 10);
  }
  const fromIso = from ? new Date(`${from}T00:00:00+05:30`).toISOString() : null;

  try {
    const [users, stages, leads, activities, overdue] = await Promise.all([
      supabase.from("users").select("id, name, role").eq("company_id", companyId).then((r) => r.data || []),
      supabase
        .from("pipeline_stages")
        .select("id, name, is_won, is_terminal")
        .eq("company_id", companyId)
        .then((r) => r.data || []),
      loadAll<ReportLead & { projects: { name: string | null } | null }>((a, b) =>
        supabase
          .from("leads")
          .select(
            "id, name, assigned_to_id, created_at, is_qualified, stage_id, source, status_1, status_2, status_3, status_4, status_5, status_6, projects(name)"
          )
          .eq("company_id", companyId)
          .is("deleted_at", null)
          .not("assigned_to_id", "is", null)
          .order("id")
          .range(a, b) as unknown as PromiseLike<{
            data: (ReportLead & { projects: { name: string | null } | null })[] | null;
            error: unknown;
          }>
      ),
      loadAll<ReportActivity & { leads: { name: string | null } | null }>((a, b) => {
        let q = supabase
          .from("activities")
          .select("lead_id, user_id, type, description, metadata, created_at, leads!inner(company_id, name)")
          .eq("leads.company_id", companyId)
          .in("type", ["ASSIGNMENT", "NOTE", "CALL", "TASK_COMPLETED", "STAGE_CHANGE"])
          .order("created_at", { ascending: true })
          .order("id", { ascending: true });
        if (fromIso) q = q.gte("created_at", fromIso);
        return q.range(a, b) as unknown as PromiseLike<{
          data: (ReportActivity & { leads: { name: string | null } | null })[] | null;
          error: unknown;
        }>;
      }),
      supabase
        .from("tasks")
        .select("assigned_to_id")
        .eq("company_id", companyId)
        .eq("status", "PENDING")
        .lt("due_at", now.toISOString())
        .limit(5000)
        .then((r) => r.data || []),
    ]);

    const overdueTasksByUser: Record<string, number> = {};
    for (const t of overdue) overdueTasksByUser[t.assigned_to_id] = (overdueTasksByUser[t.assigned_to_id] || 0) + 1;

    // Leads updated in the period that already had a status before it: their
    // updates are follow-ups, not first contacts.
    const priorStatusLeads = new Set<string>();
    if (fromIso) {
      const touched = [
        ...new Set(
          activities.filter((a) => a.type === "NOTE" && a.description?.startsWith("Updated status")).map((a) => a.lead_id)
        ),
      ];
      for (let i = 0; i < touched.length; i += 200) {
        const { data } = await supabase
          .from("activities")
          .select("lead_id")
          .eq("type", "NOTE")
          .like("description", "Updated status%")
          .lt("created_at", fromIso)
          .in("lead_id", touched.slice(i, i + 200))
          .limit(5000);
        for (const row of data || []) priorStatusLeads.add(row.lead_id);
      }
    }

    const report = buildTeamReport({
      from,
      now,
      users,
      stages,
      leads: leads.map(({ projects, ...l }) => ({ ...l, project_name: projects?.name ?? null })),
      activities: activities.map((a) => ({ ...a, lead_name: a.leads?.name ?? null })),
      overdueTasksByUser,
      priorStatusLeads,
    });

    // An agent sees their own numbers, not the team's.
    if (!SEES_TEAM.has(profile.role)) {
      const mine = report.agents.filter((a) => a.id === profile.id);
      return {
        ...report,
        agents: mine,
        daily: { [profile.id]: report.daily[profile.id] || [] },
        statuses: { [profile.id]: report.statuses[profile.id] || [] },
        history: { [profile.id]: report.history[profile.id] || [] },
        historyTotal: report.historyTotal[profile.id] ? { [profile.id]: report.historyTotal[profile.id] } : {},
        assigned: { [profile.id]: report.assigned[profile.id] || [] },
        assignedTotal: report.assignedTotal[profile.id] ? { [profile.id]: report.assignedTotal[profile.id] } : {},
      };
    }
    return report;
  } catch (err) {
    console.error("getTeamReport error:", err);
    throw new Error("Failed to load the team report");
  }
}

// ── Email Analytics (message_log, channel = EMAIL) ──────────────
export async function getEmailAnalytics(days: number = 30) {
  const supabase = await createClient();
  const profileRes = await getMyProfile();
  if (!profileRes || !profileRes.profile) return redirect("/login");
  const profile = profileRes.profile;

  const cutoffDate = periodStart(days);

  const { data: messages, error } = await supabase
    .from("message_log")
    .select("status, is_auto, created_at")
    .eq("company_id", profile.company_id)
    .eq("channel", "EMAIL")
    .limit(10000);

  if (error) {
    console.error("getEmailAnalytics error:", error);
    // Table may not exist yet (migration not run) — return zeros gracefully
    return emptyEmailAnalytics();
  }

  const filtered = (messages || []).filter((m) =>
    days === 0 ? true : isAfter(new Date(m.created_at), cutoffDate)
  );

  const has = (statuses: string[]) =>
    filtered.filter((m) => statuses.includes(m.status)).length;

  const total = filtered.length;
  const sent = has(["SENT", "DELIVERED", "OPENED", "REPLIED"]); // successfully sent
  const delivered = has(["DELIVERED", "OPENED", "REPLIED"]);
  const opened = has(["OPENED", "REPLIED"]);
  const replied = has(["REPLIED"]);
  const failed = has(["FAILED", "BOUNCED"]);

  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

  // Daily trend of emails sent
  const trendMap: Record<string, number> = {};
  [...filtered]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .forEach((m) => {
      const d = format(new Date(m.created_at), "MMM dd");
      trendMap[d] = (trendMap[d] || 0) + 1;
    });
  const trend = Object.entries(trendMap).map(([date, count]) => ({ date, count }));

  return {
    total,
    sent,
    delivered,
    opened,
    replied,
    failed,
    deliveryRate: pct(delivered, sent),
    openRate: pct(opened, sent),
    replyRate: pct(replied, sent),
    trend,
  };
}

function emptyEmailAnalytics() {
  return {
    total: 0, sent: 0, delivered: 0, opened: 0, replied: 0, failed: 0,
    deliveryRate: 0, openRate: 0, replyRate: 0, trend: [] as { date: string; count: number }[],
  };
}

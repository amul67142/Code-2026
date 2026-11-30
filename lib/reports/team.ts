/**
 * Per-salesperson report: what each agent did, day by day, and where their
 * leads stand now. Pure functions over rows the reports action loads, so the
 * rules can be checked without a database (scripts/check-team-report.mts).
 *
 * Where the numbers come from:
 *   - Assigned: ASSIGNMENT activities (metadata.assigned_to_id). A lead that
 *     never got one, like a CSV import, counts on the day it was created.
 *   - Status updates: the "Updated status — Status N: …" line written each
 *     time an agent saves statuses (a save that only clears counts as none).
 *     The first status ever saved on a lead is its first contact; every later
 *     one is a follow-up, whatever slot the agent typed it into. Some agents
 *     overwrite Status 1 on every call, so the slot number can't be trusted.
 *   - Calls, tasks done, stage moves: CALL, TASK_COMPLETED and STAGE_CHANGE
 *     activities by that user.
 *   - First response: from the assignment to that agent's first status update
 *     on the lead.
 * Days are India days (Asia/Kolkata).
 */

export interface ReportActivity {
  lead_id: string;
  user_id: string | null;
  type: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  lead_name?: string | null;
}

export interface ReportLead {
  id: string;
  name: string | null;
  assigned_to_id: string | null;
  created_at: string;
  is_qualified: boolean | null;
  stage_id: string | null;
  source?: string | null;
  project_name?: string | null;
  status_1?: string | null;
  status_2?: string | null;
  status_3?: string | null;
  status_4?: string | null;
  status_5?: string | null;
  status_6?: string | null;
}

export interface ReportStage {
  id: string;
  name: string;
  is_won: boolean | null;
  is_terminal: boolean | null;
}

export interface ReportUser {
  id: string;
  name: string | null;
  role: string | null;
}

export interface DayRow {
  day: string; // YYYY-MM-DD, India time
  assigned: number;
  statusUpdates: number;
  firstContacts: number;
  followUps: number;
  calls: number;
  tasksDone: number;
  stageMoves: number;
  leadsWorked: number;
}

export interface AgentRow {
  id: string;
  name: string;
  role: string | null;
  // In the period
  assigned: number;
  leadsWorked: number;
  statusUpdates: number;
  firstContacts: number;
  followUps: number;
  calls: number;
  tasksDone: number;
  stageMoves: number;
  /** Median minutes from assignment to first status update, or null. */
  medianFirstResponseMins: number | null;
  /** Leads assigned in the period that got a first status update. */
  contactedOfAssigned: number;
  // Their leads now
  holding: number;
  untouched: number;
  qualified: number;
  siteVisits: number;
  won: number;
  lost: number;
  overdueTasks: number;
}

export interface StatusCount {
  status: string;
  count: number;
}

/** What an action was, for the history filter. */
export type ActionKind = "first" | "followup" | "call" | "task" | "stage" | "note";

export interface HistoryAction {
  at: string;
  kind: ActionKind;
  leadId: string;
  leadName: string | null;
  text: string;
}

/** Most actions kept per person, newest first. */
export const HISTORY_MAX = 3000;

/** One lead given to a salesperson, and what happened to it. */
export interface AssignedLead {
  leadId: string;
  leadName: string | null;
  assignedAt: string;
  project: string | null;
  source: string | null;
  /** Latest status now, or null if none yet. */
  status: string | null;
  stage: string | null;
  /** Minutes from assignment to their first status update; null if none. */
  responseMins: number | null;
  /** Someone else holds the lead now (name), or null if it is still theirs. */
  nowWith: string | null;
}

/** Most assigned leads listed per person, newest first. */
export const ASSIGNED_LIST_MAX = 1000;

export interface TeamReport {
  from: string | null; // first day included, or null for all time
  to: string; // today
  agents: AgentRow[];
  daily: Record<string, DayRow[]>;
  statuses: Record<string, StatusCount[]>;
  /** Everything each person did in the period, newest first. */
  history: Record<string, HistoryAction[]>;
  /** People whose history was cut at HISTORY_MAX: their full count. */
  historyTotal: Record<string, number>;
  /** Leads assigned in the period, per person, newest first. */
  assigned: Record<string, AssignedLead[]>;
  /** People whose list was cut at ASSIGNED_LIST_MAX: their full count. */
  assignedTotal: Record<string, number>;
}

const IST_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
export const istDay = (iso: string | Date) => IST_DAY.format(typeof iso === "string" ? new Date(iso) : iso);

/** Slots filled by one "Updated status — …" line, cleared ones left out. */
export function statusSlotsSet(description: string | null | undefined): number[] {
  if (!description || !description.startsWith("Updated status")) return [];
  const slots: number[] = [];
  const re = /(?:— |, )Status ([1-6]): (?!cleared\b)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(description))) slots.push(Number(m[1]));
  return slots;
}

function latest(l: ReportLead): string | null {
  for (const v of [l.status_6, l.status_5, l.status_4, l.status_3, l.status_2, l.status_1]) {
    const s = (v || "").trim();
    if (s) return s;
  }
  return null;
}

const SITE_VISIT = /site\s*vis?i?t|booked\s+a\s+visit|\bappt\b/i;
const LOST_STATUS = /^(lost|not interested|junk|dead|disqualified)$/i;
const LOST_STAGE = /lost|disqualif|junk|dead|reject/i;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2);
}

const emptyDay = (day: string): DayRow => ({
  day,
  assigned: 0,
  statusUpdates: 0,
  firstContacts: 0,
  followUps: 0,
  calls: 0,
  tasksDone: 0,
  stageMoves: 0,
  leadsWorked: 0,
});

/** Every day from `from` to `to`, inclusive. */
function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function buildTeamReport(input: {
  /** First India day included, or null for all time. */
  from: string | null;
  now: Date;
  users: ReportUser[];
  leads: ReportLead[];
  stages: ReportStage[];
  /** Activities in the period (created on or after `from`). */
  activities: ReportActivity[];
  /** Open tasks past their due time, per assignee, right now. */
  overdueTasksByUser: Record<string, number>;
  /** Leads that already had a status update before the period began. */
  priorStatusLeads?: Set<string>;
}): TeamReport {
  const { from, now, users, leads, stages, activities } = input;
  const today = istDay(now);
  const inRange = (iso: string) => !from || istDay(iso) >= from;
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const leadById = new Map(leads.map((l) => [l.id, l]));

  const rows = new Map<string, AgentRow>();
  const daily = new Map<string, Map<string, DayRow>>();
  const worked = new Map<string, Map<string, Set<string>>>(); // user -> day -> leads
  const workedAll = new Map<string, Set<string>>();
  const history = new Map<string, HistoryAction[]>();

  const row = (id: string): AgentRow => {
    let r = rows.get(id);
    if (!r) {
      const u = users.find((x) => x.id === id);
      r = {
        id,
        name: u?.name || "Unknown user",
        role: u?.role ?? null,
        assigned: 0,
        leadsWorked: 0,
        statusUpdates: 0,
        firstContacts: 0,
        followUps: 0,
        calls: 0,
        tasksDone: 0,
        stageMoves: 0,
        medianFirstResponseMins: null,
        contactedOfAssigned: 0,
        holding: 0,
        untouched: 0,
        qualified: 0,
        siteVisits: 0,
        won: 0,
        lost: 0,
        overdueTasks: input.overdueTasksByUser[id] || 0,
      };
      rows.set(id, r);
    }
    return r;
  };
  const dayRow = (userId: string, day: string): DayRow => {
    let m = daily.get(userId);
    if (!m) daily.set(userId, (m = new Map()));
    let d = m.get(day);
    if (!d) m.set(day, (d = emptyDay(day)));
    return d;
  };
  const markWorked = (userId: string, day: string, leadId: string) => {
    let byDay = worked.get(userId);
    if (!byDay) worked.set(userId, (byDay = new Map()));
    let set = byDay.get(day);
    if (!set) byDay.set(day, (set = new Set()));
    set.add(leadId);
    let all = workedAll.get(userId);
    if (!all) workedAll.set(userId, (all = new Set()));
    all.add(leadId);
  };
  const pushHistory = (userId: string, a: ReportActivity, kind: ActionKind, text: string) => {
    let list = history.get(userId);
    if (!list) history.set(userId, (list = []));
    list.push({ at: a.created_at, kind, leadId: a.lead_id, leadName: a.lead_name ?? leadById.get(a.lead_id)?.name ?? null, text });
  };

  // Agents and team leads always get a row, even on a quiet day.
  for (const u of users) if (u.role === "AGENT" || u.role === "TEAM_LEAD") row(u.id);

  // ── Assignments in the period ──
  const assignedAt = new Map<string, string>(); // `${lead}|${user}` -> earliest time
  for (const a of activities) {
    if (a.type !== "ASSIGNMENT") continue;
    const to = a.metadata && typeof a.metadata.assigned_to_id === "string" ? a.metadata.assigned_to_id : null;
    if (!to || !inRange(a.created_at)) continue;
    const key = `${a.lead_id}|${to}`;
    if (!assignedAt.has(key) || a.created_at < assignedAt.get(key)!) assignedAt.set(key, a.created_at);
  }
  // Leads with no assignment record at all (CSV import, added by hand).
  const hasAssignment = new Set(
    activities.filter((a) => a.type === "ASSIGNMENT").map((a) => a.lead_id)
  );
  for (const l of leads) {
    if (!l.assigned_to_id || hasAssignment.has(l.id) || !inRange(l.created_at)) continue;
    const key = `${l.id}|${l.assigned_to_id}`;
    if (!assignedAt.has(key)) assignedAt.set(key, l.created_at);
  }
  for (const [key, at] of assignedAt) {
    const userId = key.split("|")[1];
    row(userId).assigned++;
    dayRow(userId, istDay(at)).assigned++;
  }

  // ── What each user did ──
  const firstUpdate = new Map<string, string>(); // `${lead}|${user}` -> first status update
  const contacted = new Set(input.priorStatusLeads || []); // leads with a status already
  const ordered = [...activities].sort((x, y) => (x.created_at < y.created_at ? -1 : x.created_at > y.created_at ? 1 : 0));
  for (const a of ordered) {
    if (!a.user_id || !inRange(a.created_at)) continue;
    const day = istDay(a.created_at);
    if (a.type === "NOTE") {
      const slots = statusSlotsSet(a.description);
      if (!slots.length) {
        // A plain note: part of their history, not a status update.
        if (a.description && !a.description.startsWith("Updated status")) pushHistory(a.user_id, a, "note", a.description);
        continue;
      }
      const r = row(a.user_id);
      const d = dayRow(a.user_id, day);
      r.statusUpdates++;
      d.statusUpdates++;
      const isFollowUp = contacted.has(a.lead_id);
      if (isFollowUp) {
        r.followUps++;
        d.followUps++;
      } else {
        contacted.add(a.lead_id);
        r.firstContacts++;
        d.firstContacts++;
      }
      markWorked(a.user_id, day, a.lead_id);
      const key = `${a.lead_id}|${a.user_id}`;
      if (!firstUpdate.has(key) || a.created_at < firstUpdate.get(key)!) firstUpdate.set(key, a.created_at);
      pushHistory(a.user_id, a, isFollowUp ? "followup" : "first", (a.description || "").replace(/^Updated status — /, ""));
    } else if (a.type === "CALL") {
      row(a.user_id).calls++;
      dayRow(a.user_id, day).calls++;
      markWorked(a.user_id, day, a.lead_id);
      pushHistory(a.user_id, a, "call", a.description || "Call logged");
    } else if (a.type === "TASK_COMPLETED") {
      row(a.user_id).tasksDone++;
      dayRow(a.user_id, day).tasksDone++;
      markWorked(a.user_id, day, a.lead_id);
      pushHistory(a.user_id, a, "task", a.description || "Task completed");
    } else if (a.type === "STAGE_CHANGE") {
      row(a.user_id).stageMoves++;
      dayRow(a.user_id, day).stageMoves++;
      markWorked(a.user_id, day, a.lead_id);
      pushHistory(a.user_id, a, "stage", a.description || "Stage changed");
    }
  }
  for (const [userId, byDay] of worked) {
    for (const [day, set] of byDay) dayRow(userId, day).leadsWorked = set.size;
    row(userId).leadsWorked = workedAll.get(userId)?.size || 0;
  }

  // ── First response: assignment to the agent's first status update ──
  const responses = new Map<string, number[]>();
  for (const [key, at] of assignedAt) {
    const userId = key.split("|")[1];
    const first = firstUpdate.get(key);
    if (!first || first < at) continue;
    row(userId).contactedOfAssigned++;
    let list = responses.get(userId);
    if (!list) responses.set(userId, (list = []));
    list.push((new Date(first).getTime() - new Date(at).getTime()) / 60000);
  }
  for (const [userId, mins] of responses) row(userId).medianFirstResponseMins = median(mins);

  // ── Their leads now ──
  const statusCounts = new Map<string, Map<string, number>>();
  for (const l of leads) {
    if (!l.assigned_to_id) continue;
    const r = row(l.assigned_to_id);
    const status = latest(l);
    const stage = l.stage_id ? stageById.get(l.stage_id) : undefined;
    r.holding++;
    if (!status) r.untouched++;
    if (l.is_qualified) r.qualified++;
    if (stage?.is_won) r.won++;
    else if ((status && LOST_STATUS.test(status)) || (stage && (stage.is_terminal || LOST_STAGE.test(stage.name)))) r.lost++;
    else if ((status && SITE_VISIT.test(status)) || (stage && SITE_VISIT.test(stage.name))) r.siteVisits++;
    let m = statusCounts.get(l.assigned_to_id);
    if (!m) statusCounts.set(l.assigned_to_id, (m = new Map()));
    const key = status || "No status yet";
    m.set(key, (m.get(key) || 0) + 1);
  }

  // ── Shape the output ──
  const firstDay = from || [...daily.values()].flatMap((m) => [...m.keys()]).sort()[0] || today;
  const allDays = daysBetween(firstDay, today);
  const known = new Set(users.map((u) => u.id));
  const agents = [...rows.values()]
    // People no longer in the company (old assignment records) stay out, and
    // so do users with nothing at all, like an admin who never sold.
    .filter((r) => known.has(r.id))
    .filter((r) => r.role === "AGENT" || r.role === "TEAM_LEAD" || r.holding || r.assigned || r.statusUpdates || r.calls)
    .sort((a, b) => b.statusUpdates - a.statusUpdates || b.assigned - a.assigned || a.name.localeCompare(b.name));

  const dailyOut: Record<string, DayRow[]> = {};
  const statusesOut: Record<string, StatusCount[]> = {};
  const historyOut: Record<string, HistoryAction[]> = {};
  const historyTotal: Record<string, number> = {};
  const assignedOut: Record<string, AssignedLead[]> = {};
  const assignedTotal: Record<string, number> = {};
  const userName = new Map(users.map((u) => [u.id, u.name || "Unnamed"]));
  const byUser = new Map<string, AssignedLead[]>();
  // A lead no longer assigned to anyone is not in `leads`; its name is still
  // on the activity rows.
  const nameFromActivity = new Map(activities.map((a) => [a.lead_id, a.lead_name ?? null]));
  for (const [key, at] of assignedAt) {
    const [leadId, userId] = key.split("|");
    const lead = leadById.get(leadId);
    const stage = lead?.stage_id ? stageById.get(lead.stage_id) : undefined;
    const first = firstUpdate.get(key);
    let list = byUser.get(userId);
    if (!list) byUser.set(userId, (list = []));
    list.push({
      leadId,
      leadName: lead?.name ?? nameFromActivity.get(leadId) ?? null,
      assignedAt: at,
      project: lead?.project_name ?? null,
      source: lead?.source ?? null,
      status: lead ? latest(lead) : null,
      stage: stage?.name ?? null,
      responseMins: first && first >= at ? Math.round((new Date(first).getTime() - new Date(at).getTime()) / 60000) : null,
      nowWith: lead?.assigned_to_id && lead.assigned_to_id !== userId ? userName.get(lead.assigned_to_id) || "someone else" : null,
    });
  }
  for (const a of agents) {
    const m = daily.get(a.id);
    // Newest day first; the last 90 days at most so a long range stays readable.
    dailyOut[a.id] = allDays
      .slice(-90)
      .map((d) => m?.get(d) || emptyDay(d))
      .reverse();
    statusesOut[a.id] = [...(statusCounts.get(a.id) || new Map()).entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((x, y) => y.count - x.count);
    const did = (history.get(a.id) || []).sort((x, y) => (x.at < y.at ? 1 : -1));
    if (did.length > HISTORY_MAX) historyTotal[a.id] = did.length;
    historyOut[a.id] = did.slice(0, HISTORY_MAX);
    const mine = (byUser.get(a.id) || []).sort((x, y) => (x.assignedAt < y.assignedAt ? 1 : -1));
    if (mine.length > ASSIGNED_LIST_MAX) assignedTotal[a.id] = mine.length;
    assignedOut[a.id] = mine.slice(0, ASSIGNED_LIST_MAX);
  }

  return {
    from,
    to: today,
    agents,
    daily: dailyOut,
    statuses: statusesOut,
    history: historyOut,
    historyTotal,
    assigned: assignedOut,
    assignedTotal,
  };
}

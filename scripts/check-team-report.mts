/**
 * Checks the per-salesperson report rules (lib/reports/team.ts) on made-up
 * rows, then prints the real report for each company, read-only.
 *
 *   npx tsx scripts/check-team-report.mts           # rules only
 *   npx tsx scripts/check-team-report.mts --live    # also the live numbers
 */
import { buildTeamReport, statusSlotsSet, type ReportActivity } from "../lib/reports/team";

let fail = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n      got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}

// ── Parsing a status line ──
check("slot 1 and 2", statusSlotsSet("Updated status — Status 1: Contacted, Status 2: Follow Up (call at 5, maybe)"), [1, 2]);
check("cleared slot ignored", statusSlotsSet("Updated status — Status 2: cleared, Status 3: Interested"), [3]);
check("not a status line", statusSlotsSet("Stage moved to Contacted"), []);
check("remark with a comma does not add a slot", statusSlotsSet("Updated status — Status 1: Lost (said no, Status later)"), [1]);

// ── A small team ──
const at = (d: string, hm = "10:00") => new Date(`${d}T${hm}:00+05:30`).toISOString();
const users = [
  { id: "a1", name: "Asha", role: "AGENT" },
  { id: "b2", name: "Bilal", role: "AGENT" },
  { id: "ad", name: "Owner", role: "ADMIN" },
];
const stages = [
  { id: "s0", name: "New", is_won: false, is_terminal: false },
  { id: "s1", name: "Site Visit Scheduled", is_won: false, is_terminal: false },
  { id: "s9", name: "Won", is_won: true, is_terminal: true },
];
const leads = [
  { id: "L1", name: "One", assigned_to_id: "a1", created_at: at("2026-11-27", "09:00"), is_qualified: true, stage_id: "s1", status_1: "Contacted", status_2: "Site Visit Scheduled" },
  { id: "L2", name: "Two", assigned_to_id: "a1", created_at: at("2026-11-28", "09:00"), is_qualified: false, stage_id: "s0" },
  { id: "L3", name: "Three", assigned_to_id: "b2", created_at: at("2026-11-28", "09:00"), is_qualified: null, stage_id: "s9", status_1: "Booking Done" },
  { id: "L4", name: "Imported", assigned_to_id: "b2", created_at: at("2026-11-29", "08:00"), is_qualified: null, stage_id: "s0" },
];
const activities: ReportActivity[] = [
  { lead_id: "L1", user_id: null, type: "ASSIGNMENT", description: "auto", metadata: { assigned_to_id: "a1" }, created_at: at("2026-11-27", "09:00") },
  { lead_id: "L1", user_id: "a1", type: "NOTE", description: "Updated status — Status 1: Contacted", metadata: {}, created_at: at("2026-11-27", "09:30") },
  { lead_id: "L1", user_id: "a1", type: "NOTE", description: "Updated status — Status 2: Site Visit Scheduled", metadata: {}, created_at: at("2026-11-28", "11:00") },
  { lead_id: "L2", user_id: null, type: "ASSIGNMENT", description: "auto", metadata: { assigned_to_id: "a1" }, created_at: at("2026-11-28", "09:00") },
  { lead_id: "L3", user_id: null, type: "ASSIGNMENT", description: "auto", metadata: { assigned_to_id: "b2" }, created_at: at("2026-11-28", "09:00") },
  { lead_id: "L3", user_id: "b2", type: "NOTE", description: "Updated status — Status 1: Booking Done", metadata: {}, created_at: at("2026-11-28", "13:00") },
  { lead_id: "L3", user_id: "b2", type: "CALL", description: "Call logged", metadata: {}, created_at: at("2026-11-28", "12:55") },
  { lead_id: "L3", user_id: "b2", type: "STAGE_CHANGE", description: "Stage moved to Won", metadata: {}, created_at: at("2026-11-28", "13:05") },
  { lead_id: "L1", user_id: "ad", type: "NOTE", description: "Some note", metadata: {}, created_at: at("2026-11-28", "14:00") },
];

const r = buildTeamReport({
  from: "2026-11-27",
  now: new Date(at("2026-11-29", "18:00")),
  users,
  leads,
  stages,
  activities,
  overdueTasksByUser: { b2: 2 },
});
const A = r.agents.find((x) => x.id === "a1")!;
const B = r.agents.find((x) => x.id === "b2")!;

check("admin with nothing stays out", r.agents.some((x) => x.id === "ad"), false);
check("Asha assigned 2", A.assigned, 2);
check("Asha 2 updates: 1 first contact, 1 follow-up", [A.statusUpdates, A.firstContacts, A.followUps], [2, 1, 1]);
check("Asha worked 1 lead", A.leadsWorked, 1);
check("Asha first response 30 min", A.medianFirstResponseMins, 30);
check("Asha contacted 1 of 2", A.contactedOfAssigned, 1);
check("Asha now: holding 2, untouched 1, qualified 1, site visit 1", [A.holding, A.untouched, A.qualified, A.siteVisits], [2, 1, 1, 1]);
check("Bilal: imported lead counts as assigned on its day", B.assigned, 2);
check("Bilal calls 1, stage moves 1, won 1, overdue 2", [B.calls, B.stageMoves, B.won, B.overdueTasks], [1, 1, 1, 2]);
check("Bilal first response 4 h", B.medianFirstResponseMins, 240);
check("days: newest first, from the 29th back to the 27th", r.daily.a1.map((d) => d.day), ["2026-11-29", "2026-11-28", "2026-11-27"]);
const d28 = r.daily.a1.find((d) => d.day === "2026-11-28")!;
check("Asha on the 28th: 1 assigned, 1 follow-up", [d28.assigned, d28.followUps, d28.firstContacts], [1, 1, 0]);
check("Bilal on the 29th: the import", r.daily.b2.find((d) => d.day === "2026-11-29")!.assigned, 1);
check("Asha status breakdown", r.statuses.a1, [
  { status: "Site Visit Scheduled", count: 1 },
  { status: "No status yet", count: 1 },
]);
check("history newest first, with kinds", r.history.a1.map((x) => [x.kind, x.text]), [
  ["followup", "Status 2: Site Visit Scheduled"],
  ["first", "Status 1: Contacted"],
]);
check("Bilal history: stage move, status, call", r.history.b2.map((x) => x.kind), ["stage", "first", "call"]);
check("an admin with only a plain note stays out", r.history.ad, undefined);

// ── Assigned leads list ──
check("Asha list: newest first", r.assigned.a1.map((x) => x.leadId), ["L2", "L1"]);
const l1 = r.assigned.a1.find((x) => x.leadId === "L1")!;
check("L1: responded in 30 min, status now Site Visit Scheduled", [l1.responseMins, l1.status, l1.stage, l1.nowWith], [30, "Site Visit Scheduled", "Site Visit Scheduled", null]);
const l2 = r.assigned.a1.find((x) => x.leadId === "L2")!;
check("L2: not contacted", [l2.responseMins, l2.status], [null, null]);
check("Bilal list includes the import", r.assigned.b2.map((x) => x.leadId).sort(), ["L3", "L4"]);
const moved = buildTeamReport({ from: null, now: new Date(at("2026-11-29", "18:00")), users, leads: [{ ...leads[1], assigned_to_id: "b2" }], stages, activities: [activities[3]], overdueTasksByUser: {} });
check("reassigned lead shows who has it now", moved.assigned.a1[0].nowWith, "Bilal");

// Before the period: not counted.
const late = buildTeamReport({ from: "2026-11-28", now: new Date(at("2026-11-29", "18:00")), users, leads, stages, activities, overdueTasksByUser: {} });
const A2 = late.agents.find((x) => x.id === "a1")!;
check("period from the 28th: Asha assigned 1, updates 1", [A2.assigned, A2.statusUpdates], [1, 1]);
check("without history, an update in the period looks like a first contact", A2.firstContacts, 1);
const late2 = buildTeamReport({ from: "2026-11-28", now: new Date(at("2026-11-29", "18:00")), users, leads, stages, activities, overdueTasksByUser: {}, priorStatusLeads: new Set(["L1"]) });
check("with history, it is a follow-up", [late2.agents.find((x) => x.id === "a1")!.firstContacts, late2.agents.find((x) => x.id === "a1")!.followUps], [0, 1]);

// An agent who keeps overwriting Status 1: later saves are still follow-ups.
const overwrite = buildTeamReport({
  from: "2026-11-27",
  now: new Date(at("2026-11-29", "18:00")),
  users,
  leads,
  stages,
  activities: [
    { lead_id: "L2", user_id: "a1", type: "NOTE", description: "Updated status — Status 1: Contacted", metadata: {}, created_at: at("2026-11-28", "10:00") },
    { lead_id: "L2", user_id: "a1", type: "NOTE", description: "Updated status — Status 1: Follow Up", metadata: {}, created_at: at("2026-11-29", "10:00") },
  ],
  overdueTasksByUser: {},
});
const O = overwrite.agents.find((x) => x.id === "a1")!;
check("overwriting Status 1: 1 first contact, 1 follow-up", [O.firstContacts, O.followUps], [1, 1]);
check("a user no longer in the company is left out", buildTeamReport({ from: null, now: new Date(), users, leads, stages, activities: [{ lead_id: "L9", user_id: null, type: "ASSIGNMENT", description: "", metadata: { assigned_to_id: "gone" }, created_at: at("2026-11-28") }], overdueTasksByUser: {} }).agents.some((x) => x.id === "gone"), false);

if (process.argv.includes("--live")) {
  const { createClient } = await import("@supabase/supabase-js");
  const dotenv = (await import("dotenv")).default;
  dotenv.config({ path: ".env.local", quiet: true });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data: companies } = await db.from("companies").select("id, name");
  for (const c of companies || []) {
    const [{ data: u }, { data: s }, { data: l }, { data: a }] = await Promise.all([
      db.from("users").select("id, name, role").eq("company_id", c.id),
      db.from("pipeline_stages").select("id, name, is_won, is_terminal").eq("company_id", c.id),
      db.from("leads").select("id, name, assigned_to_id, created_at, is_qualified, stage_id, status_1, status_2, status_3, status_4, status_5, status_6").eq("company_id", c.id).is("deleted_at", null).not("assigned_to_id", "is", null).limit(10000),
      db.from("activities").select("lead_id, user_id, type, description, metadata, created_at, leads!inner(company_id)").eq("leads.company_id", c.id).in("type", ["ASSIGNMENT", "NOTE", "CALL", "TASK_COMPLETED", "STAGE_CHANGE"]).gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()).limit(10000),
    ]);
    if (!l?.length) continue;
    const from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
    const fromIso = new Date(`${from}T00:00:00+05:30`).toISOString();
    const inPeriod = ((a || []) as ReportActivity[]).filter((x) => x.created_at >= fromIso);
    const touched = [...new Set(inPeriod.filter((x) => x.type === "NOTE").map((x) => x.lead_id))];
    const prior = new Set<string>();
    for (let i = 0; i < touched.length; i += 200) {
      const { data } = await db.from("activities").select("lead_id").eq("type", "NOTE").like("description", "Updated status%").lt("created_at", fromIso).in("lead_id", touched.slice(i, i + 200));
      for (const row of data || []) prior.add(row.lead_id);
    }
    const rep = buildTeamReport({ from, now: new Date(), users: u || [], stages: s || [], leads: l, activities: inPeriod, overdueTasksByUser: {}, priorStatusLeads: prior });
    console.log(`\n${c.name}, last 30 days (names hidden):`);
    rep.agents.forEach((g, i) =>
      console.log(
        `  #${i + 1} ${g.role}: assigned ${g.assigned}, worked ${g.leadsWorked}, updates ${g.statusUpdates} (1st ${g.firstContacts}, follow-ups ${g.followUps}), calls ${g.calls}, 1st response ${g.medianFirstResponseMins ?? "-"} min | holding ${g.holding}, untouched ${g.untouched}, qualified ${g.qualified}, site visits ${g.siteVisits}, won ${g.won}, lost ${g.lost}`
      )
    );
  }
}

console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);

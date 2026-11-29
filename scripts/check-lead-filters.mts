/**
 * Read-only check: the latest-status filter the leads page sends to the
 * database returns exactly the leads whose latest status (computed in JS, the
 * way the table shows it) matches.
 *
 *   npx tsx scripts/check-lead-filters.mts
 */
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { latestStatus } from "../lib/leads/auto-stage";

dotenv.config({ path: ".env.local", quiet: true });
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

// Same strings as leadsQuery in app/(app)/leads/actions.ts.
const q = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const empty = (slot: number) => `or(status_${slot}.is.null,status_${slot}.eq."")`;
function latestStatusFilter(status: string) {
  const parts: string[] = [];
  for (let slot = 6; slot >= 1; slot--) {
    const later: string[] = [];
    for (let l = 6; l > slot; l--) later.push(empty(l));
    const m = `status_${slot}.eq.${q(status)}`;
    parts.push(later.length ? `and(${[...later, m].join(",")})` : m);
  }
  return parts.join(",");
}

const cols = "id, assigned_to_id, project_id, source, status_1, status_2, status_3, status_4, status_5, status_6";
const { data: companies } = await db.from("companies").select("id, name");
let fail = 0;
for (const c of companies || []) {
  const { data: all } = await db
    .from("leads")
    .select(cols)
    .eq("company_id", c.id)
    .is("deleted_at", null)
    .limit(10000);
  if (!all?.length) continue;
  const want = new Map<string, number>();
  for (const l of all) {
    const s = latestStatus(l as Record<string, string | null>) ?? "__none__";
    want.set(s, (want.get(s) || 0) + 1);
  }
  for (const [status, n] of want) {
    let query = db
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("company_id", c.id)
      .is("deleted_at", null);
    if (status === "__none__") {
      for (let s = 1; s <= 6; s++) query = query.or(empty(s).slice(3, -1));
    } else {
      query = query.or(latestStatusFilter(status));
    }
    const { count, error } = await query;
    const ok = !error && count === n;
    if (!ok) fail++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}: "${status}" db=${error ? error.message : count} js=${n}`);
  }

  // Assigned to + project + source together, the way the filters stack.
  type Row = { assigned_to_id: string | null; project_id: string | null; source: string | null };
  const combos = new Map<string, number>();
  for (const l of all as Row[]) {
    const k = [l.assigned_to_id ?? "none", l.project_id ?? "none", l.source ?? ""].join("|");
    combos.set(k, (combos.get(k) || 0) + 1);
  }
  for (const [k, n] of combos) {
    const [who, project, source] = k.split("|");
    let query = db.from("leads").select("id", { count: "exact", head: true }).eq("company_id", c.id).is("deleted_at", null);
    query = who === "none" ? query.is("assigned_to_id", null) : query.eq("assigned_to_id", who);
    query = project === "none" ? query.is("project_id", null) : query.eq("project_id", project);
    if (source) query = query.eq("source", source);
    const { count, error } = await query;
    const ok = !error && count === n;
    if (!ok) fail++;
    if (!ok) console.log(`FAIL  ${c.name}: assignee+project+source db=${error ? error.message : count} js=${n}`);
  }
  console.log(`PASS  ${c.name}: ${combos.size} assignee + project + source combinations`);
}
console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);

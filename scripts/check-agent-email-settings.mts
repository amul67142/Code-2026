/**
 * Checks the agent-email rule (lib/automation/agent-email-settings.ts), then
 * prints which companies would email agents right now, read-only.
 *
 *   npx tsx scripts/check-agent-email-settings.mts [--live]
 */
import { agentEmailRule, readAgentEmails } from "../lib/automation/agent-email-settings";

let fail = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : ` (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`);
};

check("no settings: on", readAgentEmails(null), true);
check("other settings only: on", readAgentEmails({ lead_statuses: [] }), true);
check("turned off", readAgentEmails({ agent_email_alerts: false }), false);
check("turned on", readAgentEmails({ agent_email_alerts: true }), true);
check("trial blocks even when on", agentEmailRule(true, true), "TRIAL");
check("paid and on: allowed", agentEmailRule(false, true), null);
check("paid and off: blocked", agentEmailRule(false, false), "OFF");

if (process.argv.includes("--live")) {
  const { agentEmailsAllowed } = await import("../lib/automation/agent-email-settings");
  const { createClient } = await import("@supabase/supabase-js");
  const dotenv = (await import("dotenv")).default;
  dotenv.config({ path: ".env.local", quiet: true });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data } = await db.from("companies").select("id, name");
  for (const c of data || []) {
    const r = await agentEmailsAllowed(c.id);
    console.log(`  ${c.name}: ${r.allowed ? "emails agents" : `no agent emails (${r.reason})`}`);
  }
}
console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);

/**
 * Whether BigLead emails agents about their new leads.
 *
 * Every assignment sends one email, and those emails are most of what the
 * platform sends, so the sending limit is spent on them. Two rules:
 *   - Free trial: never. The trial covers the CRM; agent emails are a paid
 *     feature (Settings shows "upgrade for email notifications").
 *   - Paid: on unless the company turned it off
 *     (companies.settings.agent_email_alerts = false).
 * The WhatsApp alert to agents is separate and unaffected.
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { getAccessFlags } from "@/lib/billing/state";

export const AGENT_EMAILS_KEY = "agent_email_alerts";

/** The company's own choice, read from companies.settings. Default on. */
export function readAgentEmails(settings: unknown): boolean {
  if (!settings || typeof settings !== "object") return true;
  return (settings as Record<string, unknown>)[AGENT_EMAILS_KEY] !== false;
}

export type AgentEmailBlock = "TRIAL" | "OFF" | null;

/** Decide from the two facts; kept pure so the rule is easy to check. */
export function agentEmailRule(onTrial: boolean, choice: boolean): AgentEmailBlock {
  if (onTrial) return "TRIAL";
  if (!choice) return "OFF";
  return null;
}

export async function agentEmailsAllowed(companyId: string): Promise<{ allowed: boolean; reason: AgentEmailBlock }> {
  const admin = createAdminClient();
  const [{ data: company }, flags] = await Promise.all([
    admin.from("companies").select("settings").eq("id", companyId).maybeSingle(),
    getAccessFlags(companyId),
  ]);
  const reason = agentEmailRule(flags.notice?.kind === "TRIAL", readAgentEmails(company?.settings));
  return { allowed: reason === null, reason };
}

"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCachedUserProfile } from "@/lib/auth/cached-user";
import { getAccessFlags } from "@/lib/billing/state";
import { AGENT_EMAILS_KEY, readAgentEmails } from "@/lib/automation/agent-email-settings";

const ADMINS = new Set(["SUPER_ADMIN", "ADMIN"]);

async function adminProfile() {
  const profile = await getCachedUserProfile();
  if (!profile || !ADMINS.has(profile.role)) return null;
  return profile;
}

/** The agent-email switch as Settings shows it. */
export async function getNotificationSettings() {
  const profile = await adminProfile();
  if (!profile) return { error: "Only admins can change notifications" };

  const [{ data: company }, flags] = await Promise.all([
    createAdminClient().from("companies").select("settings").eq("id", profile.company_id).maybeSingle(),
    getAccessFlags(profile.company_id),
  ]);
  return {
    agentEmails: readAgentEmails(company?.settings),
    onTrial: flags.notice?.kind === "TRIAL",
  };
}

/** Turn emails to agents about their new leads on or off. Paid plans only. */
export async function saveAgentEmails(on: boolean) {
  const profile = await adminProfile();
  if (!profile) return { error: "Only admins can change notifications" };

  const flags = await getAccessFlags(profile.company_id);
  if (on && flags.notice?.kind === "TRIAL") {
    return { error: "Email notifications are part of the paid plan. Please upgrade to turn them on." };
  }

  const admin = createAdminClient();
  const { data: company, error: readError } = await admin
    .from("companies")
    .select("settings")
    .eq("id", profile.company_id)
    .maybeSingle();
  if (readError) return { error: "Could not save. Please try again." };

  const settings = { ...((company?.settings as Record<string, unknown>) || {}), [AGENT_EMAILS_KEY]: on };
  const { error } = await admin.from("companies").update({ settings }).eq("id", profile.company_id);
  if (error) return { error: "Could not save. Please try again." };

  revalidatePath("/settings/company");
  return { success: true, agentEmails: on };
}

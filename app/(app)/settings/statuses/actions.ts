"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCachedUserProfile } from "@/lib/auth/cached-user";
import { isClosingStage, type StageRow } from "@/lib/leads/auto-stage";
import {
  DEFAULT_LEAD_STATUSES,
  cleanLeadStatuses,
  readLeadStatuses,
  type LeadStatusConfig,
} from "@/lib/leads/status-config";

const isAdmin = (role?: string | null) => role === "ADMIN" || role === "SUPER_ADMIN";

export interface StatusSettings {
  statuses: LeadStatusConfig[];
  /** Whether the company is still on the default list. */
  isDefault: boolean;
  /** Stages a status may move a lead to: the working ones, in order. */
  stages: { id: string; name: string; color: string | null }[];
}

export async function getStatusSettings(): Promise<StatusSettings | { error: string }> {
  const profile = await getCachedUserProfile();
  if (!profile) return { error: "Unauthorized" };
  if (!isAdmin(profile.role)) return { error: "Only admins can change lead statuses" };

  const supabase = await createClient();
  const [{ data: company }, { data: stages }] = await Promise.all([
    supabase.from("companies").select("settings").eq("id", profile.company_id).single(),
    supabase
      .from("pipeline_stages")
      .select("id, name, color, stage_order, is_won, is_terminal")
      .eq("company_id", profile.company_id)
      .order("stage_order", { ascending: true }),
  ]);

  const saved = cleanLeadStatuses((company?.settings as Record<string, unknown> | null)?.lead_statuses);
  return {
    statuses: readLeadStatuses(company?.settings),
    isDefault: saved.length === 0,
    stages: ((stages || []) as (StageRow & { color: string | null })[])
      .filter((s) => !isClosingStage(s))
      .map((s) => ({ id: s.id, name: s.name, color: s.color })),
  };
}

/** Save the company's statuses. `null` goes back to the default list. */
export async function saveLeadStatuses(list: LeadStatusConfig[] | null) {
  const profile = await getCachedUserProfile();
  if (!profile) return { error: "Unauthorized" };
  if (!isAdmin(profile.role)) return { error: "Only admins can change lead statuses" };

  let clean: LeadStatusConfig[] | null = null;
  if (list) {
    clean = cleanLeadStatuses(list);
    if (clean.length === 0) return { error: "Keep at least one status" };
    if (clean.length < list.filter((s) => s.name?.trim()).length) {
      return { error: "Two statuses have the same name. Give each one a different name." };
    }
    // Same as the defaults: store nothing, so future default changes reach them.
    if (JSON.stringify(clean) === JSON.stringify(DEFAULT_LEAD_STATUSES)) clean = null;
  }

  // Keep the rest of companies.settings as it is.
  const admin = createAdminClient();
  const { data: company, error: readError } = await admin
    .from("companies")
    .select("settings")
    .eq("id", profile.company_id)
    .single();
  if (readError) return { error: "Could not load your company settings" };

  const settings = { ...((company?.settings as Record<string, unknown> | null) || {}) };
  if (clean) settings.lead_statuses = clean;
  else delete settings.lead_statuses;

  const { error } = await admin.from("companies").update({ settings }).eq("id", profile.company_id);
  if (error) {
    console.error("saveLeadStatuses error:", error);
    return { error: "Failed to save statuses" };
  }

  // Every screen reads the list from the app layout.
  revalidatePath("/", "layout");
  return { success: true, statuses: clean ?? DEFAULT_LEAD_STATUSES };
}

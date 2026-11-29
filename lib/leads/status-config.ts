/**
 * A company's own list of lead statuses.
 *
 * Statuses are what an agent records after each touch ("Contacted",
 * "Follow Up"). Every company starts with the default list; an admin can
 * rename, add, remove, recolour and reorder them in Settings → Lead statuses.
 * The list lives in companies.settings.lead_statuses, so no table is needed.
 *
 * Each status also says what saving it does to the lead's pipeline stage:
 *   "auto"  match by name, the built-in rule in lib/leads/auto-stage.ts
 *   "none"  never move the stage
 *   <id>    move forward to that stage
 * Moves are always forward only and never into a won, lost or closed stage.
 */

export type StatusColor =
  | "blue"
  | "cyan"
  | "teal"
  | "green"
  | "emerald"
  | "amber"
  | "orange"
  | "red"
  | "pink"
  | "purple"
  | "indigo"
  | "gray";

/** Badge classes for each colour. */
export const STATUS_COLOR_CLASSES: Record<StatusColor, string> = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  cyan: "bg-cyan-50 text-cyan-700 border-cyan-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  green: "bg-green-50 text-green-700 border-green-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  orange: "bg-orange-50 text-orange-700 border-orange-200",
  red: "bg-red-50 text-red-700 border-red-200",
  pink: "bg-pink-50 text-pink-700 border-pink-200",
  purple: "bg-purple-50 text-purple-700 border-purple-200",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
  gray: "bg-gray-50 text-gray-600 border-gray-200",
};

/** A solid dot for the colour picker. */
export const STATUS_COLOR_DOT: Record<StatusColor, string> = {
  blue: "bg-blue-500",
  cyan: "bg-cyan-500",
  teal: "bg-teal-500",
  green: "bg-green-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  orange: "bg-orange-500",
  red: "bg-red-500",
  pink: "bg-pink-500",
  purple: "bg-purple-500",
  indigo: "bg-indigo-500",
  gray: "bg-gray-400",
};

export const STATUS_COLORS_LIST = Object.keys(STATUS_COLOR_CLASSES) as StatusColor[];

export interface LeadStatusConfig {
  name: string;
  color: StatusColor;
  /** "auto", "none" or a pipeline stage id. */
  stage: string;
}

export const MAX_STATUSES = 30;
export const MAX_STATUS_NAME = 40;

export const DEFAULT_LEAD_STATUSES: LeadStatusConfig[] = [
  { name: "New", color: "blue", stage: "auto" },
  { name: "Contacted", color: "cyan", stage: "auto" },
  { name: "Interested", color: "green", stage: "auto" },
  { name: "Not Interested", color: "red", stage: "auto" },
  { name: "Follow Up", color: "amber", stage: "auto" },
  { name: "Site Visit Scheduled", color: "purple", stage: "auto" },
  { name: "Site Visit Done", color: "indigo", stage: "auto" },
  { name: "Negotiation", color: "orange", stage: "auto" },
  { name: "Booking Done", color: "emerald", stage: "auto" },
  { name: "Lost", color: "gray", stage: "auto" },
];

const isColor = (c: unknown): c is StatusColor =>
  typeof c === "string" && (STATUS_COLORS_LIST as string[]).includes(c);

/**
 * Clean a list from the settings form or the database: trimmed names, no
 * blanks or duplicates (case-insensitive), known colours, a stage rule.
 */
export function cleanLeadStatuses(raw: unknown): LeadStatusConfig[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: LeadStatusConfig[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.trim().replace(/\s+/g, " ").slice(0, MAX_STATUS_NAME) : "";
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({
      name,
      color: isColor(r.color) ? r.color : "gray",
      stage: typeof r.stage === "string" && r.stage ? r.stage : "auto",
    });
    if (out.length >= MAX_STATUSES) break;
  }
  return out;
}

/** The company's statuses from companies.settings, or the defaults. */
export function readLeadStatuses(settings: unknown): LeadStatusConfig[] {
  const raw = settings && typeof settings === "object" ? (settings as Record<string, unknown>).lead_statuses : null;
  const list = cleanLeadStatuses(raw);
  return list.length ? list : DEFAULT_LEAD_STATUSES;
}

/** Find a status by name, ignoring case and spacing. */
export function findStatus(list: LeadStatusConfig[], name: string | null | undefined) {
  const key = (name || "").trim().toLowerCase();
  if (!key) return undefined;
  return list.find((s) => s.name.toLowerCase() === key);
}

/**
 * Badge classes for a status. A status no longer in the list (renamed or
 * removed after it was saved on a lead) still shows, in grey.
 */
export function statusBadgeClass(list: LeadStatusConfig[], name: string | null | undefined): string {
  const s = findStatus(list, name);
  return STATUS_COLOR_CLASSES[s?.color ?? "gray"];
}

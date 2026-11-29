/**
 * Shared by the leads filter bar and the server query. Kept out of actions.ts
 * because a "use server" file may only export async functions.
 */

/** Project filter value for leads that have no project. */
export const NO_PROJECT = "__none__";
/** Assigned-to filter value for leads nobody holds. */
export const NO_ASSIGNEE = "__none__";
/** Status filter value for leads with no status recorded yet. */
export const NO_STATUS = "__none__";

export type DatePreset = "any" | "today" | "yesterday" | "7d" | "30d" | "month" | "custom";

export const DATE_PRESETS: Record<DatePreset, string> = {
  any: "Any date",
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  custom: "Custom range",
};

/** Today's date in India time, as YYYY-MM-DD. */
export function istToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

function shift(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The from/to days (inclusive, India time) a preset stands for. */
export function presetRange(preset: DatePreset, now = new Date()): { from?: string; to?: string } {
  const today = istToday(now);
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: shift(today, -1), to: shift(today, -1) };
    case "7d":
      return { from: shift(today, -6), to: today };
    case "30d":
      return { from: shift(today, -29), to: today };
    case "month":
      return { from: `${today.slice(0, 8)}01`, to: today };
    default:
      return {};
  }
}

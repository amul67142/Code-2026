"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useLeadStatuses } from "@/lib/user-context";
import { statusBadgeClass } from "@/lib/leads/status-config";
import {
  istDay,
  type ActionKind,
  type AgentRow,
  type AssignedLead,
  type HistoryAction,
  type TeamReport as TeamReportData,
} from "@/lib/reports/team";

type SortKey = keyof Pick<
  AgentRow,
  | "assigned"
  | "leadsWorked"
  | "statusUpdates"
  | "firstContacts"
  | "followUps"
  | "calls"
  | "tasksDone"
  | "medianFirstResponseMins"
  | "holding"
  | "untouched"
  | "qualified"
  | "siteVisits"
  | "won"
  | "lost"
  | "overdueTasks"
>;

const COLUMNS: { key: SortKey; label: string; hint: string; group: "period" | "now" }[] = [
  { key: "assigned", label: "Assigned", hint: "Leads given to them in the period", group: "period" },
  { key: "leadsWorked", label: "Worked", hint: "Different leads they updated, called or moved", group: "period" },
  { key: "statusUpdates", label: "Updates", hint: "Times they saved a status", group: "period" },
  { key: "firstContacts", label: "1st contacts", hint: "Leads they updated for the first time (no status before)", group: "period" },
  { key: "followUps", label: "Follow-ups", hint: "Updates on leads that already had a status", group: "period" },
  { key: "calls", label: "Calls", hint: "Calls logged on the lead page", group: "period" },
  { key: "tasksDone", label: "Tasks done", hint: "Follow-up tasks they completed", group: "period" },
  { key: "medianFirstResponseMins", label: "1st response", hint: "Typical time from assignment to their first status", group: "period" },
  { key: "holding", label: "Holding", hint: "Leads assigned to them now", group: "now" },
  { key: "untouched", label: "Untouched", hint: "Their leads with no status yet", group: "now" },
  { key: "qualified", label: "Qualified", hint: "Their leads marked qualified", group: "now" },
  { key: "siteVisits", label: "Site visits", hint: "Latest status or stage is a site visit", group: "now" },
  { key: "won", label: "Won", hint: "In a won stage", group: "now" },
  { key: "lost", label: "Lost", hint: "Lost, not interested, or a closed stage", group: "now" },
  { key: "overdueTasks", label: "Overdue", hint: "Open tasks past their due time", group: "now" },
];

/** Columns where a smaller number is better. */
const LOWER_IS_BETTER = new Set<SortKey>(["medianFirstResponseMins", "untouched", "overdueTasks", "lost"]);

export function formatMins(mins: number | null): string {
  if (mins == null) return "—";
  if (mins < 60) return `${Math.max(1, Math.round(mins))} min`;
  if (mins < 60 * 24) return `${(mins / 60).toFixed(mins < 600 ? 1 : 0)} h`;
  return `${(mins / 1440).toFixed(1)} d`;
}

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

export function TeamReport({ data, periodLabel }: { data: TeamReportData; periodLabel: string }) {
  const statuses = useLeadStatuses();
  const [sortKey, setSortKey] = useState<SortKey>("statusUpdates");
  const [sortAsc, setSortAsc] = useState(false);
  const [selected, setSelected] = useState<string | null>(data.agents[0]?.id ?? null);
  // The assigned-leads list: one day (clicked in the day table) or every day.
  const [assignedDay, setAssignedDay] = useState<string | null>(null);
  const [onlyWaiting, setOnlyWaiting] = useState(false);
  // The activity history: which kind of action, and one day or every day.
  const [histKind, setHistKind] = useState<HistoryFilter>("all");
  const [histDay, setHistDay] = useState<string | null>(null);

  /** Show one person's history of one kind (optionally one day) and jump to it. */
  function openHistory(agentId: string, kind: HistoryFilter, day: string | null = null) {
    setSelected(agentId);
    setHistKind(kind);
    setHistDay(day);
    requestAnimationFrame(() => document.getElementById("activity-history")?.scrollIntoView({ behavior: "smooth" }));
  }

  const agents = data.agents;
  const current = agents.find((a) => a.id === selected) || agents[0] || null;

  const sorted = useMemo(() => {
    const list = [...agents];
    list.sort((a, b) => {
      const x = a[sortKey];
      const y = b[sortKey];
      // "—" (no data) always sorts last.
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return sortAsc ? (x as number) - (y as number) : (y as number) - (x as number);
    });
    return list;
  }, [agents, sortKey, sortAsc]);

  // The best value in each column, to highlight it.
  const best = useMemo(() => {
    const out: Partial<Record<SortKey, number>> = {};
    if (agents.length < 2) return out;
    for (const c of COLUMNS) {
      const vals = agents.map((a) => a[c.key]).filter((v): v is number => typeof v === "number");
      if (!vals.length) continue;
      const v = LOWER_IS_BETTER.has(c.key) ? Math.min(...vals) : Math.max(...vals);
      if (v > 0 || LOWER_IS_BETTER.has(c.key)) out[c.key] = v;
    }
    return out;
  }, [agents]);

  const totals = useMemo(
    () => ({
      assigned: agents.reduce((s, a) => s + a.assigned, 0),
      statusUpdates: agents.reduce((s, a) => s + a.statusUpdates, 0),
      followUps: agents.reduce((s, a) => s + a.followUps, 0),
      untouched: agents.reduce((s, a) => s + a.untouched, 0),
      overdue: agents.reduce((s, a) => s + a.overdueTasks, 0),
    }),
    [agents]
  );

  function sortBy(key: SortKey) {
    if (key === sortKey) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(LOWER_IS_BETTER.has(key));
    }
  }

  if (agents.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          No salespeople yet. Add agents in Settings → Team and assign them leads.
        </CardContent>
      </Card>
    );
  }

  const days = current ? data.daily[current.id] || [] : [];
  const chartDays = [...days].reverse().map((d) => ({ ...d, label: fmtDay(d.day) }));
  const statusRows = current ? data.statuses[current.id] || [] : [];
  const history = current ? data.history?.[current.id] || [] : [];
  const conversion =
    current && current.assigned > 0 ? Math.round((current.contactedOfAssigned / current.assigned) * 100) : null;

  return (
    <div className="space-y-4">
      {/* Team totals */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="Leads assigned" value={totals.assigned} hint={periodLabel} />
        <Kpi label="Status updates" value={totals.statusUpdates} hint={periodLabel} />
        <Kpi label="Follow-ups" value={totals.followUps} hint={periodLabel} />
        <Kpi label="Untouched leads" value={totals.untouched} hint="No status yet, right now" warn={totals.untouched > 0} />
        <Kpi label="Overdue tasks" value={totals.overdue} hint="Right now" warn={totals.overdue > 0} />
      </div>

      {/* Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle>Salespeople</CardTitle>
          <CardDescription>
            What each person did in {periodLabel.toLowerCase()}, and where their leads stand now. Click a column to
            sort, or a name to see their day-by-day history. The best number in each column is highlighted.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[1100px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-1.5 text-left font-medium" />
                <th colSpan={8} className="border-l px-3 py-1.5 text-left font-medium">
                  In the period
                </th>
                <th colSpan={7} className="border-l px-3 py-1.5 text-left font-medium">
                  Their leads now
                </th>
              </tr>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="sticky left-0 bg-background px-3 py-2 text-left font-medium">Salesperson</th>
                {COLUMNS.map((c, i) => (
                  <th
                    key={c.key}
                    className={cn("px-2 py-2 text-right font-medium", (i === 0 || i === 8) && "border-l")}
                    title={c.hint}
                  >
                    <button
                      type="button"
                      onClick={() => sortBy(c.key)}
                      className={cn(
                        "inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground",
                        sortKey === c.key && "text-foreground"
                      )}
                    >
                      {c.label}
                      <ArrowDownUp className={cn("h-3 w-3", sortKey === c.key ? "opacity-100" : "opacity-30")} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((a) => (
                <tr
                  key={a.id}
                  className={cn(
                    "cursor-pointer border-b last:border-0 hover:bg-muted/40",
                    current?.id === a.id && "bg-muted/60"
                  )}
                  onClick={() => setSelected(a.id)}
                >
                  <td className="sticky left-0 bg-inherit px-3 py-2">
                    <div className="font-medium">{a.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {a.role === "TEAM_LEAD" ? "Team lead" : a.role === "AGENT" ? "Agent" : a.role?.toLowerCase().replace("_", " ")}
                    </div>
                  </td>
                  {COLUMNS.map((c, i) => {
                    const v = a[c.key];
                    const isBest = best[c.key] !== undefined && v === best[c.key];
                    return (
                      <td
                        key={c.key}
                        className={cn(
                          "px-2 py-2 text-right tabular-nums",
                          (i === 0 || i === 8) && "border-l",
                          isBest && "font-semibold text-emerald-700",
                          c.key === "untouched" && (v as number) > 0 && !isBest && "text-amber-700",
                          c.key === "overdueTasks" && (v as number) > 0 && !isBest && "text-red-600"
                        )}
                      >
                        {HISTORY_COLUMN[c.key] && (v as number) > 0 ? (
                          <button
                            type="button"
                            className="tabular-nums underline-offset-2 hover:underline"
                            title="See each one"
                            onClick={(e) => {
                              e.stopPropagation();
                              openHistory(a.id, HISTORY_COLUMN[c.key]!);
                            }}
                          >
                            {v as number}
                          </button>
                        ) : c.key === "medianFirstResponseMins" ? (
                          formatMins(v as number | null)
                        ) : (
                          (v as number)
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Comparison */}
      {agents.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Who is doing the work</CardTitle>
            <CardDescription>
              {periodLabel}. <b>Assigned</b>: new leads given to them. <b>First contacts</b>: leads they updated for
              the first time (the lead may have been assigned earlier). <b>Follow-ups</b>: later updates on leads that
              already had a status.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sorted}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="assigned" name="Assigned" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="firstContacts" name="First contacts" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="followUps" name="Follow-ups" fill="#22c55e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* One salesperson */}
      {current && (
        <Card>
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{current.name}: day by day</CardTitle>
              <CardDescription>Newest day first, India time. Click any number to see exactly what was done.</CardDescription>
            </div>
            {agents.length > 1 && (
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={current.id}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setAssignedDay(null);
                  setHistDay(null);
                }}
                aria-label="Salesperson"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Assigned" value={current.assigned} hint={periodLabel} />
              <Kpi
                label="Contacted of assigned"
                value={conversion == null ? "—" : `${conversion}%`}
                hint={`${current.contactedOfAssigned} of ${current.assigned} got a first status`}
              />
              <Kpi label="Typical first response" value={formatMins(current.medianFirstResponseMins)} hint="Assignment to first status" />
              <Kpi label="Untouched now" value={current.untouched} hint={`of ${current.holding} leads held`} warn={current.untouched > 0} />
            </div>

            {chartDays.length > 1 && (
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartDays}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={16} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="assigned" name="Assigned" stroke="#94a3b8" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="firstContacts" name="First contacts" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="followUps" name="Follow-ups" stroke="#22c55e" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="px-2 py-2 text-left font-medium">Day</th>
                    <th className="px-2 py-2 text-right font-medium">Assigned</th>
                    <th className="px-2 py-2 text-right font-medium">Leads worked</th>
                    <th className="px-2 py-2 text-right font-medium">Status updates</th>
                    <th className="px-2 py-2 text-right font-medium">1st contacts</th>
                    <th className="px-2 py-2 text-right font-medium">Follow-ups</th>
                    <th className="px-2 py-2 text-right font-medium">Calls</th>
                    <th className="px-2 py-2 text-right font-medium">Tasks done</th>
                    <th className="px-2 py-2 text-right font-medium">Stage moves</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => {
                    const idle = d.statusUpdates + d.calls + d.tasksDone + d.stageMoves === 0;
                    return (
                      <tr key={d.day} className={cn("border-b last:border-0", idle && "text-muted-foreground")}>
                        <td className="px-2 py-1.5">{fmtDay(d.day)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {d.assigned > 0 ? (
                            <a
                              href="#assigned-leads"
                              onClick={() => setAssignedDay(d.day)}
                              className="font-medium text-primary hover:underline"
                              title="See these leads"
                            >
                              {d.assigned}
                            </a>
                          ) : (
                            d.assigned
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.leadsWorked} onClick={() => openHistory(current.id, "all", d.day)} />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.statusUpdates} onClick={() => openHistory(current.id, "updates", d.day)} />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.firstContacts} onClick={() => openHistory(current.id, "first", d.day)} />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.followUps} onClick={() => openHistory(current.id, "followup", d.day)} />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.calls} onClick={() => openHistory(current.id, "call", d.day)} />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.tasksDone} onClick={() => openHistory(current.id, "task", d.day)} />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          <DayLink n={d.stageMoves} onClick={() => openHistory(current.id, "stage", d.day)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <AssignedLeads
              name={current.name}
              leads={data.assigned?.[current.id] || []}
              total={data.assignedTotal?.[current.id]}
              periodLabel={periodLabel}
              day={assignedDay}
              onClearDay={() => setAssignedDay(null)}
              onlyWaiting={onlyWaiting}
              onOnlyWaiting={setOnlyWaiting}
            />

            <div className="max-w-2xl">
              <div>
                <h3 className="mb-2 text-sm font-medium">Their leads by latest status</h3>
                {statusRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No leads assigned.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {statusRows.map((s) => (
                      <li key={s.status} className="flex items-center gap-2 text-sm">
                        <span
                          className={cn(
                            "w-44 shrink-0 truncate rounded border px-2 py-0.5 text-xs",
                            s.status === "No status yet"
                              ? "border-dashed text-muted-foreground"
                              : statusBadgeClass(statuses, s.status)
                          )}
                        >
                          {s.status}
                        </span>
                        <span className="h-2 rounded bg-primary/70" style={{ width: `${Math.max(4, (s.count / current.holding) * 100)}%` }} />
                        <span className="tabular-nums text-muted-foreground">{s.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

            </div>

            <ActivityHistory
              name={current.name}
              actions={history}
              total={data.historyTotal?.[current.id]}
              periodLabel={periodLabel}
              kind={histKind}
              onKind={setHistKind}
              day={histDay}
              onClearDay={() => setHistDay(null)}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

type HistoryFilter = "all" | "updates" | ActionKind;

const HISTORY_FILTERS: { key: HistoryFilter; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "updates", label: "Status updates" },
  { key: "first", label: "1st contacts" },
  { key: "followup", label: "Follow-ups" },
  { key: "call", label: "Calls" },
  { key: "task", label: "Tasks done" },
  { key: "stage", label: "Stage moves" },
  { key: "note", label: "Notes" },
];

const KIND_BADGE: Record<ActionKind, { label: string; className: string }> = {
  first: { label: "1st contact", className: "bg-blue-50 text-blue-700 border-blue-200" },
  followup: { label: "Follow-up", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  call: { label: "Call", className: "bg-violet-50 text-violet-700 border-violet-200" },
  task: { label: "Task done", className: "bg-amber-50 text-amber-800 border-amber-200" },
  stage: { label: "Stage move", className: "bg-slate-50 text-slate-700 border-slate-200" },
  note: { label: "Note", className: "bg-zinc-50 text-zinc-600 border-zinc-200" },
};

/** Leaderboard columns whose number opens that person's history. */
const HISTORY_COLUMN: Partial<Record<SortKey, HistoryFilter>> = {
  leadsWorked: "all",
  statusUpdates: "updates",
  firstContacts: "first",
  followUps: "followup",
  calls: "call",
  tasksDone: "task",
};

const matchesKind = (a: HistoryAction, k: HistoryFilter) =>
  k === "all" || (k === "updates" ? a.kind === "first" || a.kind === "followup" : a.kind === k);

function DayLink({ n, onClick }: { n: number; onClick: () => void }) {
  if (!n) return <>{n}</>;
  return (
    <button type="button" onClick={onClick} className="font-medium text-primary hover:underline" title="See each one">
      {n}
    </button>
  );
}

/** Everything one salesperson did in the period, grouped by day. */
function ActivityHistory({
  name,
  actions,
  total,
  periodLabel,
  kind,
  onKind,
  day,
  onClearDay,
}: {
  name: string;
  actions: HistoryAction[];
  total?: number;
  periodLabel: string;
  kind: HistoryFilter;
  onKind: (k: HistoryFilter) => void;
  day: string | null;
  onClearDay: () => void;
}) {
  const inDay = day ? actions.filter((a) => istDay(a.at) === day) : actions;
  const shown = inDay.filter((a) => matchesKind(a, kind));
  const groups: { day: string; actions: HistoryAction[] }[] = [];
  for (const a of shown) {
    const d = istDay(a.at);
    if (groups[groups.length - 1]?.day !== d) groups.push({ day: d, actions: [] });
    groups[groups.length - 1].actions.push(a);
  }

  return (
    <div id="activity-history" className="scroll-mt-20">
      <div className="mb-2">
        <h3 className="text-sm font-medium">Everything {name} did</h3>
        <p className="text-xs text-muted-foreground">
          {day ? `On ${fmtDay(day)}` : periodLabel} · {shown.length} action{shown.length === 1 ? "" : "s"}
          {total ? ` (latest ${actions.length} of ${total})` : ""}. Each status update shows exactly what they saved,
          remarks included. Pick “All time” at the top for their full history.
        </p>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        {day && (
          <button type="button" onClick={onClearDay} className="rounded-full border border-primary px-2.5 py-1 text-primary hover:bg-muted">
            {fmtDay(day)} ✕
          </button>
        )}
        {HISTORY_FILTERS.map((f) => {
          const n = inDay.filter((a) => matchesKind(a, f.key)).length;
          if (!n && f.key !== "all" && f.key !== kind) return null;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => onKind(f.key)}
              className={cn(
                "rounded-full border px-2.5 py-1",
                kind === f.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
              )}
            >
              {f.label} ({n})
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing recorded{day ? " that day" : " in this period"}.</p>
      ) : (
        <div className="max-h-[560px] overflow-auto rounded-lg border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 bg-background">
              <tr className="border-b text-xs text-muted-foreground">
                <th className="px-3 py-2 text-left font-medium">Time</th>
                <th className="px-3 py-2 text-left font-medium">Lead</th>
                <th className="px-3 py-2 text-left font-medium">Type</th>
                <th className="px-3 py-2 text-left font-medium">What they did</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.day}>
                  <tr className="border-b bg-muted/40">
                    <td colSpan={4} className="px-3 py-1.5 text-xs font-medium">
                      {fmtDay(g.day)} · {g.actions.length} action{g.actions.length === 1 ? "" : "s"}
                    </td>
                  </tr>
                  {g.actions.map((a, i) => (
                    <tr key={`${a.at}-${a.leadId}-${i}`} className="border-b align-top last:border-0">
                      <td className="whitespace-nowrap px-3 py-1.5 text-xs text-muted-foreground">{fmtTime(a.at)}</td>
                      <td className="px-3 py-1.5">
                        <Link href={`/leads/${a.leadId}`} prefetch={false} className="font-medium text-primary hover:underline">
                          {a.leadName || "Lead"}
                        </Link>
                      </td>
                      <td className="px-3 py-1.5">
                        <span className={cn("whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px]", KIND_BADGE[a.kind].className)}>
                          {KIND_BADGE[a.kind].label}
                        </span>
                      </td>
                      <td className="px-3 py-1.5 text-xs">{a.text}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const sourceLabel = (s: string | null) => (s ? s.replace(/^PORTAL_/, "").replace(/_/g, " ").toLowerCase() : "");
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Every lead given to one salesperson in the period, grouped by day. */
function AssignedLeads({
  name,
  leads,
  total,
  periodLabel,
  day,
  onClearDay,
  onlyWaiting,
  onOnlyWaiting,
}: {
  name: string;
  leads: AssignedLead[];
  total?: number;
  periodLabel: string;
  day: string | null;
  onClearDay: () => void;
  onlyWaiting: boolean;
  onOnlyWaiting: (v: boolean) => void;
}) {
  const statuses = useLeadStatuses();
  const isWaiting = (l: AssignedLead) => l.responseMins == null && !l.status;
  const shown = leads.filter((l) => (!day || istDay(l.assignedAt) === day) && (!onlyWaiting || isWaiting(l)));
  const groups: { day: string; leads: AssignedLead[] }[] = [];
  for (const l of shown) {
    const d = istDay(l.assignedAt);
    if (groups[groups.length - 1]?.day !== d) groups.push({ day: d, leads: [] });
    groups[groups.length - 1].leads.push(l);
  }
  const waiting = leads.filter(isWaiting).length;

  return (
    <div id="assigned-leads" className="scroll-mt-20">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium">Leads assigned to {name}</h3>
          <p className="text-xs text-muted-foreground">
            {day ? `On ${fmtDay(day)}` : periodLabel} · {shown.length} lead{shown.length === 1 ? "" : "s"}
            {total ? ` (latest ${leads.length} of ${total})` : ""}. Pick “All time” at the top for their full history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {day && (
            <button type="button" onClick={onClearDay} className="rounded-full border px-2.5 py-1 hover:bg-muted">
              {fmtDay(day)} ✕
            </button>
          )}
          <label className="flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1">
            <input type="checkbox" checked={onlyWaiting} onChange={(e) => onOnlyWaiting(e.target.checked)} />
            Not contacted yet ({waiting})
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No leads assigned{day ? " that day" : " in this period"}.</p>
      ) : (
        <div className="max-h-[480px] overflow-auto rounded-lg border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="sticky top-0 bg-background">
              <tr className="border-b text-xs text-muted-foreground">
                <th className="px-3 py-2 text-left font-medium">Time</th>
                <th className="px-3 py-2 text-left font-medium">Lead</th>
                <th className="px-3 py-2 text-left font-medium">Project</th>
                <th className="px-3 py-2 text-left font-medium">Status now</th>
                <th className="px-3 py-2 text-left font-medium">Stage</th>
                <th className="px-3 py-2 text-right font-medium">First response</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.day}>
                  <tr className="border-b bg-muted/40">
                    <td colSpan={6} className="px-3 py-1.5 text-xs font-medium">
                      {fmtDay(g.day)} · {g.leads.length} lead{g.leads.length === 1 ? "" : "s"}
                    </td>
                  </tr>
                  {g.leads.map((l) => (
                    <tr key={`${l.leadId}-${l.assignedAt}`} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-3 py-1.5 text-xs text-muted-foreground">{fmtTime(l.assignedAt)}</td>
                      <td className="px-3 py-1.5">
                        <Link href={`/leads/${l.leadId}`} prefetch={false} className="font-medium text-primary hover:underline">
                          {l.leadName || "Lead"}
                        </Link>
                        {l.source && <span className="ml-1.5 text-[11px] capitalize text-muted-foreground">{sourceLabel(l.source)}</span>}
                        {l.nowWith && <p className="text-[11px] text-muted-foreground">Now with {l.nowWith}</p>}
                      </td>
                      <td className="px-3 py-1.5 text-xs">{l.project || <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-1.5">
                        {l.status ? (
                          <span className={cn("rounded border px-2 py-0.5 text-xs", statusBadgeClass(statuses, l.status))}>{l.status}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">No status yet</span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-xs">{l.stage || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-1.5 text-right text-xs tabular-nums">
                        {l.responseMins != null ? (
                          formatMins(l.responseMins)
                        ) : l.status ? (
                          <span className="text-muted-foreground">Already contacted</span>
                        ) : (
                          <span className="font-medium text-amber-700">Not contacted</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value, hint, warn }: { label: string; value: number | string; hint?: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", warn && "text-amber-700")}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

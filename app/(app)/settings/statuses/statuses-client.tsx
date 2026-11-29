"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DEFAULT_LEAD_STATUSES,
  MAX_STATUSES,
  MAX_STATUS_NAME,
  STATUS_COLOR_CLASSES,
  STATUS_COLORS_LIST,
  type LeadStatusConfig,
  type StatusColor,
} from "@/lib/leads/status-config";
import { saveLeadStatuses, type StatusSettings } from "./actions";

const SELECT =
  "h-9 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50";

// A row needs a stable key while its name is being typed.
type Row = LeadStatusConfig & { key: number };
let nextKey = 1;
const toRows = (list: LeadStatusConfig[]): Row[] => list.map((s) => ({ ...s, key: nextKey++ }));
const toList = (rows: Row[]): LeadStatusConfig[] => rows.map(({ name, color, stage }) => ({ name, color, stage }));

export function StatusesClient({ initial }: { initial: StatusSettings }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => toRows(initial.statuses));
  const [saved, setSaved] = useState(() => JSON.stringify(initial.statuses));
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify(toList(rows)) !== saved;
  const names = rows.map((r) => r.name.trim().toLowerCase());
  const duplicate = (i: number) => !!names[i] && names.indexOf(names[i]) !== i;
  const invalid = rows.some((r, i) => !r.name.trim() || duplicate(i)) || rows.length === 0;

  const update = (key: number, patch: Partial<LeadStatusConfig>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function move(index: number, by: number) {
    setRows((rs) => {
      const next = [...rs];
      const [row] = next.splice(index, 1);
      next.splice(index + by, 0, row);
      return next;
    });
  }

  function addRow() {
    const used = new Set(rows.map((r) => r.color));
    const color = STATUS_COLORS_LIST.find((c) => !used.has(c)) ?? "gray";
    setRows((rs) => [...rs, { key: nextKey++, name: "", color, stage: "none" }]);
  }

  function save(list: LeadStatusConfig[] | null) {
    startTransition(async () => {
      const res = await saveLeadStatuses(list);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      const statuses = "statuses" in res && res.statuses ? res.statuses : DEFAULT_LEAD_STATUSES;
      setRows(toRows(statuses));
      setSaved(JSON.stringify(statuses));
      toast.success(list ? "Statuses saved" : "Back to the default statuses");
      // The list comes from the app layout: refresh it for every screen.
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your statuses</CardTitle>
          <CardDescription>
            Shown in this order in every status dropdown. Leads that already have a status you rename or remove keep
            it, shown in grey.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.map((row, i) => (
            <div key={row.key} className="flex flex-wrap items-center gap-2 rounded-md border p-2">
              <div className="flex flex-col">
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  onClick={() => move(i, -1)}
                  disabled={i === 0 || pending}
                  aria-label={`Move ${row.name || "status"} up`}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  onClick={() => move(i, 1)}
                  disabled={i === rows.length - 1 || pending}
                  aria-label={`Move ${row.name || "status"} down`}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="min-w-[160px] flex-1">
                <Input
                  value={row.name}
                  maxLength={MAX_STATUS_NAME}
                  placeholder="Status name"
                  aria-label="Status name"
                  aria-invalid={!row.name.trim() || duplicate(i)}
                  onChange={(e) => update(row.key, { name: e.target.value })}
                  disabled={pending}
                />
                {duplicate(i) && <p className="mt-1 text-xs text-destructive">Already in the list</p>}
              </div>

              <select
                className={SELECT}
                value={row.color}
                onChange={(e) => update(row.key, { color: e.target.value as StatusColor })}
                aria-label={`Colour of ${row.name || "status"}`}
                disabled={pending}
              >
                {STATUS_COLORS_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c[0].toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>

              <select
                className={`${SELECT} max-w-[200px]`}
                value={row.stage}
                onChange={(e) => update(row.key, { stage: e.target.value })}
                aria-label={`Pipeline stage for ${row.name || "status"}`}
                disabled={pending}
              >
                <option value="auto">Stage: automatic</option>
                <option value="none">Stage: don&apos;t move</option>
                {initial.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    Move to {s.name}
                  </option>
                ))}
                {row.stage !== "auto" && row.stage !== "none" && !initial.stages.some((s) => s.id === row.stage) && (
                  <option value={row.stage}>Stage removed: don&apos;t move</option>
                )}
              </select>

              <span
                className={`hidden rounded border px-2 py-0.5 text-xs sm:inline-block ${STATUS_COLOR_CLASSES[row.color]}`}
              >
                {row.name.trim() || "Preview"}
              </span>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                disabled={pending || rows.length === 1}
                aria-label={`Remove ${row.name || "status"}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button type="button" variant="outline" onClick={addRow} disabled={pending || rows.length >= MAX_STATUSES}>
              <Plus className="mr-2 h-4 w-4" />
              Add status
            </Button>
            <div className="flex items-center gap-2">
              {!initial.isDefault || dirty ? (
                <Button type="button" variant="ghost" onClick={() => save(null)} disabled={pending}>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Use defaults
                </Button>
              ) : null}
              <Button type="button" onClick={() => save(toList(rows))} disabled={pending || !dirty || invalid}>
                {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save statuses
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How the stage setting works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            When an agent saves a status, the lead can move along the pipeline on its own, so the board shows the work
            your team is really doing.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <span className="font-medium text-foreground">Automatic</span>: matched by name. Contacted, Follow Up and
              Interested go to Contacted; Site Visit Scheduled, Site Visit Done and Negotiation go to the stage of the
              same name.
            </li>
            <li>
              <span className="font-medium text-foreground">Move to a stage</span>: always that stage.
            </li>
            <li>
              <span className="font-medium text-foreground">Don&apos;t move</span>: the stage stays as it is.
            </li>
          </ul>
          <p>
            A lead only ever moves forward, never back, and never into a won, lost or closed stage. Closing a lead
            stays a deliberate step on the pipeline board or the lead page.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

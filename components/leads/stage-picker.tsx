"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { updateLeadStage } from "@/app/(app)/leads/actions";

export interface PickerStage {
  id: string;
  name: string;
  color: string | null;
}

/**
 * Change a lead's pipeline stage right where the lead is shown: the leads
 * table, My Leads and the lead page. Agents on a phone had to open the
 * pipeline board and drag a card to do this.
 *
 * A native <select> under a coloured pill: on a phone it opens the system
 * picker, which is far easier to hit than a custom menu.
 */
export function StagePicker({
  leadId,
  leadName,
  stageId,
  stages,
  onChanged,
  disabled,
  size = "sm",
}: {
  leadId: string;
  leadName: string;
  stageId: string | null;
  stages: PickerStage[];
  onChanged?: (stage: PickerStage) => void;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const [current, setCurrent] = useState(stageId);
  const [pending, startTransition] = useTransition();
  // Follow the row when it changes from outside (a status save moved it).
  const [seen, setSeen] = useState(stageId);
  if (stageId !== seen) {
    setSeen(stageId);
    setCurrent(stageId);
  }

  const stage = stages.find((s) => s.id === current) || null;
  const color = stage?.color || "#94a3b8";

  function change(nextId: string) {
    const next = stages.find((s) => s.id === nextId);
    if (!next || nextId === current) return;
    const before = current;
    setCurrent(nextId);
    startTransition(async () => {
      const res = await updateLeadStage(leadId, nextId);
      if (res?.error) {
        setCurrent(before);
        toast.error(res.error);
        return;
      }
      onChanged?.(next);
      toast.success(`${leadName} moved to ${next.name}`);
    });
  }

  return (
    <label
      className={cn(
        "relative inline-flex max-w-full items-center gap-1 rounded-full border font-medium",
        size === "md" ? "h-8 px-3 text-sm" : "h-6 px-2 text-[11px]",
        disabled ? "opacity-70" : "cursor-pointer hover:bg-muted/60"
      )}
      style={{ borderColor: color, color }}
    >
      <span className="truncate">{stage?.name ?? "No stage"}</span>
      {pending ? (
        <Loader2 className="size-3 shrink-0 animate-spin" />
      ) : (
        !disabled && <ChevronDown className="size-3 shrink-0" />
      )}
      <select
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
        value={current ?? ""}
        onChange={(e) => change(e.target.value)}
        disabled={disabled || pending}
        aria-label={`Pipeline stage for ${leadName}`}
      >
        {!stage && <option value="">No stage</option>}
        {stages.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

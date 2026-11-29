"use client";

import { useEffect, useState, useTransition } from "react";
import { getLeads, getLeadsForExport, updateLeadAssignment, type LeadFilters } from "./actions";
import {
  bulkDeleteLeads,
  sendBulkWhatsApp,
  getBulkSendQuota,
} from "../settings/integrations/whatsapp-bulk-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Search,
  LayoutGrid,
  Phone,
  Mail,
  Download,
  Upload,
  Trash2,
  Send,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Share2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import Papa from "papaparse";
import { ImportLeadsDialog } from "./import-leads-dialog";
import { useLeadStatuses, useUser } from "@/lib/user-context";
import { StatusCell } from "./status-cell";
import { StagePicker } from "@/components/leads/stage-picker";
import { STATUS_SLOTS, remarkKey, statusKey, type LeadStatuses } from "./status-options";
import {
  DATE_PRESETS,
  NO_ASSIGNEE,
  NO_PROJECT,
  NO_STATUS,
  istToday,
  presetRange,
  type DatePreset,
} from "./lead-filters";
import { sendLeadsToCrm } from "../settings/connections/actions";
import { sessionEnded } from "@/lib/auth/session-ended";

const SOURCES = [
  "MANUAL",
  "GOOGLE_ADS",
  "FACEBOOK_ADS",
  "WEBSITE_FORM",
  "PORTAL_99ACRES",
  "PORTAL_MAGICBRICKS",
  "PORTAL_HOUSING",
  "WALK_IN",
  "REFERRAL",
  "CSV_IMPORT",
  "OTHER",
];

const SOURCE_COLORS: Record<string, string> = {
  MANUAL: "bg-gray-100 text-gray-700",
  GOOGLE_ADS: "bg-blue-100 text-blue-700",
  FACEBOOK_ADS: "bg-indigo-100 text-indigo-700",
  WEBSITE_FORM: "bg-green-100 text-green-700",
  PORTAL_99ACRES: "bg-orange-100 text-orange-700",
  PORTAL_MAGICBRICKS: "bg-red-100 text-red-700",
  PORTAL_HOUSING: "bg-teal-100 text-teal-700",
  WALK_IN: "bg-amber-100 text-amber-700",
  REFERRAL: "bg-purple-100 text-purple-700",
  CSV_IMPORT: "bg-cyan-100 text-cyan-700",
  OTHER: "bg-gray-100 text-gray-800",
};

/**
 * Bulk actions ask for confirmation inline rather than through window.confirm:
 * embedded browsers return false from it without ever drawing a dialog, which
 * silently turns every one of these buttons into a no-op.
 */
type BulkAction = "whatsapp" | "crm" | "delete";

/** What the filter bar shows. "all" / "any" mean no filter. */
interface FilterState {
  project: string;
  assignee: string;
  status: string;
  date: DatePreset;
  from: string;
  to: string;
  stage: string;
  source: string;
}

const NO_FILTERS: FilterState = {
  project: "all",
  assignee: "all",
  status: "all",
  date: "any",
  from: "",
  to: "",
  stage: "all",
  source: "all",
};

const plural = (n: number) => `${n} lead${n > 1 ? "s" : ""}`;

const CONFIRM_COPY: Record<BulkAction, (n: number) => string> = {
  whatsapp: (n) => `Send your WhatsApp welcome template to ${plural(n)}?`,
  crm: (n) => `Send ${plural(n)} to your connected CRM?`,
  delete: (n) => `Delete ${plural(n)}? They leave the pipeline.`,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Lead = any;

interface Stage {
  id: string;
  name: string;
  color: string;
}

interface Agent {
  id: string;
  name: string;
}

interface LeadsClientProps {
  initialLeads: Lead[];
  initialStages: Stage[];
  initialAgents: Agent[];
  /** Everyone who can hold leads, for the "Assigned to" filter. */
  owners?: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  initialTotal: number;
  pageSize: number;
}

export default function LeadsClient({
  initialLeads,
  initialStages,
  initialAgents,
  owners = [],
  projects,
  initialTotal,
  pageSize,
}: LeadsClientProps) {
  const { role } = useUser();
  const isAgent = role === "AGENT";
  const isReadOnly = role === "READ_ONLY";
  const leadStatuses = useLeadStatuses();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  // The filters behind the rows on screen. Text typed in the search box only
  // counts once it has been applied.
  const [appliedFilters, setAppliedFilters] = useState<LeadFilters>({});
  const [exporting, setExporting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [filterState, setFilterState] = useState<FilterState>(NO_FILTERS);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // ── Bulk selection ──
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [quota, setQuota] = useState<{ maxPerBatch: number; remainingToday: number } | null>(null);
  const [confirming, setConfirming] = useState<BulkAction | null>(null);

  useEffect(() => {
    if (selected.size > 0 && quota === null) {
      getBulkSendQuota().then(setQuota).catch(() => {});
    }
  }, [selected.size, quota]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((prev) =>
      prev.size === leads.length ? new Set() : new Set(leads.map((l: Lead) => l.id))
    );
  }

  async function handleBulkDelete() {
    if (!selected.size) return;
    setBulkBusy(true);
    try {
      const res = await bulkDeleteLeads(Array.from(selected));
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`Deleted ${res.deleted} lead${(res.deleted || 0) > 1 ? "s" : ""}`);
        // Refill the page; if that was all of the last page, step back one.
        const pagesLeft = Math.max(1, Math.ceil((total - (res.deleted || 0)) / pageSize));
        loadLeads(appliedFilters, Math.min(page, pagesLeft));
      }
    } finally {
      setBulkBusy(false);
      setConfirming(null);
    }
  }

  async function handleBulkWhatsApp() {
    if (!selected.size) return;
    const max = quota?.maxPerBatch ?? 30;
    if (selected.size > max) {
      toast.error(`You can send to at most ${max} leads per batch.`);
      return;
    }
    setBulkBusy(true);
    try {
      const res = await sendBulkWhatsApp(Array.from(selected));
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          `WhatsApp: ${res.sent} sent${res.failed ? `, ${res.failed} failed` : ""}${res.skipped ? `, ${res.skipped} without phone` : ""} · ${res.remainingToday} left today`
        );
        setQuota((q) => (q ? { ...q, remainingToday: res.remainingToday ?? q.remainingToday } : q));
        setSelected(new Set());
      }
    } finally {
      setBulkBusy(false);
      setConfirming(null);
    }
  }

  /**
   * Push the selected leads to every active connection.
   *
   * This is the other half of the auto-send switch: with it off, nothing
   * leaves BigLead until someone chooses these rows and presses this.
   */
  async function handleSendToCrm() {
    if (!selected.size) return;
    setBulkBusy(true);
    try {
      const res = await sendLeadsToCrm(Array.from(selected));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (res.failed) {
        toast.error(
          `${res.sent} delivered, ${res.failed} failed. Check Settings → Connections → Responses.`
        );
      } else {
        toast.success(`${res.sent} delivered`);
      }
      setSelected(new Set());
    } finally {
      setBulkBusy(false);
      setConfirming(null);
    }
  }

  function runConfirmed() {
    if (confirming === "whatsapp") handleBulkWhatsApp();
    else if (confirming === "crm") handleSendToCrm();
    else if (confirming === "delete") handleBulkDelete();
  }

  function buildFilters(state: FilterState): LeadFilters {
    const filters: LeadFilters = {};
    if (state.stage !== "all") filters.stage_id = state.stage;
    if (state.source !== "all") filters.source = state.source;
    if (state.project !== "all") filters.project_id = state.project;
    if (state.assignee !== "all") filters.assigned_to = state.assignee;
    if (state.status !== "all") filters.status = state.status;
    const range = state.date === "custom" ? { from: state.from, to: state.to } : presetRange(state.date);
    if (range.from) filters.date_from = range.from;
    if (range.to) filters.date_to = range.to;
    if (search.trim()) filters.search = search.trim();
    return filters;
  }

  /** Change one or more filters and reload from page 1. */
  function changeFilters(patch: Partial<FilterState>) {
    const next = { ...filterState, ...patch };
    setFilterState(next);
    // Picking "Custom range" waits for a date before it changes the rows.
    if (patch.date === "custom" && !next.from && !next.to) return;
    loadLeads(buildFilters(next), 1);
  }

  function clearFilters() {
    setSearch("");
    setFilterState(NO_FILTERS);
    loadLeads({}, 1);
  }

  const filtersActive =
    JSON.stringify(filterState) !== JSON.stringify(NO_FILTERS) || Object.keys(appliedFilters).length > 0;

  function loadLeads(filters: LeadFilters, nextPage: number) {
    startTransition(async () => {
      try {
        const data = await getLeads(filters, nextPage);
        setLeads(data.leads);
        setTotal(data.total);
        setPage(nextPage);
        setAppliedFilters(filters);
        // Bulk actions must only ever touch rows the user can see.
        setSelected(new Set());
        setConfirming(null);
        document.querySelector("main")?.scrollTo({ top: 0 });
      } catch {
        // A session ended elsewhere makes every request fail: say so and go
        // to sign-in rather than leave a page that cannot load anything.
        if (await sessionEnded()) {
          toast.error("You were signed out. Please sign in again.");
          router.replace("/login?reason=session_ended");
          return;
        }
        toast.error("Failed to load leads. Please try again.");
      }
    });
  }

  function handleSearchKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") loadLeads(buildFilters(filterState), 1);
  }

  async function handleAssign(leadId: string, agentId: string) {
    const assignedToId = agentId === "unassigned" ? null : agentId;
    const result = await updateLeadAssignment(leadId, assignedToId);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    // Optimistic update
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              assigned_user: assignedToId
                ? initialAgents.find((a) => a.id === assignedToId) || null
                : null,
            }
          : l
      )
    );
    toast.success(assignedToId ? "Lead assigned" : "Lead unassigned");
  }

  /** Push an inline status edit back into the row without a re-fetch. */
  function handleStatusSaved(
    leadId: string,
    next: LeadStatuses,
    stage?: { id: string; name: string; color: string | null } | null
  ) {
    setLeads((prev) =>
      prev.map((l: Lead) =>
        l.id === leadId
          ? {
              ...l,
              ...next,
              // The status also moved the lead forward in the pipeline.
              ...(stage ? { stage_id: stage.id, pipeline_stages: { ...(l.pipeline_stages || {}), ...stage } } : {}),
            }
          : l
      )
    );
  }

  async function handleExportCSV() {
    if (total === 0) {
      toast.error("No leads to export");
      return;
    }

    setExporting(true);
    let rows: Lead[];
    try {
      rows = await getLeadsForExport(appliedFilters);
    } catch {
      toast.error("Failed to export leads");
      return;
    } finally {
      setExporting(false);
    }

    const exportData = rows.map((l: Lead) => ({
      "Lead Name": l.name,
      "Phone": l.phone || "",
      "Email": l.email || "",
      "Email Is Placeholder": l.email_is_synthetic ? "Yes" : "",
      "Portal Relay Email": l.email_original || "",
      "Stage": l.pipeline_stages?.name || "",
      "Source": l.source || "",
      "Project": l.projects?.name || "",
      "Assigned To": l.assigned_user?.name || "Unassigned",
      ...Object.fromEntries(
        STATUS_SLOTS.flatMap((n) => [
          [`Status ${n}`, l[statusKey(n)] || ""],
          [`Status ${n} Remark`, l[remarkKey(n)] || ""],
        ])
      ),
      "Created At": l.created_at ? format(new Date(l.created_at), "PPp") : "",
    }));

    const csv = Papa.unparse(exportData);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `leads_export_${format(new Date(), "yyyyMMdd")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="space-y-4">
      <ImportLeadsDialog open={isImportOpen} onOpenChange={setIsImportOpen} projects={projects} />
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads</h1>
          <p className="text-muted-foreground">
            Manage and track all your leads.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={handleExportCSV} disabled={exporting}>
            {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Export
          </Button>
          {!isAgent && (
            <Button variant="outline" onClick={() => setIsImportOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Button>
          )}
          <Link
            href="/leads/kanban"
            className={buttonVariants({ variant: "outline" })}
          >
            <LayoutGrid className="mr-2 h-4 w-4" />
            Kanban
          </Link>
          <Link
            href="/leads/new"
            className={buttonVariants({ variant: "default" })}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Lead
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, phone, email..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
        </div>

        <Select
          items={{ all: "All projects", [NO_PROJECT]: "No project", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }}
          value={filterState.project}
          onValueChange={(v) => changeFilters({ project: v ?? "all" })}
        >
          <SelectTrigger className="w-[180px]" aria-label="Filter by project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
            <SelectItem value={NO_PROJECT}>No project</SelectItem>
          </SelectContent>
        </Select>

        {!isAgent && (
          <Select
            items={{ all: "Everyone", [NO_ASSIGNEE]: "Unassigned", ...Object.fromEntries(owners.map((o) => [o.id, o.name])) }}
            value={filterState.assignee}
            onValueChange={(v) => changeFilters({ assignee: v ?? "all" })}
          >
            <SelectTrigger className="w-[170px]" aria-label="Filter by assigned salesperson">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              {owners.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
              <SelectItem value={NO_ASSIGNEE}>Unassigned</SelectItem>
            </SelectContent>
          </Select>
        )}

        <Select
          items={{ all: "Any status", [NO_STATUS]: "No status yet", ...Object.fromEntries(leadStatuses.map((s) => [s.name, s.name])) }}
          value={filterState.status}
          onValueChange={(v) => changeFilters({ status: v ?? "all" })}
        >
          <SelectTrigger className="w-[170px]" aria-label="Filter by latest status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            {leadStatuses.map((s) => (
              <SelectItem key={s.name} value={s.name}>
                {s.name}
              </SelectItem>
            ))}
            <SelectItem value={NO_STATUS}>No status yet</SelectItem>
          </SelectContent>
        </Select>

        <Select
          items={DATE_PRESETS}
          value={filterState.date}
          onValueChange={(v) => changeFilters({ date: (v ?? "any") as DatePreset })}
        >
          <SelectTrigger className="w-[150px]" aria-label="Filter by date added">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(DATE_PRESETS) as DatePreset[]).map((k) => (
              <SelectItem key={k} value={k}>
                {DATE_PRESETS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {filterState.date === "custom" && (
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="From date"
              className="w-[150px]"
              value={filterState.from}
              max={filterState.to || istToday()}
              onChange={(e) => changeFilters({ from: e.target.value })}
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="To date"
              className="w-[150px]"
              value={filterState.to}
              min={filterState.from || undefined}
              max={istToday()}
              onChange={(e) => changeFilters({ to: e.target.value })}
            />
          </div>
        )}

        <Select
          items={{ all: "All stages", ...Object.fromEntries(initialStages.map((s) => [s.id, s.name])) }}
          value={filterState.stage}
          onValueChange={(v) => changeFilters({ stage: v ?? "all" })}
        >
          <SelectTrigger className="w-[160px]" aria-label="Filter by stage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All stages</SelectItem>
            {initialStages.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                <span className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full inline-block"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={{ all: "All sources", ...Object.fromEntries(SOURCES.map((s) => [s, s.replace(/_/g, " ")])) }}
          value={filterState.source}
          onValueChange={(v) => changeFilters({ source: v ?? "all" })}
        >
          <SelectTrigger className="w-[160px]" aria-label="Filter by source">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {SOURCES.map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {filtersActive && (
          <Button variant="ghost" size="sm" onClick={clearFilters} disabled={isPending}>
            <X className="mr-1 h-4 w-4" />
            Clear filters
          </Button>
        )}

        <span className="text-sm text-muted-foreground">
          {isPending ? "Loading..." : `${total} leads`}
        </span>
      </div>

      {/* Bulk actions toolbar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
          <span className="text-sm font-medium">{selected.size} selected</span>

          {confirming ? (
            /* Confirmation lives in the page, not a native confirm() dialog.
               Embedded browsers (the desktop app's own pane among them) return
               false from window.confirm without ever showing anything, which
               made these buttons look dead. */
            <>
              <span className="text-sm">{CONFIRM_COPY[confirming](selected.size)}</span>
              <Button size="sm" variant="outline" onClick={() => setConfirming(null)} disabled={bulkBusy}>
                Cancel
              </Button>
              <Button
                size="sm"
                className={confirming === "delete" ? "bg-red-600 text-white hover:bg-red-700" : ""}
                onClick={runConfirmed}
                disabled={bulkBusy}
              >
                {bulkBusy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                {confirming === "delete" ? "Delete" : "Send"}
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="outline" onClick={() => setConfirming("whatsapp")} disabled={bulkBusy}>
                <Send className="mr-1.5 size-3.5" /> Send WhatsApp
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirming("crm")} disabled={bulkBusy}>
                <Share2 className="mr-1.5 size-3.5" /> Send to CRM
              </Button>
              <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => setConfirming("delete")} disabled={bulkBusy}>
                <Trash2 className="mr-1.5 size-3.5" /> Delete
              </Button>
            </>
          )}

          <button onClick={() => { setConfirming(null); setSelected(new Set()); }} className="ml-auto p-1 rounded hover:bg-muted" aria-label="Clear selection">
            <X className="size-4 text-muted-foreground" />
          </button>
          {quota && (
            <span className="w-full text-[11px] text-muted-foreground">
              WhatsApp limits: max {quota.maxPerBatch} per batch · {quota.remainingToday} manual sends left today
            </span>
          )}
        </div>
      )}

      {/* Table */}
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
          <TableRow>
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  checked={leads.length > 0 && selected.size === leads.length}
                  onChange={toggleSelectAll}
                  className="size-4 accent-primary cursor-pointer"
                  aria-label="Select all leads"
                />
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="hidden md:table-cell">Contact</TableHead>
              <TableHead className="hidden lg:table-cell">Source</TableHead>
              <TableHead className="hidden lg:table-cell">Project</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="hidden xl:table-cell">Statuses</TableHead>
              <TableHead className="hidden sm:table-cell">Assigned</TableHead>
              <TableHead className="hidden md:table-cell">Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center">
                  No leads found.{" "}
                  <Link href="/leads/new" className="text-primary underline">
                    Create your first lead
                  </Link>
                </TableCell>
              </TableRow>
            ) : (
              leads.map((lead: Lead) => (
                <TableRow key={lead.id} className={`hover:bg-muted/50 ${selected.has(lead.id) ? "bg-primary/5" : ""}`}>
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selected.has(lead.id)}
                      onChange={() => toggleSelect(lead.id)}
                      className="size-4 accent-primary cursor-pointer"
                      aria-label={`Select ${lead.name}`}
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link
                      href={`/leads/${lead.id}`}
                      prefetch={false}
                      className="text-primary hover:underline"
                    >
                      {lead.name}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div className="flex flex-col gap-0.5 text-xs">
                      {lead.phone && (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {lead.phone}
                        </span>
                      )}
                      {lead.email && (
                        <span
                          className={`flex items-center gap-1 text-muted-foreground${
                            lead.email_is_synthetic
                              ? " italic decoration-dotted underline-offset-2 [text-decoration-line:underline]"
                              : ""
                          }`}
                          title={
                            lead.email_is_synthetic
                              ? `Placeholder — ${lead.source?.includes("99ACRES") ? "99acres" : "the portal"} sent ${lead.email_original || "a masked relay"} instead of a real address. Nothing reaches this inbox; use the phone number.`
                              : undefined
                          }
                        >
                          <Mail className="h-3 w-3" />
                          {lead.email}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                        SOURCE_COLORS[lead.source] || SOURCE_COLORS.OTHER
                      }`}
                    >
                      {lead.source?.replace(/_/g, " ")}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm hidden lg:table-cell">
                    {lead.projects?.name || (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StagePicker
                      leadId={lead.id}
                      leadName={lead.name}
                      stageId={lead.stage_id}
                      stages={initialStages}
                      disabled={isReadOnly}
                      onChanged={(s) =>
                        setLeads((prev) =>
                          prev.map((l) =>
                            l.id === lead.id ? { ...l, stage_id: s.id, pipeline_stages: { ...(l.pipeline_stages || {}), ...s } } : l
                          )
                        )
                      }
                    />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <StatusCell
                      leadId={lead.id}
                      leadName={lead.name}
                      value={lead}
                      onSaved={(next, stage) => handleStatusSaved(lead.id, next, stage)}
                    />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <select
                      className="h-8 w-[150px] text-xs rounded-md border border-input bg-background px-2 py-1 focus:outline-none focus:ring-2 focus:ring-ring"
                      value={lead.assigned_user?.id || "unassigned"}
                      onChange={(e) => handleAssign(lead.id, e.target.value)}
                      disabled={isAgent}
                    >
                      <option value="unassigned">Unassigned</option>
                      {initialAgents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                    {/* Date and time stacked: reps need to know a lead landed
                        twenty minutes ago, not just "today". */}
                    <span
                      className="flex flex-col leading-tight"
                      title={format(new Date(lead.created_at), "EEEE, d MMMM yyyy 'at' h:mm:ss a")}
                    >
                      <span className="whitespace-nowrap">
                        {format(new Date(lead.created_at), "MMM d, yyyy")}
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground/80">
                        {format(new Date(lead.created_at), "h:mm a")}
                      </span>
                    </span>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {total > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadLeads(appliedFilters, page - 1)}
              disabled={isPending || page <= 1}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Previous
            </Button>
            <span className="text-sm tabular-nums text-muted-foreground">
              Page {page} of {Math.ceil(total / pageSize)}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadLeads(appliedFilters, page + 1)}
              disabled={isPending || page * pageSize >= total}
            >
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

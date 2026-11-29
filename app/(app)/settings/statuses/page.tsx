import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getStatusSettings } from "./actions";
import { StatusesClient } from "./statuses-client";

export const metadata = {
  title: "Lead statuses | Big Lead CRM",
};

export default async function LeadStatusesPage() {
  const data = await getStatusSettings();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Back to settings">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">Lead statuses</h1>
          <p className="text-muted-foreground">
            The statuses your team picks after each call, and which pipeline stage each one moves the lead to.
          </p>
        </div>
      </div>

      {"error" in data ? (
        <p className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">{data.error}</p>
      ) : (
        <StatusesClient initial={data} />
      )}
    </div>
  );
}

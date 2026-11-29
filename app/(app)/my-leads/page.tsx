import { getMyAssignedLeads } from "./actions";
import { getStages } from "../settings/pipeline/actions";
import { MyLeadsClient } from "./my-leads-client";

export const metadata = {
  title: "My Leads | Big Lead CRM",
};

export default async function MyLeadsPage() {
  const [leads, stages] = await Promise.all([
    getMyAssignedLeads(),
    // The stage picker on each card; without it the cards still work.
    getStages().catch(() => []),
  ]);

  return (
    <MyLeadsClient
      initialLeads={leads}
      stages={(stages || []).map((s: { id: string; name: string; color: string | null }) => ({ id: s.id, name: s.name, color: s.color }))}
    />
  );
}

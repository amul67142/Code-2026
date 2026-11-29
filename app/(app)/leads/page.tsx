import { getLeads, getAgentsForAssignment, getLeadOwners } from "./actions";
import { getStages } from "../settings/pipeline/actions";
import { getProjects } from "../projects/actions";
import LeadsClient from "./leads-client";

export const metadata = {
  title: "Leads | Big Lead CRM",
};

/**
 * Leads page — Server Component.
 * Fetches data on the server so the page renders instantly.
 */
export default async function LeadsPage() {
  const [{ leads, total, pageSize }, stages, agents, projects, owners] = await Promise.all([
    getLeads(),
    getStages(),
    getAgentsForAssignment(),
    // For the project filter and the CSV import; a failure must not take the page down.
    getProjects().catch(() => []),
    // For the "Assigned to" filter.
    getLeadOwners().catch(() => []),
  ]);

  return (
    <LeadsClient
      initialLeads={leads}
      initialTotal={total}
      pageSize={pageSize}
      initialStages={stages}
      initialAgents={agents}
      owners={owners.map((o) => ({ id: o.id, name: o.name || "Unnamed" }))}
      projects={projects.map((p: { id: string; name: string }) => ({ id: p.id, name: p.name }))}
    />
  );
}

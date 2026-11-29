import { getDashboardMetrics, getEmailAnalytics, getTeamReport } from "./actions";
import ReportsClient from "./reports-client";

export default async function ReportsPage() {
  const [initialData, initialEmail, initialTeam] = await Promise.all([
    getDashboardMetrics(30), // Default to last 30 days
    getEmailAnalytics(30),
    getTeamReport(30),
  ]);

  return (
    <div className="flex-1 w-full p-4 md:p-8 pt-6">
      <ReportsClient initialData={initialData} initialEmail={initialEmail} initialTeam={initialTeam} />
    </div>
  );
}

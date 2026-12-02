import EmailsClient from "./emails-client";

export const metadata = {
  title: "Email Templates — Big Lead CRM Owner",
};

/**
 * Previews of the system emails. Platform-only: these templates are the same
 * for every company, so client accounts don't see this page.
 */
export default function OwnerEmailsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Email Templates</h1>
        <p className="mt-1 text-sm text-zinc-400">Preview the automated emails the platform sends.</p>
      </div>
      <EmailsClient />
    </div>
  );
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SelectPlanClient } from "./select-plan-client";
import { MemberLocked } from "./member-locked";
import { getBillingState } from "@/lib/billing/state";
import { reconcilePendingOrders } from "@/lib/billing/fulfil";
import { getFirstMonthOffer } from "@/lib/billing/promo";
import { BASIC_PRICING, type CompanyPricing } from "@/lib/billing/plans";

export const metadata = {
  title: "Unlock Your Workspace — BigLead CRM",
  description: "Start your free trial or choose a plan to activate your account.",
};

// Billing state behind auth cookies — never prerender.
export const dynamic = "force-dynamic";

export default async function SelectPlanPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("users")
    .select("id, company_id, role, phone, companies(name)")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  let phase: string = "NONE";
  let seatsUsed = 1;
  let waitingLeads = 0;
  let trialUsed = false;
  let pricing: CompanyPricing = BASIC_PRICING;
  let firstMonthDiscount = 0;
  let firstMonthCode: string | null = null;
  // Platform month still paid, only the seat charges ran out: pay seats alone.
  let seatsOnly = false;
  let paidSeats = 0;

  if (profile?.company_id) {
    // A payment whose confirmation never reached us is applied here, so
    // "refresh this page" after a dropped connection actually works.
    await reconcilePendingOrders(profile.company_id).catch(() => 0);

    const state = await getBillingState(profile.company_id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const companyName = (profile.companies as any)?.name;
    const onboarded = !!companyName && companyName !== "Pending Onboarding";
    if (state.access) redirect(onboarded ? "/dashboard" : "/onboarding");

    // Only the Super Admin pays. Everyone else is told to ask them, with no
    // plans or prices on screen (the payment API refuses them anyway).
    if (profile.role !== "SUPER_ADMIN") {
      const { data: owner } = await admin
        .from("users")
        .select("name")
        .eq("company_id", profile.company_id)
        .eq("role", "SUPER_ADMIN")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      return (
        <div className="min-h-screen bg-[#fafafa] py-12 px-4 sm:px-6 lg:px-8">
          <MemberLocked userEmail={user.email || ""} phase={state.phase} ownerName={owner?.name || null} />
        </div>
      );
    }

    phase = state.phase;
    seatsUsed = Math.max(1, state.seatsUsed);
    trialUsed = !!state.trialEndsAt;
    pricing = state.pricing;
    seatsOnly = state.platformPaid && state.seatsLapsed;
    paidSeats = state.seats;
    const offer = await getFirstMonthOffer(profile.company_id).catch(() => null);
    if (offer) {
      firstMonthDiscount = offer.discountFor(pricing.platformFee);
      firstMonthCode = offer.code;
    }

    // Leads that arrived while locked: the reason to pay today.
    const lockedSince =
      state.phase === "TRIAL_ENDED"
        ? state.trialEndsAt
        : seatsOnly
          ? state.seatsPeriodEnd
          : state.phase === "LOCKED"
            ? state.periodEnd
            : null;
    if (lockedSince) {
      const { count } = await admin
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("company_id", profile.company_id)
        .is("deleted_at", null)
        .gte("created_at", lockedSince);
      waitingLeads = count || 0;
    }
  }

  // One trial per phone number as well as per workspace.
  const phone = String(user.user_metadata?.phone || profile?.phone || "").replace(/\D/g, "");
  if (!trialUsed && phone.length >= 10) {
    const { data: claim } = await admin.from("trial_claims").select("phone").eq("phone", phone).maybeSingle();
    trialUsed = !!claim;
  }

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col justify-between py-12 px-4 sm:px-6 lg:px-8">
      <SelectPlanClient
        userEmail={user.email || ""}
        phase={phase}
        trialAvailable={!trialUsed}
        seatsUsed={seatsUsed}
        waitingLeads={waitingLeads}
        pricing={pricing}
        firstMonthDiscount={firstMonthDiscount}
        firstMonthCode={firstMonthCode}
        seatsOnly={seatsOnly}
        paidSeats={paidSeats}
      />
    </div>
  );
}

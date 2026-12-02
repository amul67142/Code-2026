"use client";

import { Lock, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/**
 * What a team member sees when the workspace is locked. Payment is the Super
 * Admin's job (the payment API refuses anyone else), so no plans or prices
 * here: just what happened and who to ask.
 */
export function MemberLocked({
  userEmail,
  phase,
  ownerName,
}: {
  userEmail: string;
  phase: string;
  ownerName: string | null;
}) {
  const headline =
    phase === "TRIAL_ENDED"
      ? "Your account's free trial has expired"
      : phase === "NONE"
        ? "Your account is not active yet"
        : "Your account's plan has expired";

  async function signOut() {
    // This browser only: the same person may be signed in on their phone.
    await createClient().auth.signOut({ scope: "local" });
    window.location.href = "/login";
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-16">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://res.cloudinary.com/dy2zpgv6q/image/upload/v1779118448/Gemini_Generated_Image_2kpsnp2kpsnp2kps_1_-Photoroom_ddqkxb.png"
          alt="BigLead"
          className="h-10 w-auto object-contain"
        />
        <div className="flex items-center gap-4">
          <span className="hidden text-xs text-zinc-500 sm:inline">
            Signed in as: <strong className="text-zinc-700">{userEmail}</strong>
          </span>
          <button
            onClick={signOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            <LogOut className="size-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full bg-zinc-100">
          <Lock className="size-5 text-zinc-600" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">{headline}</h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600">
          Please contact your Super Admin{ownerName ? <> (<strong className="text-zinc-800">{ownerName}</strong>)</> : null} to
          continue using BigLead.
        </p>
        <p className="mt-4 text-xs text-zinc-400">Your leads and data are safe. Everything comes back as soon as the account is renewed.</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Check again
        </button>
      </div>
    </div>
  );
}

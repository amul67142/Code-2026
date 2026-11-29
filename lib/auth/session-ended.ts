"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * After a server call fails: is it because the session is gone? It can end
 * without this tab knowing (signed out on another device, or someone signed
 * in to the same account elsewhere; one device per login). A network blip is
 * not a signed-out session, so only a definite "no session" answer counts.
 */
export async function sessionEnded(): Promise<boolean> {
  try {
    const { data, error } = await createClient().auth.getUser();
    if (!error) return !data.user;
    const status = (error as { status?: number }).status;
    return error.name === "AuthSessionMissingError" || status === 401 || status === 403;
  } catch {
    return false;
  }
}

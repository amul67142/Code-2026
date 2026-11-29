"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Signs the user out after 1 hour with no mouse, keyboard or touch activity,
 * then sends them to /login?reason=timeout.
 *
 * Activity is shared across every open BigLead tab (localStorage), so a tab
 * left in the background never times out while the user works in another.
 * The sign-out is local to this browser: an idle laptop must not sign the
 * same user out of their phone. (Supabase's default sign-out is global.)
 *
 * Also: when the session ends from another tab (log out, timeout), this tab
 * goes to the login page instead of failing on its next click.
 */
const TIMEOUT_MS = 60 * 60 * 1000; // 1 hour
const CHECK_MS = 60 * 1000; // check every minute
const WRITE_EVERY_MS = 15 * 1000; // how often activity is shared with other tabs
const KEY = "biglead:last-activity";

function sharedActivity(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

function shareActivity(at: number) {
  try {
    localStorage.setItem(KEY, String(at));
  } catch {
    /* private mode or storage blocked: this tab still tracks its own */
  }
}

export function AutoLogout() {
  const router = useRouter();
  const lastActivity = useRef<number>(Date.now());
  const lastShared = useRef<number>(0);

  useEffect(() => {
    const supabase = createClient();
    let leaving = false;
    const leave = (reason: string) => {
      if (leaving) return;
      leaving = true;
      router.replace(`/login?reason=${reason}`);
    };

    const markActive = () => {
      const now = Date.now();
      lastActivity.current = now;
      if (now - lastShared.current >= WRITE_EVERY_MS) {
        lastShared.current = now;
        shareActivity(now);
      }
    };
    markActive();
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));

    const interval = setInterval(async () => {
      const last = Math.max(lastActivity.current, sharedActivity());
      if (Date.now() - last < TIMEOUT_MS) return;
      clearInterval(interval);
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        /* ignore */
      }
      leave("timeout");
    }, CHECK_MS);

    // Signed out in another tab: follow it to the login page.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") leave("signed_out");
    });

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
      clearInterval(interval);
      sub.subscription.unsubscribe();
    };
  }, [router]);

  return null;
}

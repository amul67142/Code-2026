"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { getNotificationSettings, saveAgentEmails } from "./notification-actions";

/** Settings → Company: whether agents get an email for each new lead. */
export function NotificationsCard() {
  const [loaded, setLoaded] = useState(false);
  const [on, setOn] = useState(false);
  const [onTrial, setOnTrial] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getNotificationSettings().then((res) => {
      if ("error" in res) return;
      setOn(res.agentEmails && !res.onTrial);
      setOnTrial(res.onTrial);
      setLoaded(true);
    });
  }, []);

  async function change(next: boolean) {
    setSaving(true);
    setOn(next);
    const res = await saveAgentEmails(next);
    setSaving(false);
    if ("error" in res) {
      setOn(!next);
      toast.error(res.error);
      return;
    }
    toast.success(next ? "Agents will get an email for each new lead" : "Agent emails turned off");
  }

  if (!loaded) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="size-4" /> Email notifications
        </CardTitle>
        <CardDescription>Emails BigLead sends to your team.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium">Email agents when a lead is assigned to them</p>
            <p className="mt-1 text-xs text-muted-foreground">
              One email per new lead, with the lead&apos;s name, phone and a link to it. WhatsApp alerts to agents and
              the in-app bell are not affected.
            </p>
            {onTrial && (
              <p className="mt-2 text-xs font-medium text-amber-700">
                Please upgrade to turn on email notifications. They are not included in the free trial.{" "}
                <Link href="/settings/billing" className="underline underline-offset-2">
                  Upgrade
                </Link>
              </p>
            )}
          </div>
          <Switch
            checked={on}
            disabled={saving || onTrial}
            onCheckedChange={(v) => change(Boolean(v))}
            aria-label="Email agents when a lead is assigned to them"
          />
        </div>
      </CardContent>
    </Card>
  );
}

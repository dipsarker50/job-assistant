"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Settings } from "@/types";

type Props = {
  settings: Settings;
  loginEmail: string;
  /** From the link in the confirmation email. */
  code?: string;
};

export function AlertEmail({ settings, loginEmail, code }: Props) {
  const router = useRouter();
  const { run, ...action } = useAction();
  const test = useAction();
  const { alertEmail, newAlertEmail } = settings;
  const address = alertEmail ?? loginEmail;
  const shown = newAlertEmail ?? alertEmail ?? "";

  useEffect(() => {
    if (!code) return;
    // The code works once, so a reload must not send it again.
    router.replace("/settings#alerts", { scroll: false });
    void run(async () => {
      await sendToBackend("POST", "/settings/alert-email/confirm", { code });
      router.refresh();
      return "Address confirmed.";
    });
    // Only when a link is opened.
  }, [code]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("alertEmail")).trim();
    void run(async () => {
      if (email) await sendToBackend("POST", "/settings/alert-email", { email });
      else await sendToBackend("DELETE", "/settings/alert-email");
      router.refresh();
    });
  }
  const sendTest = () =>
    test.run(async () => {
      await sendToBackend("POST", "/settings/alert-email/test");
      showToast("Test email sent. Look in Spam too.");
    });

  return (
    <form onSubmit={save} className="grid grid-cols-1 gap-4">
      <p className="min-w-0 break-words">
        Job alerts go to <strong>{address}</strong>.
      </p>
      {newAlertEmail && (
        <Message tone="info">
          We sent a link to <strong>{newAlertEmail}</strong>. Open it within 24 hours, on this device. To get a new
          link, save again.
        </Message>
      )}
      <Field
        key={shown}
        label="Alert email address"
        name="alertEmail"
        type="email"
        autoComplete="email"
        maxLength={254}
        defaultValue={shown}
        hint="Leave it empty to use your login email. Password resets always go to your login email."
      />
      <Notice error={action.error ?? test.error} success={action.success} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Saving…" done="Saved">
          Save
        </Button>
        <Button type="button" variant="outline" action={test} busy="Sending…" onClick={sendTest}>
          Send test email
        </Button>
      </div>
    </form>
  );
}

"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function TwoFactorForm() {
  const action = useAction();
  const [useBackup, setUseBackup] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code")).trim();
    void action.run(async () => {
      if (useBackup) unwrap(await authClient.twoFactor.verifyBackupCode({ code }));
      else unwrap(await authClient.twoFactor.verifyTotp({ code }));
      window.location.assign("/");
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <h1 className="text-xl font-semibold">Enter your login code</h1>
      <Notice error={action.error} />
      <Field
        key={useBackup ? "backup" : "app"}
        label={useBackup ? "Backup code" : "6-digit code from your authenticator app"}
        name="code"
        inputMode={useBackup ? "text" : "numeric"}
        autoComplete="one-time-code"
        autoFocus
        required
      />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Checking…" : "Continue"}
      </Button>
      <Button type="button" variant="secondary" onClick={() => setUseBackup(!useBackup)}>
        {useBackup ? "Use my authenticator app" : "Use a backup code"}
      </Button>
    </form>
  );
}

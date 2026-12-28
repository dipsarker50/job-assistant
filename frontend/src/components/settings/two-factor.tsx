"use client";

import { useRouter } from "next/navigation";
import { toDataURL } from "qrcode";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

type Setup = { qrCode: string; secret: string; backupCodes: string[] };

export function TwoFactor({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const action = useAction();
  const [setup, setSetup] = useState<Setup | null>(null);

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password"));
    void action.run(async () => {
      if (enabled) {
        unwrap(await authClient.twoFactor.disable({ password }));
        form.reset();
        router.refresh();
        return;
      }
      const data = unwrap(await authClient.twoFactor.enable({ password }));
      if (!("totpURI" in data)) throw new Error("Could not start setup. Please try again.");
      setSetup({
        qrCode: await toDataURL(data.totpURI),
        secret: new URL(data.totpURI).searchParams.get("secret") ?? "",
        backupCodes: data.backupCodes,
      });
    });
  }

  function confirmCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code")).trim();
    void action.run(async () => {
      unwrap(await authClient.twoFactor.verifyTotp({ code }));
      setSetup(null);
      router.refresh();
    });
  }

  if (setup) {
    return (
      <form onSubmit={confirmCode} className="grid gap-4">
        <p className="text-sm">1. Scan this with an authenticator app.</p>
        <img src={setup.qrCode} alt="QR code for your authenticator app" width={180} height={180} />
        <p className="text-sm break-all">
          Or type this code: <code>{setup.secret}</code>
        </p>
        <p className="text-sm">
          2. Keep these backup codes somewhere safe. Each works once if you lose your phone.
        </p>
        <ul className="grid grid-cols-2 gap-1 rounded-md border border-line bg-surface p-3 font-mono text-sm">
          {setup.backupCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <Field
          label="3. Enter the 6-digit code from the app"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
        />
        <Notice error={action.error} />
        <Button type="submit" disabled={action.pending} className="justify-self-start">
          Turn on
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={submitPassword} className="grid gap-4">
      <p className="text-sm">Two-step login is {enabled ? "on" : "off"}.</p>
      <Field
        label="Confirm your password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="secondary" disabled={action.pending}>
          {enabled ? "Turn off" : "Set up"}
        </Button>
        <Notice error={action.error} />
      </div>
    </form>
  );
}

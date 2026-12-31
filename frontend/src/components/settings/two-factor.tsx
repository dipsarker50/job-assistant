"use client";

import { useRouter } from "next/navigation";
import { toDataURL } from "qrcode";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

type Setup = { qrCode: string; secret: string; backupCodes: string[] };

export function TwoFactor({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [setup, setSetup] = useState<Setup | null>(null);

  function start() {
    setSetup(null);
    setOpen(true);
  }
  function finish(message: string) {
    setOpen(false);
    showToast(message);
    router.refresh();
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    void action.run(async () => {
      if (enabled) {
        unwrap(await authClient.twoFactor.disable({ password }));
        return finish("Two-step login is off.");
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
      finish("Two-step login is on.");
    });
  }

  const cancel = (
    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
      Cancel
    </Button>
  );
  return (
    <div className="grid justify-items-start gap-4">
      <p>
        {enabled
          ? "On. The app asks for a code from your phone when you log in."
          : "Off. Turn it on to protect your account with a code from your phone."}
      </p>
      <Button variant={enabled ? "outline" : "main"} aria-haspopup="dialog" onClick={start}>
        {enabled ? "Turn off" : "Turn on"}
      </Button>
      <Dialog
        open={open}
        title={enabled ? "Turn off two-step login?" : "Turn on two-step login"}
        onClose={() => setOpen(false)}
      >
        {setup ? (
          <form key="code" onSubmit={confirmCode} className="grid gap-4">
            <p>1. Scan this with an authenticator app.</p>
            <img
              className="rounded-field"
              src={setup.qrCode}
              alt="QR code for your authenticator app"
              width={180}
              height={180}
            />
            <p className="break-all">
              Or type this code: <code>{setup.secret}</code>
            </p>
            <p>2. Keep these backup codes somewhere safe. Each works once if you lose your phone.</p>
            <ul className="grid grid-cols-2 gap-1 rounded-field bg-card p-4 font-mono text-small">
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
            <div className="flex flex-wrap gap-3">
              <Button type="submit" action={action} busy="Checking…">
                Turn on
              </Button>
              {cancel}
            </div>
          </form>
        ) : (
          <form key="password" onSubmit={submitPassword} className="grid gap-4">
            <Field
              label="Confirm your password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
            <Notice error={action.error} />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" action={action} busy="Checking…">
                {enabled ? "Turn off" : "Continue"}
              </Button>
              {cancel}
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}

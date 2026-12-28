"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { TwoFactorForm } from "@/components/auth/two-factor-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function LoginForm({ message, error }: { message: string | null; error: string | null }) {
  const login = useAction();
  const resend = useAction();
  const [step, setStep] = useState<"password" | "code">("password");
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    setUnverifiedEmail(null);
    void login.run(async () => {
      const result = await authClient.signIn.email({
        email,
        password: String(form.get("password")),
      });
      if (result.error?.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedEmail(email);
        throw new Error("Confirm your email before logging in.");
      }
      const data = unwrap(result);
      if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) setStep("code");
      else window.location.assign("/");
    });
  }

  if (step === "code") return <TwoFactorForm />;

  return (
    <form onSubmit={submit} className="grid gap-4">
      <h1 className="text-xl font-semibold">Log in</h1>
      <Notice error={login.error ?? error} success={message} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <Button type="submit" disabled={login.pending}>
        {login.pending ? "Logging in…" : "Log in"}
      </Button>
      {unverifiedEmail && (
        <Button
          type="button"
          variant="secondary"
          disabled={resend.pending}
          onClick={() =>
            resend.run(async () => {
              unwrap(
                await authClient.sendVerificationEmail({
                  email: unverifiedEmail,
                  callbackURL: "/login?verified=1",
                }),
              );
              return "Sent. Check your inbox.";
            })
          }
        >
          Send the confirmation email again
        </Button>
      )}
      <Notice error={resend.error} success={resend.success} />
      <p className="flex justify-between text-sm">
        <Link href="/signup" className="text-brand underline">
          Create an account
        </Link>
        <Link href="/forgot-password" className="text-brand underline">
          Forgot password?
        </Link>
      </p>
    </form>
  );
}

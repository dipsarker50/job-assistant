"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function ForgotPasswordForm() {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    void action.run(async () => {
      unwrap(await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }));
      return "If that email has an account, a reset link is on its way.";
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <h1 className="text-xl font-semibold">Reset your password</h1>
      <Notice error={action.error} success={action.success} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Sending…" : "Send reset link"}
      </Button>
      <Link href="/login" className="text-sm text-brand underline">
        Back to log in
      </Link>
    </form>
  );
}

"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function ResetPasswordForm({ token }: { token: string }) {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newPassword = String(new FormData(event.currentTarget).get("password"));
    void action.run(async () => {
      unwrap(await authClient.resetPassword({ newPassword, token }));
      window.location.assign("/login?reset=1");
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <Notice error={action.error} />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        hint="At least 12 characters. You will be logged out everywhere."
        required
      />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}

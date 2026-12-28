"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function ChangePassword() {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    void action.run(async () => {
      unwrap(
        await authClient.changePassword({
          currentPassword: String(values.get("current")),
          newPassword: String(values.get("new")),
          revokeOtherSessions: true,
        }),
      );
      form.reset();
      return "Password changed.";
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field
        label="Current password"
        name="current"
        type="password"
        autoComplete="current-password"
        required
      />
      <Field
        label="New password"
        name="new"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        hint="At least 12 characters"
        required
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={action.pending}>
          Change password
        </Button>
        <Notice error={action.error} success={action.success} />
      </div>
    </form>
  );
}

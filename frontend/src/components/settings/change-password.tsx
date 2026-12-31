"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function ChangePassword() {
  const action = useAction();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void action.run(async () => {
      unwrap(
        await authClient.changePassword({
          currentPassword: String(values.get("current")),
          newPassword: String(values.get("new")),
          revokeOtherSessions: true,
        }),
      );
      close();
      showToast("Password changed.");
    });
  }

  return (
    <div className="grid justify-items-start gap-4">
      <p>Use 12 to 128 characters.</p>
      <Button variant="outline" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Change password
      </Button>
      <Dialog open={open} title="Change password" onClose={close}>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
          <Field
            label="New password"
            name="new"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            hint="At least 12 characters. Your other devices are logged out."
            required
          />
          <Notice error={action.error} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" action={action} busy="Saving…">
              Save password
            </Button>
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

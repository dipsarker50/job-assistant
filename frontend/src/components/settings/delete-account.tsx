"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function DeleteAccount() {
  const action = useAction();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    void action.run(async () => {
      unwrap(await authClient.deleteUser({ password }));
      window.location.assign("/signup");
    });
  }

  return (
    <div className="grid justify-items-start gap-2">
      <p>This deletes your jobs, CVs, documents, keys and settings. It cannot be undone.</p>
      <Button variant="delete" className="-mb-2 -ml-3" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Dialog open={open} title="Delete your account?" onClose={close}>
        <form onSubmit={submit} className="grid gap-4">
          <p>Everything is deleted for good.</p>
          <Field
            label="Enter your password to confirm"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Notice error={action.error} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="danger" action={action} busy="Deleting…">
              Delete account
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

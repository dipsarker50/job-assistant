"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function DeleteAccount() {
  const action = useAction();
  const [confirming, setConfirming] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    void action.run(async () => {
      unwrap(await authClient.deleteUser({ password }));
      window.location.assign("/signup");
    });
  }

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Delete my account
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <p className="text-sm">This cannot be undone.</p>
      <Field
        label="Enter your password to confirm"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <Notice error={action.error} />
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={action.pending}>
          Delete permanently
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

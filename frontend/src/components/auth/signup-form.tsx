"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authClient, unwrap } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";

export function SignupForm() {
  const action = useAction();
  const [sentTo, setSentTo] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    void action.run(async () => {
      unwrap(
        await authClient.signUp.email({
          name: String(form.get("name")),
          email,
          password: String(form.get("password")),
          callbackURL: "/login?verified=1",
        }),
      );
      setSentTo(email);
    });
  }

  if (sentTo) {
    return (
      <div className="grid gap-3">
        <h1 className="text-xl font-semibold">Check your email</h1>
        <p>
          If {sentTo} is new here, we sent it a confirmation link. Already have an account?{" "}
          <Link href="/login" className="text-brand underline">
            Log in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <h1 className="text-xl font-semibold">Create an account</h1>
      <Notice error={action.error} />
      <Field label="Name" name="name" autoComplete="name" maxLength={100} required />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        hint="At least 12 characters"
        required
      />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Creating…" : "Create account"}
      </Button>
      <p className="text-sm">
        Already have an account?{" "}
        <Link href="/login" className="text-brand underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

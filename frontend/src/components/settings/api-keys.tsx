"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Credential, Provider } from "@/types";

const providers: { id: Provider; name: string; use: string }[] = [
  { id: "apify", name: "Apify", use: "Job search" },
  { id: "openrouter", name: "OpenRouter", use: "AI" },
  { id: "openai", name: "OpenAI", use: "AI" },
  { id: "deepinfra", name: "DeepInfra", use: "AI" },
  { id: "gemini", name: "Google Gemini", use: "AI" },
  { id: "claude", name: "Claude", use: "AI" },
  { id: "tokenharbor", name: "TokenHarbor", use: "AI" },
];

export function ApiKeys({ credentials }: { credentials: Credential[] }) {
  return (
    <div className="grid gap-7">
      <p className="text-sm text-muted">You need Apify and any one of the AI providers.</p>
      {providers.map((provider) => (
        <ApiKeyForm
          key={provider.id}
          provider={provider}
          saved={credentials.find((credential) => credential.provider === provider.id)}
        />
      ))}
    </div>
  );
}

type FormProps = { provider: (typeof providers)[number]; saved?: Credential };

function ApiKeyForm({ provider, saved }: FormProps) {
  const router = useRouter();
  const action = useAction();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const secret = String(new FormData(form).get("secret"));
    void action.run(async () => {
      await sendToBackend("PUT", `/credentials/${provider.id}`, { secret });
      form.reset();
      router.refresh();
      return `${provider.name} key saved.`;
    });
  }

  function remove() {
    void action.run(async () => {
      await sendToBackend("DELETE", `/credentials/${provider.id}`);
      router.refresh();
      return `${provider.name} key removed.`;
    });
  }

  return (
    <form onSubmit={save} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <Field
        label={`${provider.name} (${provider.use})`}
        name="secret"
        type="password"
        autoComplete="off"
        placeholder={saved ? `Saved, ends in ${saved.lastFour}` : "Paste your key"}
        required
      />
      <div className="flex items-center gap-2">
        <Button type="submit" variant="secondary" disabled={action.pending}>
          {saved ? "Replace key" : "Save key"}
        </Button>
        {saved && (
          <Button type="button" variant="secondary" disabled={action.pending} onClick={remove}>
            Remove
          </Button>
        )}
      </div>
      <div className="col-span-full empty:hidden">
        <Notice error={action.error} success={action.success} />
      </div>
    </form>
  );
}

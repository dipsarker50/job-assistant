"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Row, Rows } from "@/components/ui/rows";
import { showToast } from "@/components/ui/toast";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Credential, Provider } from "@/types";

const providers: { id: Provider; name: string; title?: string }[] = [
  { id: "apify", name: "Apify", title: "Apify, for job search" },
  { id: "openrouter", name: "OpenRouter" },
  { id: "openai", name: "OpenAI" },
  { id: "deepinfra", name: "DeepInfra" },
  { id: "gemini", name: "Google Gemini" },
  { id: "claude", name: "Claude" },
  { id: "tokenharbor", name: "TokenHarbor" },
];

export function ApiKeys({ credentials }: { credentials: Credential[] }) {
  return (
    <Rows label="API keys">
      {providers.map((provider) => (
        <KeyRow
          key={provider.id}
          provider={provider}
          saved={credentials.find((credential) => credential.provider === provider.id)}
        />
      ))}
    </Rows>
  );
}

type RowProps = { provider: (typeof providers)[number]; saved?: Credential };

function KeyRow({ provider, saved }: RowProps) {
  const router = useRouter();
  const action = useAction();
  const [open, setOpen] = useState<"key" | "remove" | null>(null);
  const { id, name, title } = provider;
  const close = () => setOpen(null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = String(new FormData(event.currentTarget).get("secret"));
    void action.run(async () => {
      await sendToBackend("PUT", `/credentials/${id}`, { secret });
      close();
      showToast(`${name} key saved.`);
      router.refresh();
    });
  }
  const remove = () =>
    action.run(async () => {
      await sendToBackend("DELETE", `/credentials/${id}`);
      close();
      showToast(`${name} key removed.`);
      router.refresh();
    });

  const label = <span className="sr-only"> for {name}</span>;
  return (
    <Row title={title ?? name} note={saved ? `Saved. Ends in ${saved.lastFour}` : "No key yet"}>
      <Button variant="outline" aria-haspopup="dialog" onClick={() => setOpen("key")}>
        {saved ? "Replace" : "Add key"}
        {label}
      </Button>
      {saved && (
        <Button variant="delete" aria-haspopup="dialog" onClick={() => setOpen("remove")}>
          Remove{label}
        </Button>
      )}
      <Dialog open={open === "key"} title={`${name} key`} onClose={close}>
        <form onSubmit={save} className="grid gap-4">
          <Field
            label="Paste your key"
            name="secret"
            type="password"
            autoComplete="off"
            hint="It is saved encrypted and never shown again."
            required
          />
          <Notice error={action.error} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" action={action} busy="Saving…">
              Save key
            </Button>
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
          </div>
        </form>
      </Dialog>
      <ConfirmDialog
        open={open === "remove"}
        title={`Remove the ${name} key?`}
        confirm="Remove"
        busy="Removing…"
        action={action}
        onConfirm={remove}
        onClose={close}
      >
        {id === "apify" ? "Job searches stop working until you add a key again." : `The app cannot use ${name} without it.`}
      </ConfirmDialog>
    </Row>
  );
}

"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { KeySteps } from "@/components/setup/key-steps";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { providers } from "@/lib/providers";
import { useAction } from "@/lib/use-action";
import type { Provider } from "@/types";

type Props = { provider: Provider; model?: string; onSaved: (modelChosen: boolean) => void };

/** Saves a key only if it works. With `model`, that AI model is chosen too. */
export function KeyForm({ provider, model, onSaved }: Props) {
  const router = useRouter();
  const action = useAction();
  const { name } = providers[provider];

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = String(new FormData(event.currentTarget).get("secret"));
    void action.run(async () => {
      await sendToBackend("PUT", `/credentials/${provider}`, { secret });
      let modelChosen = false;
      try {
        if (provider === "apify") await getFromBackend("/searches/check-key");
        else {
          const models = await getFromBackend<string[]>(`/ai/models/${provider}`);
          if (model && models.includes(model)) {
            await sendToBackend("PUT", "/settings", { aiProvider: provider, aiModel: model });
            modelChosen = true;
          }
        }
      } catch (problem) {
        // A key that does not work must not look like a finished step.
        await sendToBackend("DELETE", `/credentials/${provider}`).catch(() => {});
        throw problem;
      }
      showToast(`Your ${name} key works.`);
      onSaved(modelChosen);
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <KeySteps provider={provider} />
      <form onSubmit={save} className="grid gap-4">
        <Field
          label={`Your ${name} key`}
          name="secret"
          type="password"
          autoComplete="off"
          hint="It is saved encrypted and never shown again. You can remove it in Settings at any time."
          required
        />
        <Notice error={action.error} />
        <Button type="submit" action={action} busy="Checking…" className="justify-self-start max-wide:w-full">
          Save and check
        </Button>
      </form>
    </div>
  );
}

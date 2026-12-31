"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { AiProvider, Credential, Settings } from "@/types";

const names: Record<AiProvider, string> = {
  openrouter: "OpenRouter",
  openai: "OpenAI",
  deepinfra: "DeepInfra",
  gemini: "Google Gemini",
  claude: "Claude",
  tokenharbor: "TokenHarbor",
};

type Props = { credentials: Credential[]; settings: Settings; backup?: boolean };

/** Chooses the main AI, or the backup that takes over when the main one fails. */
export function AiModel({ credentials, settings, backup = false }: Props) {
  const router = useRouter();
  const action = useAction();
  const saved = backup
    ? { provider: settings.backupProvider, model: settings.backupModel }
    : { provider: settings.aiProvider, model: settings.aiModel };
  const available = credentials.flatMap(({ provider }) => (provider === "apify" ? [] : [provider]));
  const [chosen, setChosen] = useState<AiProvider | null>(saved.provider);
  const [models, setModels] = useState<string[]>([]);
  const suggested = (backup && available.find((id) => id !== settings.aiProvider)) || available[0];
  const provider = chosen && available.includes(chosen) ? chosen : suggested;
  const savedModel = saved.provider === provider ? saved.model : null;

  if (!provider) return <p className="text-sm text-muted">Save an AI key above first.</p>;

  function loadModels() {
    void action.run(async () => {
      const list = await getFromBackend<string[]>(`/ai/models/${provider}`);
      setModels(list);
      return `Your key works. ${list.length} models found.`;
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const model = String(new FormData(event.currentTarget).get("model"));
    void action.run(async () => {
      const choice = backup ? { backupProvider: provider, backupModel: model } : { aiProvider: provider, aiModel: model };
      await sendToBackend("PUT", "/settings", choice);
      router.refresh();
      return backup ? "Backup AI saved." : "AI model saved.";
    });
  }

  function turnOff() {
    void action.run(async () => {
      await sendToBackend("PUT", "/settings", { backupProvider: null, backupModel: null });
      router.refresh();
      return "Backup AI is off.";
    });
  }

  const options = models.length > 0 ? models : savedModel ? [savedModel] : [];
  return (
    <form onSubmit={submit} className="grid gap-4">
      <Select
        label={backup ? "Backup provider" : "Provider"}
        value={provider}
        onChange={(event) => {
          setChosen(event.target.value as AiProvider);
          setModels([]);
        }}
      >
        {available.map((id) => (
          <option key={id} value={id}>
            {names[id]}
          </option>
        ))}
      </Select>
      {provider === "tokenharbor" && (
        <p className="text-sm text-danger">
          TokenHarbor&apos;s free models are not private. Its staff may read the facts from your CV, and other companies
          may train their AI on them.
        </p>
      )}
      {options.length > 0 && (
        <Select key={`${provider}-${models.length}`} label={backup ? "Backup model" : "Model"} name="model" defaultValue={savedModel ?? ""} required>
          <option value="" disabled>
            Choose a model
          </option>
          {options.map((model) => (
            <option key={model}>{model}</option>
          ))}
        </Select>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {options.length > 0 && (
          <Button type="submit" disabled={action.pending}>
            {backup ? "Save backup" : "Save model"}
          </Button>
        )}
        {backup && saved.provider && (
          <Button type="button" variant="secondary" disabled={action.pending} onClick={turnOff}>
            Turn off backup
          </Button>
        )}
        <Button type="button" variant="secondary" disabled={action.pending} onClick={loadModels}>
          {action.pending ? "Working…" : backup ? "Check key and list backup models" : "Check key and list models"}
        </Button>
      </div>
      <Notice error={action.error} success={action.success} />
    </form>
  );
}

"use client";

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
};

type Props = { credentials: Credential[]; settings: Settings };

export function AiModel({ credentials, settings }: Props) {
  const action = useAction();
  const available = credentials.flatMap(({ provider }) => (provider === "apify" ? [] : [provider]));
  const [chosen, setChosen] = useState<AiProvider | null>(settings.aiProvider);
  const [models, setModels] = useState<string[]>([]);
  const provider = chosen && available.includes(chosen) ? chosen : available[0];
  const savedModel = settings.aiProvider === provider ? settings.aiModel : null;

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
    const aiModel = String(new FormData(event.currentTarget).get("model"));
    void action.run(async () => {
      await sendToBackend("PUT", "/settings", { aiProvider: provider, aiModel });
      return "AI model saved.";
    });
  }

  const options = models.length > 0 ? models : savedModel ? [savedModel] : [];
  return (
    <form onSubmit={submit} className="grid gap-4">
      <Select
        label="Provider"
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
      {options.length > 0 && (
        <Select key={`${provider}-${models.length}`} label="Model" name="model" defaultValue={savedModel ?? ""} required>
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
            Save model
          </Button>
        )}
        <Button type="button" variant="secondary" disabled={action.pending} onClick={loadModels}>
          {action.pending ? "Working…" : "Check key and list models"}
        </Button>
      </div>
      <Notice error={action.error} success={action.success} />
    </form>
  );
}

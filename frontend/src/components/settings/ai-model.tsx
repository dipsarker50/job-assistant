"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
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

  const [turningOn, setTurningOn] = useState(false);

  if (!provider) return <p>Add an AI key above first.</p>;
  if (backup && !saved.provider && !turningOn) {
    return (
      <div className="grid justify-items-start gap-4">
        <p>It is used when the main AI fails or reaches its limit. It is off now.</p>
        <Notice success={action.success} />
        <Button variant="dark" onClick={() => setTurningOn(true)}>
          Turn on backup
        </Button>
      </div>
    );
  }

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
      setTurningOn(false);
      router.refresh();
      return "Backup AI is off.";
    });
  }

  const options = models.length > 0 ? models : savedModel ? [savedModel] : [];
  return (
    <form onSubmit={submit} className="grid gap-4">
      {backup && <p>It is used when the main AI fails or reaches its limit.</p>}
      <div className="grid gap-4 wide:grid-cols-2">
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
        <Select
          key={`${provider}-${models.length}`}
          label={backup ? "Backup model" : "Model"}
          name="model"
          defaultValue={savedModel ?? ""}
          disabled={options.length === 0}
          required
        >
          <option value="" disabled>
            {options.length > 0 ? "Choose a model" : "List the models first"}
          </option>
          {options.map((model) => (
            <option key={model}>{model}</option>
          ))}
        </Select>
      </div>
      {provider === "tokenharbor" && (
        <Message tone="warn">
          <strong className="font-[690]">TokenHarbor&apos;s free models are not private.</strong> Its staff may read the
          facts from your CV, and other companies may train their AI on them.
        </Message>
      )}
      <Notice error={action.error} success={action.success} />
      <div className="flex flex-wrap items-center gap-3 max-wide:*:w-full">
        {options.length > 0 && (
          <Button type="submit" action={action} busy="Saving…">
            {backup ? "Save backup" : "Save model"}
          </Button>
        )}
        <Button
          type="button"
          variant={options.length > 0 ? "outline" : "main"}
          action={action}
          busy="Checking…"
          onClick={loadModels}
        >
          {backup ? "Check key and list backup models" : "Check key and list models"}
        </Button>
        {backup &&
          (saved.provider ? (
            <Button type="button" variant="delete" action={action} busy="Turning off…" onClick={turnOff}>
              Turn off backup
            </Button>
          ) : (
            <Button type="button" variant="text" onClick={() => setTurningOn(false)}>
              Cancel
            </Button>
          ))}
      </div>
    </form>
  );
}

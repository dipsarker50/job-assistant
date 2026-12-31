"use client";

import { useState } from "react";
import { AiModel } from "@/components/settings/ai-model";
import { KeyForm } from "@/components/setup/key-form";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { providers } from "@/lib/providers";
import type { AiProvider, Credential, Settings } from "@/types";

const offers = [
  {
    id: "openrouter",
    model: "z-ai/glm-5.3:free",
    title: "Free",
    by: "OpenRouter",
    points: ["Costs nothing, no card needed", "About 50 answers a day", "At the limit, work waits and continues later"],
  },
  {
    id: "claude",
    model: "claude-haiku-5-5",
    title: "Paid",
    by: "Claude Haiku 5.5",
    points: ["You pay Claude for what you use", "No small daily limit like the free one", "Needs credit before you start"],
  },
] as const;
const others: AiProvider[] = ["openai", "gemini", "deepinfra", "tokenharbor"];

type Props = { credentials: Credential[]; settings: Settings; onSaved: () => void };

export function ChooseAi({ credentials, settings, onSaved }: Props) {
  const [chosen, setChosen] = useState<AiProvider | null>(null);
  const [adding, setAdding] = useState(false);
  /** Its key works, but the user still has to choose a model. */
  const [keyOnly, setKeyOnly] = useState<AiProvider>();
  const hasKey = credentials.some((credential) => credential.provider !== "apify");

  if ((keyOnly || (hasKey && !settings.aiModel)) && !adding) {
    return (
      <div className="grid gap-4">
        <p>Your key is saved. Now choose the model that reads your CV and scores jobs.</p>
        <AiModel key={keyOnly} credentials={credentials} settings={settings} first={keyOnly} />
        <Button variant="text" className="justify-self-start" onClick={() => setAdding(true)}>
          Use another AI
        </Button>
      </div>
    );
  }

  const offer = offers.find(({ id }) => id === chosen);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div role="group" aria-label="Choose your AI" className="grid gap-4 wide:grid-cols-2">
        {offers.map(({ id, title, by, points }) => (
          <button
            key={id}
            type="button"
            aria-pressed={chosen === id}
            onClick={() => setChosen(id)}
            className={`press flex min-w-0 flex-col items-start rounded-[1.25rem] p-5 text-left ring-inset ${chosen === id ? "bg-tint ring-3 ring-accent" : "ring-2 ring-field hover:bg-tint"}`}
          >
            <span className="heading block">{title}</span>
            <span className="mt-1 block font-[640]">{by}</span>
            {points.map((point) => (
              <span key={point} className="mt-2 block text-muted">
                {point}
              </span>
            ))}
          </button>
        ))}
      </div>
      <p className="-mt-2 text-small text-muted">Prices and limits are from December 2026 and can change.</p>
      <Select
        label="Or use another AI"
        value={chosen && others.includes(chosen) ? chosen : ""}
        onChange={(event) => setChosen((event.target.value || null) as AiProvider | null)}
      >
        <option value="">Choose a provider</option>
        {others.map((id) => (
          <option key={id} value={id}>
            {providers[id].name}
          </option>
        ))}
      </Select>
      {chosen && (
        <KeyForm
          key={chosen}
          provider={chosen}
          model={offer?.model}
          onSaved={(modelChosen) => {
            setAdding(false);
            setKeyOnly(modelChosen ? undefined : chosen);
            if (modelChosen) onSaved();
          }}
        />
      )}
    </div>
  );
}

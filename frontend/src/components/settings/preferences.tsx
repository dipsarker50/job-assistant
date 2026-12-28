"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Settings } from "@/types";

export function Preferences({ settings }: { settings: Settings }) {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      await sendToBackend("PUT", "/settings", {
        timezone: String(form.get("timezone")).trim(),
        qualifyThreshold: Number(form.get("qualifyThreshold")),
      });
      return "Preferences saved.";
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field
        label="Timezone"
        name="timezone"
        defaultValue={settings.timezone}
        hint="For example Asia/Dhaka or Europe/London"
        required
      />
      <Field
        label="Lowest score for a good match"
        name="qualifyThreshold"
        type="number"
        min={0}
        max={100}
        defaultValue={settings.qualifyThreshold}
        hint="Jobs are scored from 0 to 100"
        required
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={action.pending}>
          Save preferences
        </Button>
        <Notice error={action.error} success={action.success} />
      </div>
    </form>
  );
}

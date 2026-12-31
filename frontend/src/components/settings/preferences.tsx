"use client";

import type { FormEvent } from "react";
import { ThemeField } from "@/components/settings/theme-field";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { sendToBackend } from "@/lib/api";
import type { Theme } from "@/lib/theme";
import { useAction } from "@/lib/use-action";
import type { Settings } from "@/types";

type Props = { settings: Settings; timezones: string[]; theme: Theme };

export function Preferences({ settings, timezones, theme }: Props) {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      await sendToBackend("PUT", "/settings", {
        timezone: String(form.get("timezone")),
        qualifyThreshold: Number(form.get("qualifyThreshold")),
      });
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 wide:grid-cols-2">
        <Select label="Timezone" name="timezone" defaultValue={settings.timezone}>
          {timezones.map((name) => (
            <option key={name} value={name}>
              {name.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
        <Field
          label="Lowest score for a good match"
          name="qualifyThreshold"
          type="number"
          min={0}
          max={100}
          hint="Emails from daily searches list only jobs with this score or more."
          defaultValue={settings.qualifyThreshold}
          required
        />
        <ThemeField initial={theme} />
      </div>
      <Notice error={action.error} />
      <Button type="submit" className="justify-self-start max-wide:w-full" action={action} busy="Saving…" done="Saved">
        Save
      </Button>
    </form>
  );
}

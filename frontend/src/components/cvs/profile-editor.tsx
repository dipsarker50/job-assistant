"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv, Profile } from "@/types";

const empty: Profile = { skills: [], experience: [], education: [], projects: [], other: [] };
const lists = [
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education" },
  { id: "projects", label: "Projects" },
  { id: "other", label: "Awards, certificates and more" },
] as const;

export function ProfileEditor({ cv }: { cv: Cv }) {
  const router = useRouter();
  const action = useAction();
  const [profile, setProfile] = useState(cv.profile);
  const [confirmed, setConfirmed] = useState(Boolean(cv.profileConfirmedAt));

  function change(next: Partial<Profile>) {
    setProfile({ ...(profile ?? empty), ...next });
    setConfirmed(false);
  }

  function changeJob(index: number, next: Partial<Profile["experience"][number]>) {
    change({ experience: profile!.experience.map((job, i) => (i === index ? { ...job, ...next } : job)) });
  }

  const extract = () =>
    action.run(async () => {
      const saved = await sendToBackend<{ profile: Profile }>("POST", `/cvs/${cv.id}/profile/extract`);
      setProfile(saved.profile);
      setConfirmed(false);
      router.refresh();
    });

  function confirm(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      const saved = await sendToBackend<{ profile: Profile }>("PUT", `/cvs/${cv.id}/profile`, profile);
      setProfile(saved.profile);
      setConfirmed(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={confirm} className="grid gap-5">
      <p className="text-sm text-muted">
        AI may only use facts from this list when it writes. Check it carefully, then confirm it. Your CV text is sent
        to the AI provider you chose in Settings.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant={profile ? "secondary" : "primary"} disabled={action.pending} onClick={extract}>
          {action.pending ? "Working…" : profile ? "Read my CV again" : "Read facts from my CV"}
        </Button>
        {!profile && (
          <Button type="button" variant="secondary" onClick={() => setProfile(empty)}>
            Type them myself
          </Button>
        )}
      </div>
      {profile && (
        <>
          {profile.experience.map((job, index) => (
            <fieldset key={index} className="grid gap-3 rounded-md border border-line bg-surface p-4">
              <legend className="px-1 text-sm font-medium">Job {index + 1}</legend>
              <Field label="Job title" value={job.title} onChange={(e) => changeJob(index, { title: e.target.value })} />
              <Field label="Employer" value={job.organization} onChange={(e) => changeJob(index, { organization: e.target.value })} />
              <Field label="Dates" value={job.period} onChange={(e) => changeJob(index, { period: e.target.value })} />
              <Lines label="What you did" value={job.facts} onChange={(facts) => changeJob(index, { facts })} />
              <button
                type="button"
                className="justify-self-start text-sm text-danger underline"
                onClick={() => change({ experience: profile.experience.filter((_, i) => i !== index) })}
              >
                Remove this job
              </button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="secondary"
            className="justify-self-start"
            onClick={() =>
              change({ experience: [...profile.experience, { title: "", organization: "", period: "", facts: [] }] })
            }
          >
            Add a job
          </Button>
          {lists.map(({ id, label }) => (
            <Lines key={id} label={label} value={profile[id]} onChange={(value) => change({ [id]: value })} />
          ))}
          <Button type="submit" disabled={action.pending || confirmed}>
            {confirmed ? "Confirmed" : "These facts are correct"}
          </Button>
        </>
      )}
      <Notice error={action.error} />
    </form>
  );
}

type LinesProps = { label: string; value: string[]; onChange: (value: string[]) => void };

function Lines({ label, value, onChange }: LinesProps) {
  return (
    <TextArea
      label={label}
      hint="One per line"
      className="text-sm"
      rows={Math.min(Math.max(value.length + 1, 3), 14)}
      value={value.join("\n")}
      onChange={(event) => onChange(event.target.value.split("\n"))}
    />
  );
}

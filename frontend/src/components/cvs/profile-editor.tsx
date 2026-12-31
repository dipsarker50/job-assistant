"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { ContactFields } from "@/components/cvs/contact-fields";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Contact, Cv, Profile } from "@/types";

const empty: Profile = { skills: [], experience: [], education: [], projects: [], other: [] };
const lists = [
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education" },
  { id: "projects", label: "Projects" },
  { id: "other", label: "Awards, certificates and more" },
] as const;

type Saved = { profile: Profile; contact?: Contact | null };

export function ProfileEditor({ cv, readNow }: { cv: Cv; readNow: boolean }) {
  const router = useRouter();
  const action = useAction();
  const [profile, setProfile] = useState(cv.profile);
  const [contact, setContact] = useState(cv.contact);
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
      const saved = await sendToBackend<Saved>("POST", `/cvs/${cv.id}/profile/extract`);
      setProfile(saved.profile);
      if (saved.contact) setContact(saved.contact);
      setConfirmed(false);
      router.refresh();
    });

  // A new PDF or Word file is read at once, without another click.
  const started = useRef(false);
  useEffect(() => {
    if (!readNow || cv.profile || started.current) return;
    started.current = true;
    void extract();
  });

  function confirm(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      const saved = contact
        ? await sendToBackend<Saved>("PUT", `/cvs/${cv.id}/details`, { profile, contact })
        : await sendToBackend<Saved>("PUT", `/cvs/${cv.id}/profile`, profile);
      setProfile(saved.profile);
      setConfirmed(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={confirm} className="grid gap-5">
      {confirmed ? (
        <Message>
          <strong className="font-[690]">Confirmed.</strong> AI uses only these facts.
        </Message>
      ) : (
        <Message tone={profile ? "warn" : "info"}>
          {profile && <strong className="font-[690]">Not confirmed yet. </strong>}
          AI may use only the facts in this list. Check them carefully, then confirm. Your CV text is sent to the AI
          provider you chose in Settings{cv.design ? ", without your email, phone number and links" : ""}.
        </Message>
      )}
      {profile && (
        <>
          {contact && (
            <ContactFields
              contact={contact}
              onChange={(next) => {
                setContact(next);
                setConfirmed(false);
              }}
            />
          )}
          {profile.experience.map((job, index) => (
            <fieldset key={index} className="grid gap-4 border-b-[1.5px] border-line pb-3">
              <legend className={profile.experience.length > 1 ? "mb-3 text-name font-[690]" : "sr-only"}>
                Job {index + 1}
              </legend>
              <div className="grid gap-4 wide:grid-cols-2">
                <Field label="Job title" value={job.title} onChange={(e) => changeJob(index, { title: e.target.value })} />
                <Field
                  label="Employer"
                  value={job.organization}
                  onChange={(e) => changeJob(index, { organization: e.target.value })}
                />
              </div>
              <Field label="Dates" value={job.period} onChange={(e) => changeJob(index, { period: e.target.value })} />
              <Lines label="What you did" value={job.facts} onChange={(facts) => changeJob(index, { facts })} />
              <Button
                type="button"
                variant="delete"
                className="-ml-3 justify-self-start"
                onClick={() => change({ experience: profile.experience.filter((_, i) => i !== index) })}
              >
                Remove this job
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="text"
            className="-my-3 -ml-3 justify-self-start"
            onClick={() =>
              change({ experience: [...profile.experience, { title: "", organization: "", period: "", facts: [] }] })
            }
          >
            Add a job
          </Button>
          {lists.map(({ id, label }) => (
            <Lines key={id} label={label} value={profile[id]} onChange={(value) => change({ [id]: value })} />
          ))}
        </>
      )}
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3 max-wide:*:w-full">
        {profile && (
          <Button type="submit" action={action} busy="Saving…" disabled={confirmed}>
            These facts are correct
          </Button>
        )}
        <Button type="button" variant={profile ? "outline" : "main"} action={action} busy="Reading…" onClick={extract}>
          {profile ? "Read my CV again" : "Read facts from my CV"}
        </Button>
        {!profile && (
          <Button type="button" variant="outline" onClick={() => setProfile(empty)}>
            Type them myself
          </Button>
        )}
      </div>
    </form>
  );
}

type LinesProps = { label: string; value: string[]; onChange: (value: string[]) => void };

function Lines({ label, value, onChange }: LinesProps) {
  return (
    <TextArea
      label={label}
      hint="One per line"
      rows={Math.min(Math.max(value.length + 1, 3), 14)}
      value={value.join("\n")}
      onChange={(event) => onChange(event.target.value.split("\n"))}
    />
  );
}

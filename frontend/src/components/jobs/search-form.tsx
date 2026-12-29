"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary } from "@/types";

export function SearchForm({ cvs }: { cvs: CvSummary[] }) {
  const router = useRouter();
  const action = useAction();
  const [source, setSource] = useState("linkedin");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { postedWithinDays, maxJobs, remote, ...values } = Object.fromEntries(new FormData(event.currentTarget));
    void action.run(async () => {
      await sendToBackend("POST", "/searches", {
        ...values,
        remote: remote === "on",
        postedWithinDays: Number(postedWithinDays),
        maxJobs: Number(maxJobs),
      });
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Select label="Website" name="source" value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="linkedin">LinkedIn</option>
        <option value="bdjobs">Bdjobs</option>
      </Select>
      <Field label="Job title" name="keyword" placeholder="Web Developer" minLength={2} maxLength={100} required />
      {source === "linkedin" ? (
        <Field label="Location" name="location" defaultValue="Bangladesh" maxLength={100} />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Select label="Type" name="jobType">
            <option value="">Any</option>
            <option value="fulltime">Full-time</option>
            <option value="parttime">Part-time</option>
            <option value="contract">Contract</option>
            <option value="internship">Internship</option>
          </Select>
          <Select label="Level" name="jobLevel">
            <option value="">Any</option>
            <option value="Entry">Entry</option>
            <option value="Mid">Mid</option>
            <option value="Top">Top</option>
          </Select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Select label="Posted in" name="postedWithinDays" defaultValue="7">
          <option value="1">Past day</option>
          <option value="7">Past week</option>
          <option value="30">Past month</option>
        </Select>
        <Field label="Most jobs" name="maxJobs" type="number" min={1} max={100} defaultValue={25} required />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="remote" className="accent-brand" />
        Remote jobs
      </label>
      <CvSelect cvs={cvs} />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Starting…" : "Search"}
      </Button>
      <Notice error={action.error} />
      <p className="text-sm text-muted">Uses your Apify credit for the search and your AI credit for the scores.</p>
    </form>
  );
}

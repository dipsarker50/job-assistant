"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { SearchChoices } from "@/types";

/** What to search for. Used by single and daily searches, as items of their grid. */
export function SearchFields({ initial }: { initial?: SearchChoices }) {
  const [source, setSource] = useState<string>(initial?.source ?? "linkedin");
  const filters = initial?.filters;
  return (
    <>
      <Select label="Website" name="source" value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="linkedin">LinkedIn</option>
        <option value="bdjobs">Bdjobs</option>
      </Select>
      <Field label="Job title" name="keyword" defaultValue={initial?.keyword} placeholder="Web Developer" minLength={2} maxLength={100} required />
      {source === "linkedin" ? (
        <Field label="Location" name="location" defaultValue={filters?.location ?? "Bangladesh"} maxLength={100} />
      ) : (
        <div className="grid gap-4 wide:grid-cols-2">
          <Select label="Type" name="jobType" defaultValue={filters?.jobType}>
            <option value="">Any</option>
            <option value="fulltime">Full-time</option>
            <option value="parttime">Part-time</option>
            <option value="contract">Contract</option>
            <option value="internship">Internship</option>
          </Select>
          <Select label="Level" name="jobLevel" defaultValue={filters?.jobLevel}>
            <option value="">Any</option>
            <option value="Entry">Entry</option>
            <option value="Mid">Mid</option>
            <option value="Top">Top</option>
          </Select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Select label="Posted in" name="postedWithinDays" defaultValue={filters?.postedWithinDays ?? 7}>
          <option value="1">Past day</option>
          <option value="7">Past week</option>
          <option value="30">Past month</option>
        </Select>
        <Field label="Most jobs" name="maxJobs" type="number" min={1} max={100} defaultValue={initial?.maxJobs ?? 25} required />
      </div>
      <label className="flex min-h-11.5 items-center gap-3 font-[560]">
        <input type="checkbox" name="remote" defaultChecked={filters?.remote} />
        Remote jobs only
      </label>
    </>
  );
}

/** Turns the fields above into what the backend expects. */
export function readSearchFields(form: FormData) {
  const { postedWithinDays, maxJobs, remote, ...values } = Object.fromEntries(form);
  return {
    ...values,
    remote: remote === "on",
    postedWithinDays: Number(postedWithinDays),
    maxJobs: Number(maxJobs),
  };
}

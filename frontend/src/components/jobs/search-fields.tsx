"use client";

import { useId, useState } from "react";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { SearchChoices } from "@/types";

const UK_PLACES = [
  "London", "Birmingham", "Manchester", "Leeds", "Glasgow", "Edinburgh", "Liverpool", "Bristol", "Sheffield",
  "Newcastle upon Tyne", "Nottingham", "Leicester", "Cardiff", "Belfast", "Southampton", "Portsmouth", "Brighton",
  "Reading", "Milton Keynes", "Oxford", "Cambridge", "Coventry", "Derby", "York", "Bath", "Exeter", "Plymouth",
  "Norwich", "Swansea", "Aberdeen", "Dundee",
];

/** What to search for. Used by single and daily searches, as items of their grid. */
export function SearchFields({ initial }: { initial?: SearchChoices }) {
  const [source, setSource] = useState<string>(initial?.source ?? "linkedin");
  const filters = initial?.filters;
  /** A saved place belongs to its own website. */
  const place = initial?.source === source ? filters?.location : undefined;
  const places = useId();
  const type = (
    <Select label="Type" name="jobType" defaultValue={filters?.jobType}>
      <option value="">Any</option>
      <option value="fulltime">Full-time</option>
      <option value="parttime">Part-time</option>
      <option value="contract">Contract</option>
      <option value="internship">Internship</option>
    </Select>
  );
  return (
    <>
      <Select label="Website" name="source" value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="linkedin">LinkedIn</option>
        <option value="bdjobs">Bdjobs</option>
        <option value="indeed">Indeed UK</option>
      </Select>
      <Field label="Job title" name="keyword" defaultValue={initial?.keyword} placeholder="Web Developer" minLength={2} maxLength={100} required />
      {source === "linkedin" && (
        <Field key="linkedin" label="Location" name="location" defaultValue={place ?? "Bangladesh"} maxLength={100} />
      )}
      {source === "indeed" && (
        <>
          <div className="grid gap-4 wide:grid-cols-2">
            <Field
              key="indeed"
              label="UK city or postcode"
              name="location"
              list={places}
              defaultValue={place}
              placeholder="London"
              hint="Leave it empty for the whole UK."
              maxLength={100}
            />
            <datalist id={places}>
              {UK_PLACES.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <Select label="Distance" name="distanceMiles" defaultValue={filters?.distanceMiles ?? 10}>
              <option value="5">Within 5 miles</option>
              <option value="10">Within 10 miles</option>
              <option value="25">Within 25 miles</option>
              <option value="50">Within 50 miles</option>
            </Select>
          </div>
          {type}
        </>
      )}
      {source === "bdjobs" && (
        <div className="grid gap-4 wide:grid-cols-2">
          {type}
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
          <option value="30">{source === "indeed" ? "Any time" : "Past month"}</option>
        </Select>
        <Field label="Most jobs" name="maxJobs" type="number" min={1} max={100} defaultValue={initial?.maxJobs ?? 25} required />
      </div>
      <label className="flex min-h-11.5 items-center gap-3 font-[560]">
        <input type="checkbox" name="remote" defaultChecked={filters?.remote} />
        Remote jobs only
      </label>
      {source === "indeed" && (
        <label className="flex min-h-11.5 items-center gap-3 font-[560]">
          <input type="checkbox" name="visaSponsorship" defaultChecked={filters?.visaSponsorship} />
          Only adverts that mention visa sponsorship
        </label>
      )}
    </>
  );
}

/** Turns the fields above into what the backend expects. */
export function readSearchFields(form: FormData) {
  const { postedWithinDays, maxJobs, remote, distanceMiles, visaSponsorship, ...values } = Object.fromEntries(form);
  return {
    ...values,
    remote: remote === "on",
    postedWithinDays: Number(postedWithinDays),
    maxJobs: Number(maxJobs),
    ...(distanceMiles && { distanceMiles: Number(distanceMiles) }),
    ...(visaSponsorship && { visaSponsorship: true }),
  };
}

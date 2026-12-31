"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Icon } from "@/components/ui/icon";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { TagList, Tags } from "@/components/ui/tag-list";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { describePlan, joinWords, newFilters } from "@/lib/search-plan";
import { useAction } from "@/lib/use-action";
import type { PlanFilters, SearchPlan, SearchPlanChoices } from "@/types";

const MOST_COUNTRIES = 3;
/** What Apify gives for free each month, in US dollars. */
const FREE_CREDIT = 5;

type Props = {
  cvId: string;
  daily?: boolean;
  /** The plan of a daily search that is being changed. */
  initial?: SearchPlan;
  /** Null while there is nothing to search for yet. */
  onChange: (plan: SearchPlan | null) => void;
};

/** What to search for with a CV: job titles, skills and the user's own filters. */
export function PlanFields({ cvId, daily = false, initial, onChange }: Props) {
  const action = useAction();
  const [choices, setChoices] = useState<SearchPlanChoices | null>(null);
  const [plan, setPlan] = useState<SearchPlan>(initial ?? { titles: [], skills: [], filters: newFilters(daily) });
  const { titles, skills, filters } = plan;

  function show(next: SearchPlan) {
    setPlan(next);
    onChange(next.titles.length > 0 ? next : null);
  }
  const change = (next: Partial<PlanFilters>) => show({ ...plan, filters: { ...filters, ...next } });

  const load = () =>
    action.run(async () => {
      const loaded = await getFromBackend<SearchPlanChoices>(`/cvs/${cvId}/search-plan`);
      setChoices(loaded);
      const saved = initial ?? loaded.plan;
      if (!saved) return onChange(null);
      show(initial || !daily ? saved : { ...saved, filters: { ...saved.filters, postedWithinDays: 1 } });
    });
  // The parent gives this component a new key for another CV.
  useEffect(() => void load(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const suggest = () =>
    action.run(async () => {
      const found = await sendToBackend<Pick<SearchPlan, "titles" | "skills">>("POST", `/cvs/${cvId}/search-plan`);
      show({ ...plan, ...found });
    });

  if (!choices) {
    return action.error ? (
      <>
        <Notice error={action.error} />
        <Button type="button" variant="outline" className="justify-self-start" action={action} onClick={load}>
          Try again
        </Button>
      </>
    ) : (
      <p role="status" className="flex min-h-40 items-center gap-3 text-muted">
        <Icon name="busy" className="text-accent" /> Opening your search…
      </p>
    );
  }

  const nameOf = (code: string) => choices.countries.find((country) => country.code === code)?.name ?? code;
  const { websites, dollars } = describePlan(plan, choices);
  const countryOptions = (codes: SearchPlanChoices["countries"]) =>
    codes.map(({ code, name }) => (
      <option key={code} value={code}>
        {name}
      </option>
    ));
  const uk = filters.countries.includes("GB");
  const extra = [filters.jobType, filters.level, uk && filters.visaSponsorship, filters.without.length > 0].filter(Boolean).length;

  return (
    <>
      {titles.length === 0 ? (
        <Message tone="info">
          <p>AI reads the facts in your CV and suggests job titles and skills to search for. You check them first.</p>
          <Button type="button" className="mt-3" action={action} busy="Reading your CV…" onClick={suggest}>
            Suggest job titles
          </Button>
        </Message>
      ) : (
        choices.outdated &&
        !initial && (
          <Message tone="info">
            <p>You changed the facts in this CV after you saved these titles.</p>
            <Button type="button" variant="outline" className="mt-3" action={action} busy="Reading your CV…" onClick={suggest}>
              Suggest new titles
            </Button>
          </Message>
        )
      )}
      <Notice error={action.error} />
      <TagList
        label="Job titles"
        most={5}
        value={titles}
        placeholder="Type a title and press Enter"
        hint={titles.length > choices.titlesAtOnce ? `Each search uses ${choices.titlesAtOnce} of them, in turns.` : undefined}
        onChange={(value) => show({ ...plan, titles: value })}
      />
      <TagList
        label="Key skills"
        most={15}
        value={skills}
        placeholder="Type a skill and press Enter"
        hint="Jobs that name these skills come first."
        onChange={(value) => show({ ...plan, skills: value })}
      />

      <h3 className="mt-2 text-name font-[690]">My filters</h3>
      <div className="grid gap-1.5">
        <Select
          label="Countries I want to work in"
          value=""
          disabled={filters.countries.length >= MOST_COUNTRIES}
          onChange={(event) => change({ countries: [...filters.countries, event.target.value] })}
        >
          <option value="" disabled>
            {filters.countries.length >= MOST_COUNTRIES ? `${MOST_COUNTRIES} is the most` : "Add a country"}
          </option>
          {countryOptions(choices.countries.filter(({ code }) => !filters.countries.includes(code)))}
        </Select>
        <Tags
          label="Chosen countries"
          tags={filters.countries.map((code) => ({ id: code, name: nameOf(code) }))}
          onRemove={(code) => change({ countries: filters.countries.filter((other) => other !== code) })}
        />
      </div>
      {filters.countries.length > 0 && (
        <Select
          label="In these countries"
          value={filters.remoteOnly ? "remote" : ""}
          onChange={(event) => change({ remoteOnly: event.target.value === "remote" })}
        >
          <option value="">Any job</option>
          <option value="remote">Remote jobs only</option>
        </Select>
      )}
      <Choice type="checkbox" checked={filters.remoteAbroad} onChange={(event) => change({ remoteAbroad: event.target.checked })}>
        Also remote jobs from other countries
      </Choice>
      {filters.remoteAbroad && (
        <Select label="I live in" value={filters.home} onChange={(event) => change({ home: event.target.value })}>
          {countryOptions(choices.countries)}
        </Select>
      )}
      <Select
        label="Posted in"
        value={filters.postedWithinDays}
        onChange={(event) => change({ postedWithinDays: Number(event.target.value) })}
      >
        <option value="1">Past day</option>
        <option value="7">Past week</option>
        <option value="30">Past month</option>
      </Select>

      <details className="group">
        <summary className="link flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
          More filters{extra > 0 && `, ${extra} used`}
          <Icon name="down" size={20} className="transition-[rotate] duration-220 ease-app group-open:rotate-180" />
        </summary>
        <div className="mt-2 grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Select label="Type" value={filters.jobType} onChange={(event) => change({ jobType: event.target.value })}>
              <option value="">Any</option>
              <option value="fulltime">Full-time</option>
              <option value="parttime">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
            </Select>
            <Select label="Level" value={filters.level} onChange={(event) => change({ level: event.target.value })}>
              <option value="">Any</option>
              <option value="entry">Entry</option>
              <option value="mid">Mid</option>
              <option value="senior">Senior</option>
            </Select>
          </div>
          <p className="-mt-2 text-small text-muted">Jobs that do not name their type or level are kept.</p>
          {uk && (
            <Choice
              type="checkbox"
              checked={filters.visaSponsorship}
              onChange={(event) => change({ visaSponsorship: event.target.checked })}
            >
              In the UK, only adverts that mention visa sponsorship
            </Choice>
          )}
          <TagList
            label="Leave out job titles with"
            most={20}
            value={filters.without}
            placeholder="For example: sales"
            onChange={(without) => change({ without })}
          />
        </div>
      </details>

      {websites.length === 0 ? (
        <Message tone="warn">Add a country, or choose remote jobs from other countries.</Message>
      ) : (
        <Message tone={daily && dollars * 30 > FREE_CREDIT ? "warn" : "info"}>
          <strong className="font-[690]">Searches {joinWords(websites)}.</strong>{" "}
          {dollars === 0
            ? "Free on Apify."
            : daily
              ? `At most ${money(dollars)} a day on Apify, about ${money(dollars * 30)} a month.`
              : `At most ${money(dollars)} on Apify.`}{" "}
          {daily && dollars * 30 > FREE_CREDIT && `Apify gives $${FREE_CREDIT} a month for free. `}
          AI checks only the best 20 new jobs.
        </Message>
      )}
    </>
  );
}

/** Rounded up, so that the real cost is never higher. */
const money = (dollars: number) => `$${(Math.ceil(dollars * 100 - 1e-6) / 100).toFixed(2)}`;

import type { PlanFilters, SearchPlan, SearchPlanChoices } from "@/types";
import { sourceNames } from "@/lib/jobs";

export const newFilters = (daily: boolean): PlanFilters => ({
  home: "BD",
  countries: ["BD"],
  remoteOnly: false,
  remoteAbroad: true,
  jobType: "",
  level: "",
  visaSponsorship: false,
  without: [],
  // For a daily search, jobs from the past day are enough and cost the least.
  postedWithinDays: daily ? 1 : 7,
});

/** Where a plan looks, and the most that one search can cost on Apify. */
export function describePlan({ titles, filters }: SearchPlan, choices: SearchPlanChoices) {
  const websites = new Set<keyof typeof sourceNames>();
  let dollars = 0;
  const count = Math.min(Math.max(titles.length, 1), choices.titlesAtOnce);
  for (const code of filters.countries) {
    for (const website of choices.countries.find((country) => country.code === code)?.websites ?? []) {
      websites.add(website);
      // More Indeed jobs are read when many of them will not pass the filters.
      const more = website === "indeed" && (filters.jobType || (filters.visaSponsorship && code === "GB")) ? 4 : 1;
      dollars += count * choices.jobsPerWebsite * more * (choices.prices[website] ?? 0);
    }
  }
  if (filters.remoteAbroad) websites.add("himalayas");
  return { websites: [...websites].map((website) => sourceNames[website]), dollars };
}

/** For example "Bangladesh, United Kingdom and remote". */
export function describePlaces({ countries, remoteAbroad }: PlanFilters): string {
  const names = new Intl.DisplayNames("en", { type: "region" });
  const places = [...countries.map((code) => names.of(code) ?? code), ...(remoteAbroad ? ["remote"] : [])];
  return joinWords(places);
}

export const joinWords = (words: string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

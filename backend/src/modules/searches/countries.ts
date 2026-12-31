import type { CvSearch } from "./dto/search.dto.js";

type Website = "linkedin" | "bdjobs" | "indeed" | "glassdoor" | "bayt";
/** `indeed` is the name of its website for this country. */
type Country = { name: string; indeed?: string; glassdoor?: true; bayt?: true; bdjobs?: true };

/** Glassdoor is searched where it has its own website, and Bayt in the Gulf. */
export const COUNTRIES = {
  BD: { name: "Bangladesh", bdjobs: true },
  GB: { name: "United Kingdom", indeed: "uk", glassdoor: true },
  US: { name: "United States", indeed: "us", glassdoor: true },
  CA: { name: "Canada", indeed: "ca", glassdoor: true },
  AU: { name: "Australia", indeed: "au", glassdoor: true },
  AT: { name: "Austria", indeed: "at", glassdoor: true },
  BH: { name: "Bahrain", indeed: "bh", bayt: true },
  BE: { name: "Belgium", indeed: "be", glassdoor: true },
  BR: { name: "Brazil", indeed: "br", glassdoor: true },
  CZ: { name: "Czechia", indeed: "cz" },
  DK: { name: "Denmark", indeed: "dk" },
  EG: { name: "Egypt", indeed: "eg" },
  FI: { name: "Finland", indeed: "fi" },
  FR: { name: "France", indeed: "fr", glassdoor: true },
  DE: { name: "Germany", indeed: "de", glassdoor: true },
  HK: { name: "Hong Kong", indeed: "hk", glassdoor: true },
  IN: { name: "India", indeed: "in", glassdoor: true },
  ID: { name: "Indonesia", indeed: "id" },
  IE: { name: "Ireland", indeed: "ie", glassdoor: true },
  IT: { name: "Italy", indeed: "it", glassdoor: true },
  JP: { name: "Japan", indeed: "jp" },
  KW: { name: "Kuwait", indeed: "kw", bayt: true },
  MY: { name: "Malaysia", indeed: "my" },
  MX: { name: "Mexico", indeed: "mx", glassdoor: true },
  NP: { name: "Nepal" },
  NL: { name: "Netherlands", indeed: "nl", glassdoor: true },
  NZ: { name: "New Zealand", indeed: "nz", glassdoor: true },
  NG: { name: "Nigeria", indeed: "ng" },
  NO: { name: "Norway", indeed: "no" },
  OM: { name: "Oman", indeed: "om", bayt: true },
  PK: { name: "Pakistan", indeed: "pk" },
  PH: { name: "Philippines", indeed: "ph" },
  PL: { name: "Poland", indeed: "pl" },
  PT: { name: "Portugal", indeed: "pt" },
  QA: { name: "Qatar", indeed: "qa", bayt: true },
  SA: { name: "Saudi Arabia", indeed: "sa", bayt: true },
  SG: { name: "Singapore", indeed: "sg", glassdoor: true },
  ZA: { name: "South Africa", indeed: "za" },
  KR: { name: "South Korea", indeed: "kr" },
  ES: { name: "Spain", indeed: "es", glassdoor: true },
  LK: { name: "Sri Lanka" },
  SE: { name: "Sweden", indeed: "se" },
  CH: { name: "Switzerland", indeed: "ch", glassdoor: true },
  TH: { name: "Thailand", indeed: "th" },
  TR: { name: "Türkiye", indeed: "tr" },
  AE: { name: "United Arab Emirates", indeed: "ae", bayt: true },
  VN: { name: "Vietnam", indeed: "vn" },
} as const satisfies Record<string, Country>;

export type CountryCode = keyof typeof COUNTRIES;
export const COUNTRY_CODES = Object.keys(COUNTRIES) as [CountryCode, ...CountryCode[]];
export const countryOf = (code: CountryCode): Country => COUNTRIES[code];

/** What one job costs on Apify, in US dollars. Himalayas is free. */
export const PRICES: Record<Website, number> = { linkedin: 0.002, bdjobs: 0.003, indeed: 0.0001, glassdoor: 0.0004, bayt: 0.00071 };
export const TITLES_AT_ONCE = 3;
export const JOBS_PER_TASK = 10;

export function websitesIn(code: CountryCode): Website[] {
  const { bdjobs, indeed, glassdoor, bayt } = countryOf(code);
  return ["linkedin", ...(bdjobs ? ["bdjobs" as const] : []), ...(indeed ? ["indeed" as const] : []), ...(glassdoor ? ["glassdoor" as const] : []), ...(bayt ? ["bayt" as const] : [])];
}

/** One title on one website. The country is where the job is or, for Himalayas, where the user lives. */
export type Task = { source: Website | "himalayas"; country: CountryCode; title: string; apifyRunId?: string };

/** Everything that one search looks up. With many titles, `turn` decides which ones are next. */
export function planTasks({ titles, filters }: CvSearch, turn: number): Task[] {
  const count = Math.min(titles.length, TITLES_AT_ONCE);
  const start = titles.length > TITLES_AT_ONCE ? (turn * TITLES_AT_ONCE) % titles.length : 0;
  return Array.from({ length: count }, (_, i) => titles[(start + i) % titles.length]!).flatMap((title) => [
    ...filters.countries.flatMap((country) => websitesIn(country).map((source): Task => ({ source, country, title }))),
    ...(filters.remoteAbroad ? [{ source: "himalayas", country: filters.home, title } satisfies Task] : []),
  ]);
}

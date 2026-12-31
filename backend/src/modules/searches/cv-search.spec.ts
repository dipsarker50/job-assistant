import { describe, expect, it, vi } from "vitest";
import { htmlToText } from "../../common/html-to-text.js";
import type { FoundJob } from "../jobs/job.js";
import { COUNTRY_CODES, planTasks, websitesIn } from "./countries.js";
import { withoutRepeats } from "./cv-search.service.js";
import { createSearchSchema, fromColumns, type SearchPlan, searchPlanSchema, toColumns } from "./dto/search.dto.js";
import { fits } from "./filters.js";
import { pickBest, points, skillPattern } from "./rank.js";
import { tidy } from "./search-plan.service.js";
import { bayt } from "./sources/bayt.js";
import { glassdoor } from "./sources/glassdoor.js";
import { readHimalayasJob, searchHimalayas } from "./sources/himalayas.js";
import { indeed } from "./sources/indeed.js";
import type { SearchQuery } from "./sources/source.js";

const wanted = { titles: ["Full Stack Developer", "Software Engineer"], skills: ["Java", "C#", ".NET", "React", "SQL"] };
const plan = (filters: object = {}, more: object = {}): SearchPlan =>
  searchPlanSchema.parse({ ...wanted, filters: { home: "BD", countries: ["BD"], without: [], ...filters }, ...more });
const job = (title: string, more: Partial<FoundJob> = {}): FoundJob => ({
  ...{ source: "linkedin", externalId: null, title, company: "Acme", location: "Dhaka", description: "", salary: null },
  ...{ skills: [], seniority: null, employmentType: null, postedAt: null, deadline: null, applyUrl: null, jobUrl: null },
  ...more,
});

describe("ranking", () => {
  it.each([
    ["Java", "JavaScript developer", false],
    ["Java", "Java, Spring", true],
    ["C", "C# and C++", false],
    ["C#", "C#/.NET", true],
    [".NET", "ASP.NET Core", true],
    ["React", "React.js or ReactJS", true],
    ["Node.js", "NodeJS", true],
    ["R", "R&D team", false],
    ["R", "Python or R.", true],
    ["Go", "ready to go", false],
    ["SQL", "MySQL", false],
  ])("looks for %s in: %s", (skill, text, expected) => {
    expect(skillPattern(skill).test(text)).toBe(expected);
  });

  it("keeps at most three jobs of one company", () => {
    const jobs = [1, 2, 3, 4, 5].map((n) => job(`Software Engineer ${n}`)).concat(job("Software Engineer", { company: "Other" }));
    expect(pickBest(jobs, wanted, 20).map(({ company }) => company).sort()).toEqual(["Acme", "Acme", "Acme", "Other"]);
  });

  it("puts similar titles first and leaves unrelated jobs out", () => {
    const jobs = ["Accounts Executive", "Sr. Programmer - IT", "Fullstack Engineer", "Call Centre Representative", "Project Manager"].map((title) => job(title));
    expect(pickBest(jobs, wanted, 20).map(({ title }) => title)).toEqual(["Fullstack Engineer"]);
    const programmer = job("Sr. Programmer - IT", { description: "C#, SQL and React" });
    expect(pickBest([programmer, ...jobs], wanted, 1)).toHaveLength(1);
    expect(pickBest([programmer], wanted, 20)).toEqual([programmer]);
    expect(points(job("Data Entry"), { titles: [], skills: [] })).toBe(0);
  });
});

describe("websites", () => {
  it("follow from the countries and the remote choice", () => {
    expect(websitesIn("BD")).toEqual(["linkedin", "bdjobs"]);
    expect(websitesIn("GB")).toEqual(["linkedin", "indeed", "glassdoor"]);
    expect(websitesIn("AE")).toEqual(["linkedin", "indeed", "bayt"]);
    for (const code of COUNTRY_CODES) expect(websitesIn(code)).toContain("linkedin");
    const names = (filters: object) => planTasks(plan(filters, { titles: ["X"] }), 0).map(({ source, country }) => `${source} ${country}`);
    expect(names({ remoteAbroad: true })).toEqual(["linkedin BD", "bdjobs BD", "himalayas BD"]);
    expect(names({ countries: [], remoteAbroad: true })).toEqual(["himalayas BD"]);
    expect(names({ countries: ["GB", "AE"] })).toHaveLength(6);
  });

  it("take turns through many titles", () => {
    const many = plan({ countries: [], remoteAbroad: true }, { titles: ["A", "B", "C", "D", "E"] });
    const titles = (turn: number) => planTasks(many, turn).map(({ title }) => title).join("");
    expect([0, 1, 2].map(titles)).toEqual(["ABC", "DEA", "BCD"]);
  });
});

describe("filters", () => {
  const passes = (found: FoundJob, filters: object, country: "GB" | "BD" | null = "BD") => fits(found, plan(filters).filters, country);

  it("check type and level, and keep adverts that do not say", () => {
    expect(passes(job("X", { employmentType: "Full-time, Contract" }), { jobType: "contract" })).toBe(true);
    expect(passes(job("X", { employmentType: "Full Time" }), { jobType: "parttime" })).toBe(false);
    expect(passes(job("Software Intern"), { jobType: "fulltime" })).toBe(false);
    expect(passes(job("X"), { jobType: "parttime", level: "entry" })).toBe(true);
    expect(passes(job("Senior Developer", { seniority: "Entry level" }), { level: "entry" })).toBe(false);
    expect(passes(job("Developer", { seniority: "Mid-Senior level" }), { level: "senior" })).toBe(true);
    expect(passes(job("Sales Executive"), { level: "entry" })).toBe(true);
  });

  it("check sponsorship only in the UK, strictly", () => {
    const filters = { visaSponsorship: true };
    expect(passes(job("X"), filters, "GB")).toBe(false);
    expect(passes(job("X", { description: "Visa sponsorship is available." }), filters, "GB")).toBe(true);
    expect(passes(job("X"), filters, "BD")).toBe(true);
    expect(passes(job("X"), filters, null)).toBe(true);
  });

  it("leave out words in the title", () => {
    expect(passes(job("Sales Engineer"), { without: ["sales"] })).toBe(false);
    expect(passes(job("Salesforce Developer"), { without: ["sales"] })).toBe(true);
  });
});

describe("the plan", () => {
  it("needs a title and somewhere to look", () => {
    const message = (value: object) => searchPlanSchema.safeParse(value).error?.issues[0]?.message;
    const filters = { home: "BD", countries: ["BD"], without: [] };
    expect(message({ titles: [" "], skills: [], filters })).toBe("Add at least one job title");
    expect(message({ titles: ["A"], skills: [], filters: { ...filters, countries: [] } })).toMatch(/Choose a country/);
    expect(message({ titles: ["A"], skills: [], filters: { ...filters, countries: ["BD", "GB", "US", "CA"] } })).toMatch(/up to 3/);
    expect(message({ titles: ["A"], skills: [], filters: { ...filters, home: "XX" } })).toBe("Choose a country");
    expect(plan({}, { titles: ["Web Developer", "web developer", ""] }).titles).toEqual(["Web Developer"]);
  });

  it("stays the same in the database", () => {
    const cvId = "4b4a3c1e-8f1e-4d53-9a53-3c4c3f9f7a10";
    for (const input of [{ ...plan(), source: "cv", cvId }, { source: "indeed", keyword: "Nurse", location: "Leeds", cvId }]) {
      const search = createSearchSchema.parse(input);
      expect(fromColumns({ ...toColumns(search), cvId })).toEqual(search);
    }
  });

  it("keeps only suggested skills that are in the facts", () => {
    const profile = { skills: ["C#", 'Say "hi"'], experience: [], education: [], projects: ["Shop: React"], other: [] };
    const suggestion = { titles: ["A", "a", "B"], skills: ["react", "Kubernetes", "C#", 'Say "hi"', "c#"] };
    expect(tidy(suggestion, profile)).toEqual({ titles: ["A", "B"], skills: ["react", "C#", 'Say "hi"'] });
  });
});

describe("new websites", () => {
  const query: SearchQuery = {
    ...{ keyword: "Web Developer", location: "", remote: false, maxJobs: 10, country: "AE" },
    ...({ postedWithinDays: 7, jobType: "", jobLevel: "" } as const),
  };

  it("get the settings they expect", () => {
    expect(bayt.buildInput({ ...query, jobType: "fulltime" })).toEqual({
      ...{ query: "Web Developer", country: "AE", employmentType: "full-time", datePosted: "past-week", maxResults: 10, descriptionFormat: "text" },
    });
    expect(bayt.buildInput({ ...query, jobType: "fulltime", remote: true })).toMatchObject({ employmentType: "remote" });
    expect(glassdoor.buildInput({ ...query, country: "GB", remote: true })).toEqual({
      ...{ keywords: "Web Developer", location: "United Kingdom", daysOld: 7, remoteWorkType: true, limit: 10 },
    });
    expect(indeed.buildInput(query)).toEqual({ country: "ae", query: "Web Developer", postedWithinDays: "7", count: 10 });
  });

  it("read a Glassdoor job", () => {
    const found = glassdoor.readJob({
      ...{ id: 1010062906489, title: "Engineer", url: "https://www.glassdoor.com/job-listing/j?jl=1010062906489", ageInDays: 2 },
      ...{ employer: { name: "Geico" }, location: { name: "New York, NY" }, description: "<div><p>Java &amp; SQL</p><ul><li>Remote</li></ul></div>" },
      pay: { currency: "USD", period: "ANNUAL", min: 100000, max: 215000 },
    })!;
    expect(found).toMatchObject({ externalId: "1010062906489", company: "Geico", salary: "USD 100,000 - 215,000, annual", description: "Java & SQL\n\n- Remote" });
    expect(Math.round((Date.now() - found.postedAt!.getTime()) / 86_400_000)).toBe(2);
  });

  it("read a Bayt job", () => {
    expect(
      bayt.readJob({
        ...{ jobId: "79", title: "Full Stack Developer", company: "Asura", location: "Dubai, UAE", salaryText: "AED 5,509 - AED 7,345" },
        ...{ employmentType: "Full time", careerLevel: "Mid career", postedDate: "2026-11-10T15:30:46.000Z", url: "https://www.bayt.com/en/uae/jobs/x-1/" },
      }),
    ).toMatchObject({ company: "Asura", seniority: "Mid career", applyUrl: "https://www.bayt.com/en/uae/jobs/x-1/" });
  });

  it("read an Indeed job outside the UK without a UK visa note", () => {
    const item = { id: "a1", title: "Engineer", jobDescription: "You need the right to work here." };
    expect(indeed.readJob(item, { country: "AE" })).toMatchObject({ visa: null, jobUrl: "https://ae.indeed.com/viewjob?jk=a1" });
    expect(indeed.readJob(item, { country: "US" })!.jobUrl).toBe("https://www.indeed.com/viewjob?jk=a1");
  });

  const remote = {
    ...{ title: "Engineer", companyName: "Hivex", locationRestrictions: [], guid: "https://himalayas.app/companies/hivex/jobs/engineer" },
    ...{ applicationLink: "https://himalayas.app/companies/hivex/jobs/engineer?utm_source=api", minSalary: 80, maxSalary: 130, currency: "USD", salaryPeriod: "hourly" },
    ...{ pubDate: Date.now() / 1000 - 3600, expiryDate: Date.now() / 1000 + 86_400, description: "<p>Hi</p>" },
  };

  it("read a Himalayas job and keep its apply link", () => {
    expect(readHimalayasJob(remote)).toMatchObject({
      ...{ location: "Remote, worldwide", salary: "USD 80 - 130 (hourly)", description: "Hi", applyUrl: remote.applicationLink, jobUrl: remote.guid },
    });
    expect(readHimalayasJob({ ...remote, locationRestrictions: ["A", "B", "C", "D"] })!.location).toBe("Remote, 4 countries");
  });

  it("leave out old and expired Himalayas jobs", async () => {
    const jobs = [remote, { ...remote, pubDate: Date.now() / 1000 - 9 * 86_400 }, { ...remote, expiryDate: 1 }, { ...remote, title: "Engineer (AI Task Creation)" }, null, {}];
    const request = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => Response.json({ jobs: String(url).includes("page=1") ? jobs : [] }));
    expect(await searchHimalayas({ title: "C# & Go", home: "BD", postedWithinDays: 7 })).toHaveLength(1);
    expect(String(request.mock.calls[0]![0])).toBe("https://himalayas.app/jobs/api/search?q=C%23+%26+Go&country=BD&ai_training=hide&sort=recent&page=1");
    expect(request).toHaveBeenCalledTimes(2);
    request.mockImplementation(async () => new Response("", { status: 400 }));
    await expect(searchHimalayas({ title: "X", home: "BD", postedWithinDays: 7 })).rejects.toThrow(/Himalayas could not/);
    request.mockRestore();
  });

  it("cope with missing and strange values", () => {
    const odd = { title: "x", company: 5, employer: 3, location: null, pay: "a", description: 4, url: "javascript:alert(1)", ageInDays: -1, guid: "data:x", pubDate: 9e99, minSalary: "a" };
    for (const read of [glassdoor.readJob, bayt.readJob, readHimalayasJob]) {
      expect(read({})).toBeNull();
      expect(read(odd)).toMatchObject({ title: "x", postedAt: null, applyUrl: null, jobUrl: null });
    }
  });
});

it("keeps one of the same job from two websites, with the longer text", () => {
  const found = [job("Web Developer"), job("Web  developer", { company: "ACME", location: "BD", description: "Long" }), job("C# Developer"), job("C Developer")];
  expect(withoutRepeats(found.map((entry) => ({ job: entry, country: null }))).map((entry) => entry.job.description)).toEqual(["Long", "", ""]);
});

it("turns adverts from HTML into text", () => {
  expect(htmlToText("<style>a{}</style><h3>About</h3><p>A&nbsp;&#8211; &lt;b&gt;<br/>C</p><ul><li>D</li><li>E</li></ul>")).toBe("About\nA – <b>\nC\n\n- D\n- E");
});

import { describe, expect, it } from "vitest";
import { fingerprint, readLink } from "../../jobs/job.js";
import { bdjobs } from "./bdjobs.js";
import { indeed } from "./indeed.js";
import { linkedin } from "./linkedin.js";
import type { SearchQuery } from "./source.js";
import { readVisa } from "./visa.js";

const query: SearchQuery = {
  keyword: "Web Developer",
  location: "Dhaka, Bangladesh",
  remote: false,
  postedWithinDays: 7,
  jobType: "fulltime",
  jobLevel: "Top",
  maxJobs: 25,
};

describe("linkedin", () => {
  it("uses the field names the actor expects", () => {
    expect(linkedin.buildInput(query)).toEqual({
      keywords: "Web Developer",
      location: "Dhaka, Bangladesh",
      datePosted: "pastWeek",
      limitPerSource: 25,
      scrapeCompany: false,
    });
    expect(linkedin.buildInput({ ...query, remote: true })).toMatchObject({ keywords: "Web Developer remote" });
  });

  it("reads a job and removes tracking from its link", () => {
    const job = linkedin.readJob({
      id: "3692563200",
      link: "https://www.linkedin.com/jobs/view/analyst-3692563200?refId=abc&trackingId=x",
      applyUrl: "https://jobs.example.com/apply?gh_jid=42",
      title: " Data Analyst ",
      companyName: "Example",
      location: "Dhaka",
      salaryInfo: ["$17.00", "$19.00"],
      postedAt: "2026-08-16",
      descriptionText: "Summary",
    });
    expect(job).toMatchObject({
      externalId: "3692563200",
      title: "Data Analyst",
      salary: "$17.00 - $19.00",
      jobUrl: "https://www.linkedin.com/jobs/view/analyst-3692563200",
      applyUrl: "https://jobs.example.com/apply?gh_jid=42",
    });
  });
});

describe("bdjobs", () => {
  it("uses the field names the actor expects", () => {
    expect(bdjobs.buildInput(query)).toMatchObject({
      keywords: "Web Developer",
      maxItems: 25,
      jobType: "fulltime",
      jobLevel: "Top",
      postedWithin: "7",
      fetchExtraJobInfo: true,
    });
  });

  it("reads a job", () => {
    const job = bdjobs.readJob({
      id: "1546294",
      title: "Accountant",
      url: "https://bdjobs.com/h/details/1546294",
      company: { name: "Example Limited" },
      location: { formatted: "Khulna, Bangladesh", city: "Khulna" },
      postedDate: "2026-10-17",
      deadline: "2026-11-16",
      jobType: ["Full-time", "Contract"],
      salaryText: "Tk. 15000 - 20000 (Monthly)",
      skills: ["Accounting", null, "Audit"],
      experienceRange: "At least 1 years",
      description: "Text",
    });
    expect(job).toMatchObject({
      company: "Example Limited",
      location: "Khulna, Bangladesh",
      employmentType: "Full-time, Contract",
      skills: ["Accounting", "Audit"],
      seniority: "At least 1 years",
      deadline: new Date("2026-11-16"),
    });
  });
});

describe("indeed", () => {
  const uk = { ...query, location: "Leeds", distanceMiles: 25 } as const;

  it("uses the field names the actor expects", () => {
    expect(indeed.buildInput({ ...uk, jobType: "" })).toEqual({
      ...{ country: "uk", query: "Web Developer", location: "Leeds", radiusKm: 40, postedWithinDays: "7", count: 25 },
    });
    const all = { ...query, location: "", postedWithinDays: 30, remote: true, visaSponsorship: true } as const;
    expect(indeed.buildInput(all)).toEqual({
      ...{ country: "uk", query: 'Web Developer remote (sponsorship or "skilled worker")', count: 100 },
    });
  });

  const item = {
    id: "4a925aff5a7e3ea6",
    title: "Web Developer",
    companyDetails: { name: "Example Ltd" },
    formattedLocation: "Leeds LS1",
    jobTypes: ["Full-time", "Permanent"],
    benefits: [{ key: "A", label: "Free parking" }],
    attributes: [{ key: "A", label: "Free parking" }, { key: "B", label: "React" }, { key: "C", label: "Full-time" }],
    salary: { min: 40000, max: 50000, type: "YEAR", currencyCode: "GBP" },
    pubDate: 1775192400000,
    expirationDate: null,
    expired: false,
    originalApplyUrl: null,
    jobDescription: "We can offer Skilled Worker visa sponsorship.",
  };

  it("reads a job", () => {
    expect(indeed.readJob(item)).toMatchObject({
      company: "Example Ltd",
      location: "Leeds LS1",
      skills: ["React"],
      salary: "GBP 40,000 - 50,000 per year",
      employmentType: "Full-time, Permanent",
      postedAt: new Date(1775192400000),
      deadline: null,
      applyUrl: "https://uk.indeed.com/viewjob?jk=4a925aff5a7e3ea6",
      visa: "offered",
    });
    expect(indeed.readJob({ ...item, expired: true })).toBeNull();
  });

  it("accepts only the chosen type and adverts that mention sponsorship", () => {
    const job = indeed.readJob(item)!;
    expect(indeed.accepts!(job, { ...uk, jobType: "fulltime", visaSponsorship: true })).toBe(true);
    expect(indeed.accepts!(job, { ...uk, jobType: "parttime" })).toBe(false);
    expect(indeed.accepts!({ ...job, employmentType: null }, uk)).toBe(false);
    expect(indeed.accepts!({ ...job, visa: "required" }, { ...uk, visaSponsorship: true })).toBe(false);
  });

  it.each([
    ["Visa sponsorship is available for this role.", "offered"],
    ["We are a licensed sponsor and can sponsor a Skilled Worker visa.", "offered"],
    ["Certificate of Sponsorship provided.", "offered"],
    ["Unfortunately we are unable to offer visa sponsorship.", "refused"],
    ["Sponsorship is not available. You need the right to work in the UK.", "refused"],
    ["We don’t sponsor visas.", "refused"],
    ["You must have the right to work in the UK.", "required"],
    ["Do you require visa sponsorship?", null],
    ["You will manage the sponsorship of events.", null],
    ["We build websites.", null],
  ])("reads the visa rule in: %s", (text, visa) => {
    expect(readVisa(text)).toBe(visa);
  });
});

it("copes with missing and strange values", () => {
  for (const source of [linkedin, bdjobs, indeed]) {
    expect(source.readJob({})).toBeNull();
    expect(source.readJob({ error: "no jobs" })).toBeNull();
    const odd = { title: "x\0y", company: 5, location: null, skills: "a", postedAt: "soon", postedDate: {}, link: "javascript:alert(1)", url: 7 };
    expect(source.readJob(odd)).toMatchObject({ title: "xy", postedAt: null, jobUrl: null, applyUrl: null });
  }
});

it("allows only web and email links", () => {
  expect(readLink("mailto:jobs@example.com")).toBe("mailto:jobs@example.com");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "mailto:a@b.c?bcc=d@e.f", "x"]) {
    expect(readLink(bad)).toBeNull();
  }
});

it("recognises the same job written differently", () => {
  const job = { title: "Web  Developer", company: "ACME", location: "Dhaka" };
  expect(fingerprint(job)).toBe(fingerprint({ title: "web developer ", company: "Acme", location: "dhaka" }));
  expect(fingerprint(job)).not.toBe(fingerprint({ ...job, location: "Khulna" }));
});

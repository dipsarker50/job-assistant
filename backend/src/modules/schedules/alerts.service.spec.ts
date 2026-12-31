import { expect, it } from "vitest";
import { writeAlert } from "./alerts.service.js";

const job = (score: number | null, title = "Developer") => ({
  id: "1",
  title,
  company: "Acme",
  location: "Dhaka",
  score,
  deadline: score ? new Date("2027-01-10") : null,
  applyUrl: null,
  jobUrl: score ? "https://jobs.example/1" : null,
});
const result = { keyword: "developer", status: "done", error: null, threshold: 50 };

it("lists the ten best good matches and keeps strangers' text on one line", () => {
  const jobs = [job(82, "Dev\r\nBcc: all@example.com"), ...Array.from({ length: 11 }, () => job(50)), job(49), job(null), job(null)];
  const { subject, text } = writeAlert({ ...result, jobs }, "http://site");
  expect(subject).toBe("12 new jobs for you");
  expect(text).toContain(
    "82 - Dev Bcc: all@example.com, Acme\nDhaka. Apply before 10 January 2027\nJob page: https://jobs.example/1\nIn Job Assistant: http://site/jobs/1\n\n50 - ",
  );
  expect(text.match(/In Job Assistant/g)).toHaveLength(10);
  expect(text).toContain("And 2 more: http://site/jobs?view=qualified");
  expect(text).toContain("1 other new job scored below 50.");
  expect(text).toContain("AI could not score 2 new jobs.");
});

it("says when AI could not score the only new jobs", () => {
  const { subject, text } = writeAlert({ ...result, jobs: [job(20), job(null)] }, "http://site");
  expect(subject).toBe("AI could not score 1 new job");
  expect(text).toMatch(/no good match yet[^]*1 other new job scored below 50/);
});

it("explains a failed search", () => {
  const { text } = writeAlert({ ...result, status: "failed", error: "Apify did not accept your key", jobs: [] }, "http://site");
  expect(text).toContain('"developer" stopped: Apify did not accept your key');
});

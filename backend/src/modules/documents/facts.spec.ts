import { describe, expect, it } from "vitest";
import { findUnsupported, jobTerms } from "./facts.js";

const known = "Python, C#, REST API, React. Raised use by 20% at Research Lab. B.Sc. student";
const terms = jobTerms(
  "Our team needs a developer. You know Kubernetes and Python, and work with our Team in Dhaka. Docker helps.",
  ["GraphQL"],
);
const check = (text: string) => findUnsupported(text, known, terms);

describe("unsupported claims", () => {
  it("accepts rewording of known facts", () => {
    expect(check("Built React pages and REST APIs in Python and C#, raising use by 20%.")).toEqual([]);
  });

  it.each([
    ["Kubernetes projects in Python", "Kubernetes"],
    ["Built kubernetes tools", "kubernetes"],
    ["Ph.D.-track researcher", "Ph.D"],
    ["Raised use by 45%", "45"],
    ["Worked at Google on tools", "Google"],
    ["A senior developer", "senior"],
    ["Used graphql daily", "graphql"],
  ])("flags %s", (text, word) => expect(check(text)).toEqual([word]));

  it("ignores ordinary words that a job post happens to capitalise", () => {
    expect(terms.has("team")).toBe(false);
  });
});

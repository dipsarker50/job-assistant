import { describe, expect, it } from "vitest";
import type { Contact, Profile } from "../dto/cv.dto.js";
import { saveDetailsSchema } from "../dto/cv.dto.js";
import { findBlocks } from "../latex/blocks.js";
import { findWording } from "../latex/wording.js";
import { buildCv, withoutPhoto } from "./build.js";
import { cleanText, printableOnly, readContact } from "./read-text.js";
import { DESIGNS } from "./styles.js";

const contact: Contact = {
  name: "Nadia Rahman",
  headline: "Web developer",
  email: "nadia@example.com",
  phone: "+880 1700 000000",
  place: "Dhaka",
  links: ["https://github.com/nadia_x"],
  summary: "I build tools for small shops.",
};
const profile: Profile = {
  skills: ["C#", "React", "PostgreSQL", "Docker"],
  experience: [{ title: "Developer", organization: "Papaya & Co", period: "2022 – 2024", facts: ["Cut costs by 35%"] }],
  education: ["B.Sc. in Computer Science"],
  projects: ["AgriMarket: a shop for farmers"],
  other: [],
};
const nothing: Profile = { skills: [], experience: [], education: [], projects: [], other: [] };

describe.each(DESIGNS)("the %s design", (design) => {
  it("offers facts for rewording, but never education", () => {
    const source = buildCv(design, contact, profile, null);
    const blocks = findBlocks(source);
    expect(blocks.map((block) => block.label)).toEqual(["Summary", "Experience: Developer", "Projects", "Skills"]);
    expect(blocks.flatMap((block) => findWording(source, block)).map((item) => item.text)).toContain("Cut costs by 35%");
  });

  it("prints commands as text and leaves out empty parts", () => {
    const name = "\\input{x} % $a$ #1 & ~^_";
    const source = buildCv(design, { ...contact, name, summary: "", links: ["https://x.example/a}\\input{b"] }, nothing, null);
    const body = source.slice(source.indexOf("\\begin{document}"));
    expect(body).not.toMatch(/\\input|\\section|(?<!\\)[%$]/);
  });

  it("can lose its photo without moving anything else", () => {
    const source = buildCv(design, contact, profile, "photo.jpg");
    const without = withoutPhoto(source);
    expect(without).toHaveLength(source.length);
    expect(source).toContain("\\def\\cvphoto{photo.jpg}");
    expect(without).not.toContain("\\def\\cvphoto");
    expect(findBlocks(without)).toEqual(findBlocks(source));
  });
});

describe("reading an uploaded CV", () => {
  const text = `Nadia Rahman
Web Developer
Dhaka | +880 1700-000000 | nadia.r+cv@example.co.uk | linkedin.com/in/nadia-x | https://nadia.example/me).
Experience
Papaya Studio 01.2020 - 05.2021, 2018 – 2022, 2019-2020
Grew sales from 100 000 to 2 500 000 taka. CGPA 3.80/4.00. ISO 27001-2022.`;

  it("keeps ways to reach the person away from AI, and leaves dates and numbers alone", () => {
    const { contact: found, rest } = readContact(text);
    expect(found).toMatchObject({
      name: "Nadia Rahman",
      phone: "+880 1700-000000",
      email: "nadia.r+cv@example.co.uk",
      links: ["https://linkedin.com/in/nadia-x", "https://nadia.example/me"],
    });
    expect(rest).not.toMatch(/@|1700|linkedin|nadia\.example/);
    expect(rest).toContain("01.2020 - 05.2021, 2018 – 2022, 2019-2020");
    expect(rest).toContain("100 000 to 2 500 000 taka. CGPA 3.80/4.00. ISO 27001-2022.");
  });

  it.each(["01712-345678", "017 1234 5678", "(555) 123-4567", "555-123-4567", "+44 (0)20 7946 0958", "00447911123456"])(
    "finds the phone number %s",
    (phone) => {
      const { contact: found, rest } = readContact(`Phone: ${phone}\nMore`);
      expect(found.phone).toBe(phone);
      expect(rest).not.toMatch(/\d/);
    },
  );

  it.each([
    ["CURRICULUM VITAE\n\nZoë O'Neil-Khan\nx", "Zoë O'Neil-Khan"],
    ["Ludwig van der Berg\nx", "Ludwig van der Berg"],
    ["Professional Summary\nI build things.\nMore text here now", ""],
  ])("suggests a name only when a line looks like one", (start, name) => {
    expect(readContact(start).contact.name).toBe(name);
  });

  it("cleans signs that the fonts do not have", () => {
    const filler = "Plain words about real work. ".repeat(6);
    expect(cleanText(`${filler}\r\n▪ Eﬃcient ofﬁce\t🎉 work\u200b\n\n\n\nEnd`)).toBe(
      `${filler.trim()}\n• Efficient office  work\n\nEnd`,
    );
    expect(printableOnly({ a: ["ok 🎉"], b: { c: "মা x" } })).toEqual({ a: ["ok"], b: { c: "x" } });
  });

  it("refuses scans and scripts our designs cannot show", () => {
    expect(() => cleanText("\n \n 12")).toThrow(/scan/);
    expect(() => cleanText("আমি একজন ওয়েব ডেভেলপার এবং ঢাকায় থাকি ".repeat(8))).toThrow(/Latin letters/);
  });
});

describe("saving details", () => {
  it("adds https to links, and refuses other scripts and bad links", () => {
    const parse = (change: Partial<Contact>) => saveDetailsSchema.safeParse({ profile, contact: { ...contact, ...change } });
    expect(parse({ links: ["github.com/x", ""] }).data?.contact.links).toEqual(["https://github.com/x"]);
    expect(parse({ name: "নাদিয়া" }).success).toBe(false);
    expect(parse({ links: ["javascript:alert(1)"] }).success).toBe(false);
  });
});

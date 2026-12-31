import { describe, expect, it } from "vitest";
import { cleanText, withoutContact } from "./read-text.js";

const text = `Nadia Rahman
Web Developer
Dhaka | +880 1700-000000 | nadia.r+cv@example.co.uk | linkedin.com/in/nadia-x | https://nadia.example/me).
Experience
Papaya Studio 01.2020 - 05.2021, 2018 – 2022, 2019-2020
Grew sales from 100 000 to 2 500 000 taka. CGPA 3.80/4.00. ISO 27001-2022.`;

describe("reading an uploaded CV", () => {
  it("keeps ways to reach the person away from AI, and leaves dates and numbers alone", () => {
    const rest = withoutContact(text);
    expect(rest).not.toMatch(/@|1700|linkedin|nadia\.example/);
    expect(rest).toContain("01.2020 - 05.2021, 2018 – 2022, 2019-2020");
    expect(rest).toContain("100 000 to 2 500 000 taka. CGPA 3.80/4.00. ISO 27001-2022.");
  });

  it.each(["01712-345678", "017 1234 5678", "(555) 123-4567", "555-123-4567", "+44 (0)20 7946 0958", "00447911123456"])(
    "finds the phone number %s",
    (phone) => {
      expect(withoutContact(`Phone: ${phone}\nMore`)).not.toMatch(/\d/);
    },
  );

  it("tidies the text", () => {
    const filler = "Plain words about real work. ".repeat(6);
    expect(cleanText(`${filler}\r\nEﬃcient ofﬁce\t\0work\uf0b7\n\n\n\nEnd`)).toBe(
      `${filler.trim()}\nEfficient office work\n\nEnd`,
    );
  });

  it("reads Bangla, and finds phone numbers written with its digits", () => {
    const bangla = "আমি একজন ওয়েব ডেভেলপার এবং ঢাকায় থাকি ".repeat(4).trim();
    expect(withoutContact(cleanText(`${bangla}\nফোন ০১৭১২-৩৪৫৬৭৮`))).toBe(`${bangla.normalize("NFKC")}\nফোন  `);
  });

  it("explains a scan", () => {
    expect(() => cleanText("\n \n 12")).toThrow(/scan/);
  });
});

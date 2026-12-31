import { UnprocessableEntityException } from "@nestjs/common";
import type { Contact } from "../dto/cv.dto.js";
import { isPrintable } from "../latex/wording.js";

const MIN_LETTERS = 80;
const MAX_OTHER_LETTERS = 0.3;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const LINK =
  /\bhttps?:\/\/[^\s<>|,;]+|\bwww\.[^\s<>|,;]+|\b(?:[a-z]{2,3}\.)?(?:linkedin|github|gitlab|behance|dribbble|medium)\.(?:com|net)\/[^\s<>|,;]+/gi;
// Starts like a phone number, so years and dates such as 2018 - 2022 are left alone.
const PHONE =
  /(?<![\w/.-])(?:(?:\+|00)\d[\d ().-]{6,20}\d|\(\d{2,5}\)[ -]?\d[\d -]{4,12}\d|0\d[\d ().-]{6,14}\d|\d{3}[-. ]\d{3}[-. ]\d{4})(?![\w/])/g;
const MONTHS = /^(?:0\d|1[0-2])[.-](?:19|20)\d\d/;

/** Prepares text from a PDF, Word file or text box. Refuses text that our designs cannot show. */
export function cleanText(raw: string): string {
  const text = raw
    // Turns joined letters such as "ﬁ" into normal ones.
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(/[▪▫■□●○◦‣⁃∙·➢➤❖✓✔]/g, "•")
    .replace(/[‐‒―−]/g, "–");
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length < MIN_LETTERS) {
    throw new UnprocessableEntityException(
      "This file has almost no readable text. It may be a scan or a picture. Paste the text of your CV instead.",
    );
  }
  if (letters.filter((letter) => !isPrintable(letter)).length / letters.length > MAX_OTHER_LETTERS) {
    throw new UnprocessableEntityException("Our designs work only for CVs in Latin letters, such as English, for now.");
  }
  return onlyPrintable(text.replace(/\t/g, " "))
    .replace(/ +$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Finds how to reach the person. "rest" is the text without these details, which is all that AI gets. */
export function readContact(text: string): { contact: Contact; rest: string } {
  const links: string[] = [];
  const emails: string[] = [];
  const phones: string[] = [];
  const take = (list: string[]) => (found: string) => {
    list.push(found.trim());
    return " ";
  };
  const rest = text
    .replace(EMAIL, take(emails))
    .replace(LINK, (found) => take(links)(found.replace(/[).\]]+$/, "")))
    .replace(PHONE, (found) => {
      const digits = found.replace(/\D/g, "").length;
      return digits < 8 || digits > 15 || MONTHS.test(found) ? found : take(phones)(found);
    });
  const urls = links.map((link) => (/^https?:/i.test(link) ? link : `https://${link}`));
  return {
    rest,
    contact: {
      name: findName(rest),
      headline: "",
      email: emails[0] ?? "",
      phone: phones[0] ?? "",
      place: "",
      links: [...new Set(urls)].filter((url) => url.length <= 300 && URL.canParse(url)).slice(0, 3),
      summary: "",
    },
  };
}

/** Removes characters that the PDF fonts cannot show, in every text of an answer. */
export function printableOnly<T>(value: T): T {
  if (typeof value === "string") return onlyPrintable(value).trim() as T;
  if (Array.isArray(value)) return value.map(printableOnly) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, printableOnly(item)])) as T;
  }
  return value;
}

const onlyPrintable = (text: string) => [...text].filter((sign) => isPrintable(sign)).join("");

/** Only a suggestion: the first line that looks like a name. The user checks it. */
function findName(text: string): string {
  const lines = text.split("\n").map((line) => line.replace(/\s+/g, " ").trim());
  const name = lines
    .filter(Boolean)
    .slice(0, 5)
    .find(
      (line) =>
        /^\p{Lu}[\p{L}.'’-]*(?: (?:\p{Lu}[\p{L}.'’-]*|\p{Ll}{2,3})){1,4}$/u.test(line) &&
        !/\b(?:curriculum|vitae|resume|résumé|cv|profile|summary|objective|contact|personal)\b/i.test(line),
    );
  return name ? name.slice(0, 100) : "";
}

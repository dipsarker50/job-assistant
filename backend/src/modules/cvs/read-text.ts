import { UnprocessableEntityException } from "@nestjs/common";

const MIN_LETTERS = 80;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const LINK =
  /\bhttps?:\/\/[^\s<>|,;]+|\bwww\.[^\s<>|,;]+|\b(?:[a-z]{2,3}\.)?(?:linkedin|github|gitlab|behance|dribbble|medium)\.(?:com|net)\/[^\s<>|,;]+/gi;
// Starts like a phone number, so years and dates such as 2018 - 2022 are left alone.
const PHONE =
  /(?<![\w/.-])(?:(?:\+|00)\d[\d ().-]{6,20}\d|\(\d{2,5}\)[ -]?\d[\d -]{4,12}\d|0\d[\d ().-]{6,14}\d|\d{3}[-. ]\d{3}[-. ]\d{4})(?![\w/])/g;
const MONTHS = /^(?:0\d|1[0-2])[.-](?:19|20)\d\d/;

/** Prepares text from a PDF, Word file or text box. */
export function cleanText(raw: string): string {
  const text = raw
    // Turns joined letters such as "ﬁ" into normal ones.
    .normalize("NFKC")
    // Bangla digits, so that phone numbers written with them are found too.
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    // Control characters and signs that exist only in one font.
    .replace(/[^\P{Cc}\n]|\p{Co}/gu, "")
    .replace(/[‐‒―−]/g, "–")
    .replace(/ +$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if ((text.match(/\p{L}/gu) ?? []).length < MIN_LETTERS) {
    throw new UnprocessableEntityException(
      "This file has almost no readable text. It may be a scan or a picture. Paste the text of your CV instead.",
    );
  }
  return text;
}

/** Removes email addresses, phone numbers and links. AI gets only what is left. */
export function withoutContact(text: string): string {
  return text
    .replace(EMAIL, " ")
    .replace(LINK, " ")
    .replace(PHONE, (found) => {
      const digits = found.replace(/\D/g, "").length;
      return digits < 8 || digits > 15 || MONTHS.test(found) ? found : " ";
    });
}

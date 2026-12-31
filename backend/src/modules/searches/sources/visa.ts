/** What a UK advert says about working there from abroad. Null when it says nothing. */
export type Visa = "offered" | "refused" | "required";

const SPONSOR = /\b(visas?|work permits?|skilled worker|certificates? of|tier 2)\b.{0,80}\bsponsor|\bsponsor.{0,80}\b(visas?|work permits?|skilled worker|licen[cs]e)\b/i;
const SPONSORSHIP = /\bsponsorship\b/i;
const NEGATIVE = /\b(no|not|cannot|unable|unfortunately|without|neither|nor|unavailable|ineligible)\b|n['’]t\b/i;
const RIGHT_TO_WORK = /\b(right|eligib\w+|authori[sz]\w+|permission|entitle\w+) to (live and )?work\b/i;

/** Reads the words only, so it can be wrong. People must still read the advert. */
export function readVisa(text: string): Visa | null {
  const sentences = text.split(/(?<=[.;!?])\s+|\n+/).filter((sentence) => !sentence.trimEnd().endsWith("?"));
  // One clear "no" counts more than a general sentence elsewhere.
  if (sentences.some((sentence) => (SPONSOR.test(sentence) || SPONSORSHIP.test(sentence)) && NEGATIVE.test(sentence))) {
    return "refused";
  }
  if (sentences.some((sentence) => SPONSOR.test(sentence))) return "offered";
  return sentences.some((sentence) => RIGHT_TO_WORK.test(sentence)) ? "required" : null;
}

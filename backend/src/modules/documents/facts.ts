/** Finds claims in AI text that the user's own facts do not contain. */

const CLAIM = /^(?:senior|expert|certified|licensed|ph\.?d|masters?|years?|fluent|extensive)$/i;
const WORD = /[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu;

type Word = { text: string; key: string; startsSentence: boolean };

function readWords(text: string): Word[] {
  return [...text.matchAll(WORD)].map((match) => {
    const word = match[0].replace(/\.+$/, "");
    const before = text.slice(0, match.index).trimEnd();
    return { text: word, key: word.toLowerCase(), startsSentence: before === "" || /[.!?:;•\n]$/.test(before) };
  });
}

const isCapital = (word: string) => /^\p{Lu}/u.test(word);
/** A number, or a name such as AWS, C++, Node.js or JavaScript. */
const isSpecific = (word: string) => /[\p{N}+#]|\.\p{L}|.\p{Lu}/u.test(word);

/** Names in a job post, such as tools. These are the words AI is most tempted to add. */
export function jobTerms(description: string, skills: string[]): Set<string> {
  const words = readWords(description);
  const ordinary = new Set(words.filter((word) => word.text === word.key && !isSpecific(word.text)).map((word) => word.key));
  const named = words.filter(
    (word) => isSpecific(word.text) || (isCapital(word.text) && !word.startsSentence && !ordinary.has(word.key)),
  );
  return new Set([...named, ...readWords(skills.join("\n"))].map((word) => word.key).filter((key) => key.length > 1));
}

/** Words the user should check, because `known` never mentions them. */
export function findUnsupported(text: string, known: string, terms: Set<string>): string[] {
  const facts = new Set(readWords(known).map((word) => word.key));
  const isKnown = (key: string) =>
    facts.has(key) || facts.has(`${key}s`) || (key.endsWith("s") && facts.has(key.slice(0, -1)));
  const doubtful = readWords(text).filter(
    (word) =>
      (isSpecific(word.text) ||
        (isCapital(word.text) && !word.startsSentence) ||
        CLAIM.test(word.text) ||
        terms.has(word.key)) &&
      !isKnown(word.key),
  );
  return [...new Set(doubtful.map((word) => word.text))].filter((word) => word !== "I");
}

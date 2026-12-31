export type Piece = { text: string; isNew: boolean };

/** Longer texts are shown without marks, so that the page stays fast. */
const MOST_WORDS = 600;
const compare = (word: string) => word.replace(/[.,;:]+$/, "");

/** Splits the new text into parts that were already in the old text and parts that are new. */
export function markNewWords(before: string, after: string): Piece[] {
  const old = before.split(/\s+/).filter(Boolean).map(compare);
  const words = after.split(/\s+/).filter(Boolean);
  if (old.length > MOST_WORDS || words.length > MOST_WORDS) return [{ text: after, isNew: false }];

  // The longest run of words that both texts have, in the same order.
  const longest = Array.from({ length: old.length + 1 }, () => new Uint16Array(words.length + 1));
  for (let i = old.length - 1; i >= 0; i--) {
    for (let j = words.length - 1; j >= 0; j--) {
      longest[i]![j] =
        old[i] === compare(words[j]!)
          ? longest[i + 1]![j + 1]! + 1
          : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!);
    }
  }

  const pieces: Piece[] = [];
  const add = (text: string, isNew: boolean) => {
    const last = pieces.at(-1);
    if (last?.isNew === isNew) last.text += ` ${text}`;
    else pieces.push({ text, isNew });
  };
  let i = 0;
  let j = 0;
  while (j < words.length) {
    if (i < old.length && old[i] === compare(words[j]!)) {
      add(words[j]!, false);
      i++;
      j++;
    } else if (i < old.length && longest[i + 1]![j]! >= longest[i]![j + 1]!) i++;
    else add(words[j++]!, true);
  }
  return pieces;
}

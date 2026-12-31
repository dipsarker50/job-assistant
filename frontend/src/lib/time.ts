const day = (date: Date, timeZone: string) => date.toLocaleDateString("en-CA", { timeZone });
const DAY = 86_400_000;

/** For example "today at 09:00" or "28 December at 18:30", in the user's timezone. */
export function formatMoment(moment: string, timeZone: string) {
  return `${formatRelativeDay(moment, timeZone)} at ${formatClock(moment, timeZone)}`;
}

export function formatRelativeDay(moment: string, timeZone: string) {
  const date = new Date(moment);
  const now = Date.now();
  const of = (time: number) => day(new Date(time), timeZone);
  const wanted = day(date, timeZone);
  if (wanted === of(now)) return "today";
  if (wanted === of(now + DAY)) return "tomorrow";
  if (wanted === of(now - DAY)) return "yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone });
}

export const formatClock = (moment: string, timeZone: string) =>
  new Date(moment).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });

/** "today" becomes "Today" at the start of a sentence. */
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** For example "4 Jan". */
export const formatShortDay = (date: string, timeZone = "UTC") =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone });

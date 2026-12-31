/** The first moment after `after` when clocks in `timezone` show `time` ("09:00"). */
export function nextRun(time: string, timezone: string, after = new Date()): Date {
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  const today = new Date(after.getTime() + offsetAt(after.getTime(), timezone));
  for (let day = 0; ; day++) {
    const shown = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + day, hour, minute);
    // The offset can change between the two moments, on days when clocks move.
    const guess = shown - offsetAt(shown, timezone);
    const moment = shown - offsetAt(guess, timezone);
    if (moment > after.getTime()) return new Date(moment);
  }
}

/** How far clocks in a timezone are ahead of UTC, in milliseconds. */
function offsetAt(moment: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(moment);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const shown = Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"), read("second"));
  return shown - Math.floor(moment / 1000) * 1000;
}

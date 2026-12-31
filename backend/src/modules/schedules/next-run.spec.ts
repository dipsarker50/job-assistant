import { describe, expect, it } from "vitest";
import { nextRun } from "./next-run.js";

const next = (time: string, timezone: string, after: string) => nextRun(time, timezone, new Date(after)).toISOString();

describe("next daily run", () => {
  it.each([
    ["later today", "09:00", "Asia/Dhaka", "2026-12-29T02:00:00Z", "2026-12-29T03:00:00.000Z"],
    ["tomorrow", "09:00", "Asia/Dhaka", "2026-12-29T03:00:00Z", "2026-12-30T03:00:00.000Z"],
    ["when it is already tomorrow there", "00:30", "Asia/Dhaka", "2026-12-29T18:10:00Z", "2026-12-29T18:30:00.000Z"],
    ["behind UTC", "22:00", "America/New_York", "2026-12-31T23:00:00Z", "2027-01-01T03:00:00.000Z"],
    ["before clocks go forward", "09:00", "Europe/London", "2026-03-28T10:00:00Z", "2026-03-29T08:00:00.000Z"],
    ["after clocks go back", "09:00", "Europe/London", "2026-10-24T10:00:00Z", "2026-10-25T09:00:00.000Z"],
  ])("%s", (_, time, timezone, after, expected) => expect(next(time, timezone, after)).toBe(expected));

  it("runs exactly once a day all year, also where a time is skipped or repeated", () => {
    for (const [time, timezone] of [["01:30", "Europe/London"], ["02:30", "America/New_York"], ["00:00", "Africa/Cairo"]]) {
      let at = new Date("2026-01-01T12:00:00Z");
      for (let day = 0; day < 365; day++) {
        const following = nextRun(time!, timezone!, at);
        const hours = (following.getTime() - at.getTime()) / 3_600_000;
        if (day > 0) expect(hours).toBeGreaterThanOrEqual(22);
        expect(hours).toBeLessThanOrEqual(26);
        at = following;
      }
    }
  });
});

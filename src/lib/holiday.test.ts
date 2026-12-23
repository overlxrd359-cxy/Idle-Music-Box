import { describe, expect, it } from "vitest";
import {
  CHRISTMAS_MUSIC_GREETINGS,
  isChristmasSeason,
  isHolidayDecorActive,
  isHolidaySnowActive,
  pickNextHolidayGreeting,
  toggleHolidayDecorMode,
} from "@/lib/holiday";

describe("holiday seasonal engine", () => {
  it("activates Christmas season strictly between Dec 20 and Jan 3 across year rollover", () => {
    expect(isChristmasSeason(new Date(2026, 11, 19))).toBe(false);
    expect(isChristmasSeason(new Date(2026, 11, 20))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 25))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 31))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 1))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 3))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 4))).toBe(false);
    expect(isChristmasSeason(new Date(2026, 6, 15))).toBe(false);
  });

  it("evaluates decor mode and respects snow toggle + lite visual mode", () => {
    const xmasDay = new Date(2026, 11, 25);
    const summerDay = new Date(2026, 6, 15);

    expect(isHolidayDecorActive("auto", xmasDay)).toBe(true);
    expect(isHolidayDecorActive("auto", summerDay)).toBe(false);
    expect(isHolidayDecorActive("always", summerDay)).toBe(true);
    expect(isHolidayDecorActive("off", xmasDay)).toBe(false);

    expect(isHolidaySnowActive("auto", true, "full", xmasDay)).toBe(true);
    expect(isHolidaySnowActive("auto", true, "balanced", xmasDay)).toBe(true);
    expect(isHolidaySnowActive("auto", true, "lite", xmasDay)).toBe(false);
    expect(isHolidaySnowActive("auto", false, "full", xmasDay)).toBe(false);
    expect(isHolidaySnowActive("off", true, "full", xmasDay)).toBe(false);
    expect(isHolidaySnowActive("always", true, "full", summerDay)).toBe(true);
  });

  it("toggles active holiday state cleanly both inside and outside Christmas season", () => {
    const xmasDay = new Date(2026, 11, 23);
    const summerDay = new Date(2026, 6, 15);

    expect(toggleHolidayDecorMode("auto", xmasDay)).toBe("off");
    expect(toggleHolidayDecorMode("off", xmasDay)).toBe("always");
    expect(toggleHolidayDecorMode("always", xmasDay)).toBe("off");
    expect(toggleHolidayDecorMode("auto", summerDay)).toBe("always");
  });

  it("picks non-repeating holiday greetings cleanly across boundary random inputs", () => {
    expect(CHRISTMAS_MUSIC_GREETINGS.length).toBeGreaterThanOrEqual(8);
    const first = pickNextHolidayGreeting(-1, 0.0);
    expect(first.index).toBe(0);
    expect(first.message).toBe(CHRISTMAS_MUSIC_GREETINGS[0]);

    const second = pickNextHolidayGreeting(0, 0.0);
    expect(second.index).toBe(1);
    expect(second.message).not.toBe(first.message);

    const safeNan = pickNextHolidayGreeting(0, Number.NaN);
    expect(safeNan.index).toBe(1);
  });
});

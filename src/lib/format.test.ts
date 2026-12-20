import { describe, expect, it } from "vitest";
import { findActiveLyricIndex, formatBytes, formatTime } from "@/lib/format";

describe("formatTime", () => {
  it("formats valid durations cleanly", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(5)).toBe("0:05");
    expect(formatTime(65.9)).toBe("1:05");
    expect(formatTime(3661)).toBe("61:01");
  });

  it("handles negative and non-finite inputs safely", () => {
    expect(formatTime(-10)).toBe("0:00");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});

describe("formatBytes", () => {
  it("formats KB and MB thresholds", () => {
    expect(formatBytes(0)).toBe("0.0 KB");
    expect(formatBytes(5120)).toBe("5.0 KB");
    expect(formatBytes(1024 * 1024 * 2.5)).toBe("2.5 MB");
  });
});

describe("findActiveLyricIndex", () => {
  const lyrics = [
    { time: 0, text: "Intro" },
    { time: 10.5, text: "Verse 1", subText: "主歌 1" },
    { time: 25.0, text: "Chorus" },
  ];

  it("returns matching lyric line index for playback timestamps", () => {
    expect(findActiveLyricIndex(lyrics, 0)).toBe(0);
    expect(findActiveLyricIndex(lyrics, 10.4)).toBe(0);
    expect(findActiveLyricIndex(lyrics, 10.5)).toBe(1);
    expect(findActiveLyricIndex(lyrics, 24.9)).toBe(1);
    expect(findActiveLyricIndex(lyrics, 30.0)).toBe(2);
  });

  it("returns 0 safely for empty lyric lists", () => {
    expect(findActiveLyricIndex([], 12)).toBe(0);
  });
});

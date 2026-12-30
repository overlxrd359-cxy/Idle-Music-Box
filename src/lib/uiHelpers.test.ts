import { describe, expect, it } from "vitest";
import {
  generateWaveformHeights,
  getTimeAwareGreeting,
  resolveNotableQualityBadge,
} from "@/lib/uiHelpers";

describe("resolveNotableQualityBadge", () => {
  it("shows amber trial badge when isTrial is true regardless of quality tag", () => {
    expect(resolveNotableQualityBadge("HQ", true)).toEqual({
      label: "试听",
      tone: "amber",
    });
  });

  it("shows accent badges only for Hi-Res and lossless tags", () => {
    expect(resolveNotableQualityBadge("Hi-Res")).toEqual({
      label: "Hi-Res",
      tone: "accent",
    });
    expect(resolveNotableQualityBadge("SQ")).toEqual({
      label: "无损",
      tone: "accent",
    });
    expect(resolveNotableQualityBadge("FLAC")).toEqual({
      label: "FLAC",
      tone: "accent",
    });
  });

  it("suppresses routine HQ / standard / local tags to avoid visual noise", () => {
    expect(resolveNotableQualityBadge("HQ")).toBeNull();
    expect(resolveNotableQualityBadge("PQ")).toBeNull();
    expect(resolveNotableQualityBadge("LOCAL")).toBeNull();
    expect(resolveNotableQualityBadge("")).toBeNull();
    expect(resolveNotableQualityBadge(undefined)).toBeNull();
  });
});

describe("getTimeAwareGreeting", () => {
  it("returns natural Chinese time-of-day greetings with or without nickname", () => {
    expect(getTimeAwareGreeting("夏夏", 7)).toBe("早安，夏夏");
    expect(getTimeAwareGreeting("夏夏", 10)).toBe("上午好，夏夏");
    expect(getTimeAwareGreeting("夏夏", 13)).toBe("午间小憩，夏夏");
    expect(getTimeAwareGreeting("夏夏", 16)).toBe("午后好，夏夏");
    expect(getTimeAwareGreeting("夏夏", 20)).toBe("晚上好，夏夏");
    expect(getTimeAwareGreeting("夏夏", 1)).toBe("夜深了，夏夏");
    expect(getTimeAwareGreeting(null, 23)).toBe("夜深了");
  });
});

describe("generateWaveformHeights", () => {
  it("produces deterministic bounded bar heights per track seed", () => {
    const a = generateWaveformHeights("track-42", 40);
    const b = generateWaveformHeights("track-42", 40);
    const c = generateWaveformHeights("track-99", 40);

    expect(a).toHaveLength(40);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    for (const h of a) {
      expect(h).toBeGreaterThanOrEqual(0.18);
      expect(h).toBeLessThanOrEqual(1);
    }
  });
});

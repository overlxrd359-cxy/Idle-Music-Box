import { describe, expect, it } from "vitest";
import {
  getHighlightsForVersion,
  shouldShowWhatsNew,
} from "@/data/releaseHighlights";

describe("releaseHighlights", () => {
  it("shows What's New on first run or after version upgrade", () => {
    expect(shouldShowWhatsNew("1.3.0", null)).toBe(true);
    expect(shouldShowWhatsNew("1.3.0", undefined)).toBe(true);
    expect(shouldShowWhatsNew("1.3.0", "1.2.2")).toBe(true);
    expect(shouldShowWhatsNew("v1.3.0", "1.2.2")).toBe(true);
  });

  it("does not show What's New when current version was already seen", () => {
    expect(shouldShowWhatsNew("1.3.0", "1.3.0")).toBe(false);
    expect(shouldShowWhatsNew("v1.3.0", "1.3.0")).toBe(false);
    expect(shouldShowWhatsNew("1.3.0", "v1.3.0")).toBe(false);
    expect(shouldShowWhatsNew("", null)).toBe(false);
  });

  it("returns bundled highlights for 1.3.0 and graceful fallback for unknown versions", () => {
    const known = getHighlightsForVersion("v1.3.0");
    expect(known.version).toBe("1.3.0");
    expect(known.items.length).toBeGreaterThanOrEqual(3);

    const fallback = getHighlightsForVersion("1.4.0");
    expect(fallback.version).toBe("1.4.0");
    expect(fallback.items.length).toBeGreaterThan(0);
  });
});

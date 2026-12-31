import { describe, expect, it } from "vitest";
import { getHighlightsForVersion, shouldShowWhatsNew } from "@/data/releaseHighlights";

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

  it("returns bundled highlights for 1.7.1 through 1.3.0 and graceful fallback for unknown versions", () => {
    const v171 = getHighlightsForVersion("v1.7.1");
    expect(v171.version).toBe("1.7.1");
    expect(v171.items.length).toBeGreaterThanOrEqual(3);

    const v170 = getHighlightsForVersion("v1.7.0");
    expect(v170.version).toBe("1.7.0");
    expect(v170.items.length).toBeGreaterThanOrEqual(3);

    const v160 = getHighlightsForVersion("1.6.0");
    expect(v160.version).toBe("1.6.0");
    expect(v160.items.length).toBeGreaterThanOrEqual(3);

    const v150 = getHighlightsForVersion("v1.5.0");
    expect(v150.version).toBe("1.5.0");
    expect(v150.items.length).toBeGreaterThanOrEqual(3);

    const v144 = getHighlightsForVersion("v1.4.4");
    expect(v144.version).toBe("1.4.4");
    expect(v144.items.length).toBeGreaterThanOrEqual(3);

    const v143 = getHighlightsForVersion("v1.4.3");
    expect(v143.version).toBe("1.4.3");
    expect(v143.items.length).toBeGreaterThanOrEqual(3);

    const v142 = getHighlightsForVersion("v1.4.2");
    expect(v142.version).toBe("1.4.2");
    expect(v142.items.length).toBeGreaterThanOrEqual(3);

    const v141 = getHighlightsForVersion("v1.4.1");
    expect(v141.version).toBe("1.4.1");
    expect(v141.items.length).toBeGreaterThanOrEqual(3);

    const v140 = getHighlightsForVersion("v1.4.0");
    expect(v140.version).toBe("1.4.0");
    expect(v140.items.length).toBeGreaterThanOrEqual(3);

    const v135 = getHighlightsForVersion("v1.3.5");
    expect(v135.version).toBe("1.3.5");
    expect(v135.items.length).toBeGreaterThanOrEqual(3);

    const v134 = getHighlightsForVersion("v1.3.4");
    expect(v134.version).toBe("1.3.4");
    expect(v134.items.length).toBeGreaterThanOrEqual(3);

    const v133 = getHighlightsForVersion("v1.3.3");
    expect(v133.version).toBe("1.3.3");
    expect(v133.items.length).toBeGreaterThanOrEqual(3);

    const current = getHighlightsForVersion("v1.3.2");
    expect(current.version).toBe("1.3.2");
    expect(current.items.length).toBeGreaterThanOrEqual(3);

    const latest = getHighlightsForVersion("v1.3.1");
    expect(latest.version).toBe("1.3.1");
    expect(latest.items.length).toBeGreaterThanOrEqual(3);

    const prev = getHighlightsForVersion("v1.3.0");
    expect(prev.version).toBe("1.3.0");
    expect(prev.items.length).toBeGreaterThanOrEqual(3);

    expect(shouldShowWhatsNew("1.5.0", "1.4.4")).toBe(true);
    expect(shouldShowWhatsNew("1.4.4", "1.4.3")).toBe(true);
    expect(shouldShowWhatsNew("1.4.3", "1.4.2")).toBe(true);
    expect(shouldShowWhatsNew("1.4.2", "1.4.1")).toBe(true);
    expect(shouldShowWhatsNew("1.4.1", "1.4.0")).toBe(true);
    expect(shouldShowWhatsNew("1.4.0", "1.3.5")).toBe(true);

    const fallback = getHighlightsForVersion("9.9.9");
    expect(fallback.version).toBe("9.9.9");
    expect(fallback.items.length).toBeGreaterThan(0);
  });
});

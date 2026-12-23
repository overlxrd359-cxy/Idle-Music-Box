import { describe, expect, it } from "vitest";
import {
  clampPetPosition,
  defaultPetPosition,
  PET_BOTTOM_CLEARANCE_PX,
  PET_EDGE_MARGIN_PX,
  PET_MIN_TOP_PX,
  pickBubblePlacement,
  pickNextXiaoUuLine,
  XIAO_UU_PAUSED_LINES,
  XIAO_UU_PLAYING_LINES,
} from "@/lib/petPosition";

describe("petPosition", () => {
  it("clamps coordinates strictly between navbar and player bar", () => {
    const vp = { width: 1200, height: 800 };
    const size = 96;

    expect(clampPetPosition({ x: -120, y: -50 }, vp, size)).toEqual({
      x: PET_EDGE_MARGIN_PX,
      y: PET_MIN_TOP_PX,
    });

    expect(clampPetPosition({ x: 9999, y: 9999 }, vp, size)).toEqual({
      x: vp.width - size - PET_EDGE_MARGIN_PX,
      y: vp.height - PET_BOTTOM_CLEARANCE_PX - size,
    });
  });

  it("handles NaN/Infinity coordinates safely", () => {
    const vp = { width: 1000, height: 700 };
    const out = clampPetPosition({ x: Number.NaN, y: Number.POSITIVE_INFINITY }, vp, 96);
    expect(out.x).toBeGreaterThanOrEqual(PET_EDGE_MARGIN_PX);
    expect(out.y).toBeGreaterThanOrEqual(PET_MIN_TOP_PX);
  });

  it("places default perch inside viewport cleanly above bottom player bar", () => {
    const vp = { width: 1280, height: 760 };
    const size = 96;
    const pos = defaultPetPosition(vp, size);
    expect(pos.x).toBeLessThanOrEqual(vp.width - size - PET_EDGE_MARGIN_PX);
    expect(pos.y).toBeLessThanOrEqual(vp.height - PET_BOTTOM_CLEARANCE_PX - size);
    expect(pos.y).toBeGreaterThanOrEqual(PET_MIN_TOP_PX);
  });

  it("picks non-repeating Xiao UU lines matching playback state", () => {
    const first = pickNextXiaoUuLine(-1, true, 0);
    expect(first.message).toBe(XIAO_UU_PLAYING_LINES[0]);

    const second = pickNextXiaoUuLine(0, true, 0);
    expect(second.index).toBe(1);
    expect(second.message).toBe(XIAO_UU_PLAYING_LINES[1]);

    const paused = pickNextXiaoUuLine(-1, false, 0.5);
    expect(XIAO_UU_PAUSED_LINES).toContain(paused.message);
  });

  it("moves the bubble beside Xiao UU when there is no room above (never under the navbar)", () => {
    const vp = { width: 1200, height: 800 };
    const size = 96;
    const bubble = { width: 240, height: 60 };

    expect(pickBubblePlacement({ x: 500, y: 400 }, vp, size, bubble)).toEqual({
      side: "top",
      align: "center",
    });
    expect(pickBubblePlacement({ x: PET_EDGE_MARGIN_PX, y: 400 }, vp, size, bubble).align).toBe(
      "start",
    );
    expect(pickBubblePlacement({ x: 1090, y: 400 }, vp, size, bubble).align).toBe("end");

    // Near the top: prefer the right side, then the left side.
    expect(pickBubblePlacement({ x: 40, y: PET_MIN_TOP_PX }, vp, size, bubble).side).toBe("right");
    expect(pickBubblePlacement({ x: 1090, y: PET_MIN_TOP_PX }, vp, size, bubble).side).toBe("left");

    // Too narrow for either side: fall back to below.
    const narrow = { width: 360, height: 800 };
    expect(pickBubblePlacement({ x: 130, y: PET_MIN_TOP_PX }, narrow, size, bubble).side).toBe(
      "bottom",
    );
  });
});

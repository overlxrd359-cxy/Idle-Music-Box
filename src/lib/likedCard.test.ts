import { describe, expect, it } from "vitest";
import {
  buildLikedCoverStack,
  extractLyricExcerpt,
  type LikedCardTrack,
  pickRandomStartIndex,
} from "@/lib/likedCard";

describe("extractLyricExcerpt", () => {
  it("strips credit lines, title echoes, and blanks before extracting 3 lines", () => {
    const excerpt = extractLyricExcerpt(
      [
        { time: 0, text: "夜曲 - 周杰伦" },
        { time: 1, text: "作词 : 方文山" },
        { time: 2, text: "作曲：周杰伦" },
        { time: 3, text: "   " },
        { time: 10, text: "一群嗜血的蚂蚁 被腐肉所吸引" },
        { time: 14, text: "我面无表情 看孤独的风景" },
        { time: 18, text: "失去你 爱恨开始分明" },
        { time: 22, text: "失去你 还有什么事好关心" },
      ],
      "夜曲",
    );

    expect(excerpt).toEqual([
      "一群嗜血的蚂蚁 被腐肉所吸引",
      "我面无表情 看孤独的风景",
      "失去你 爱恨开始分明",
    ]);
  });

  it("returns null for instrumental tracks or fewer than 2 meaningful lines", () => {
    expect(
      extractLyricExcerpt([
        { time: 0, text: "纯音乐，请欣赏" },
        { time: 5, text: "♪" },
      ]),
    ).toBeNull();

    expect(extractLyricExcerpt([{ time: 4, text: "Only one line" }])).toBeNull();
  });

  it("returns 2 lines when a short song only has 2 meaningful lines", () => {
    expect(
      extractLyricExcerpt([
        { time: 5, text: "First meaningful line" },
        { time: 9, text: "Second meaningful line" },
      ]),
    ).toEqual(["First meaningful line", "Second meaningful line"]);
  });

  it("skips slightly past intro on long lyric tracks", () => {
    const lines = Array.from({ length: 15 }, (_, idx) => ({
      time: (idx + 1) * 4,
      text: `Line ${idx + 1}`,
    }));
    // 15 * 0.2 = 3 -> Line 4, Line 5, Line 6
    expect(extractLyricExcerpt(lines)).toEqual(["Line 4", "Line 5", "Line 6"]);
  });
});

describe("buildLikedCoverStack", () => {
  const sampleTracks: LikedCardTrack[] = [
    { key: "1", title: "A", artist: "X", coverUrl: "https://img/a.jpg" },
    { key: "2", title: "B", artist: "Y", coverUrl: "https://img/b.jpg" },
    { key: "3", title: "C", artist: "Z", coverUrl: "https://img/c.jpg" },
    { key: "4", title: "D", artist: "W", coverUrl: "https://img/d.jpg" },
  ];

  it("places the active track at the front (last index) with up to 3 distinct covers", () => {
    const stack = buildLikedCoverStack(sampleTracks, 1);
    expect(stack.map((t) => t.key)).toEqual(["4", "3", "2"]);
  });

  it("deduplicates identical album covers and fills from fallback cover and pool", () => {
    const dupes: LikedCardTrack[] = [
      { key: "1", title: "A", artist: "X", coverUrl: "https://img/same.jpg" },
      { key: "2", title: "B", artist: "X", coverUrl: "https://img/same.jpg" },
    ];
    const fallbackPool: LikedCardTrack[] = [
      { key: "f1", title: "F1", artist: "P", coverUrl: "https://img/pool.jpg" },
    ];

    const stack = buildLikedCoverStack(dupes, 0, "https://img/playlist.jpg", fallbackPool);
    expect(stack.map((t) => t.coverUrl)).toEqual([
      "https://img/pool.jpg",
      "https://img/playlist.jpg",
      "https://img/same.jpg",
    ]);
  });
});

describe("pickRandomStartIndex", () => {
  it("handles empty, singleton, and multi-item queues safely", () => {
    expect(pickRandomStartIndex(0)).toBe(0);
    expect(pickRandomStartIndex(1)).toBe(0);
    expect(pickRandomStartIndex(10, () => 0.72)).toBe(7);
    expect(pickRandomStartIndex(10, () => 0.99999)).toBe(9);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "@/stores/useToastStore";

const mockApi = vi.hoisted(() => ({
  getRecommendPlaylists: vi.fn(),
  getAccount: vi.fn(),
  getDailyTracks: vi.fn(),
  getPersonalFm: vi.fn(),
  getUserPlaylists: vi.fn(),
  getSubscribedAlbums: vi.fn(),
  getLikedIds: vi.fn(),
  getUserRecord: vi.fn(),
  getLyric: vi.fn(),
  likeTrack: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("@/lib/tauri", () => ({
  isTauriEnv: () => true,
  neteaseApi: mockApi,
}));

import { useNeteaseStore } from "@/stores/useNeteaseStore";

describe("useNeteaseStore error handling & lyric caching", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", {
      setTimeout: vi.fn(() => 1),
    });
    useToastStore.setState({ toasts: [] });
    useNeteaseStore.setState({
      user: {
        userId: 1001,
        nickname: "Tester",
        avatarUrl: "",
        vipType: 0,
        signature: "",
      },
      loading: false,
      lastError: null,
      dailyTracks: [],
      personalFm: [],
      recommendPlaylists: [],
      userPlaylists: [],
      subscribedAlbums: [],
      likedTrackIds: [],
      weekRecords: [],
      lyricsCache: {},
    });
  });

  it("surfaces authExpired from refreshUserLibrary instead of swallowing into empty lists", async () => {
    mockApi.getDailyTracks.mockRejectedValue({
      kind: "authExpired",
      detail: "登录状态已失效，请重新扫码登录",
    });
    mockApi.getPersonalFm.mockResolvedValue([]);
    mockApi.getUserPlaylists.mockResolvedValue([]);
    mockApi.getSubscribedAlbums.mockResolvedValue([]);
    mockApi.getLikedIds.mockResolvedValue([]);
    mockApi.getUserRecord.mockResolvedValue([]);

    await useNeteaseStore.getState().refreshUserLibrary(1001);

    const state = useNeteaseStore.getState();
    expect(state.user).toBeNull();
    expect(state.lastError).toBe("登录状态已失效，请重新扫码登录");
    expect(useToastStore.getState().toasts).toHaveLength(1);
    expect(useToastStore.getState().toasts[0]?.message).toContain("登录状态已失效");
  });

  it("preserves fulfilled sections and emits a single summary toast on partial failure", async () => {
    mockApi.getDailyTracks.mockRejectedValue({ kind: "network", detail: "超时" });
    mockApi.getPersonalFm.mockRejectedValue({ kind: "network", detail: "连接重置" });
    mockApi.getUserPlaylists.mockResolvedValue([
      { id: 7, name: "My List", coverUrl: "", trackCount: 10, playCount: 0, creatorName: "Tester" },
    ]);
    mockApi.getSubscribedAlbums.mockResolvedValue([]);
    mockApi.getLikedIds.mockResolvedValue([42]);
    mockApi.getUserRecord.mockResolvedValue([]);

    await useNeteaseStore.getState().refreshUserLibrary(1001);

    const state = useNeteaseStore.getState();
    expect(state.user).not.toBeNull();
    expect(state.userPlaylists).toHaveLength(1);
    expect(state.likedTrackIds).toEqual([42]);
    expect(state.lastError).toContain("2/6");
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it("does not negative-cache failed lyric loads so subsequent attempts retry cleanly", async () => {
    mockApi.getLyric.mockRejectedValueOnce({ kind: "network", detail: "网络抖动" });
    const first = await useNeteaseStore.getState().loadLyric(999);
    expect(first).toEqual([]);
    expect(useNeteaseStore.getState().lyricsCache[999]).toBeUndefined();

    mockApi.getLyric.mockResolvedValueOnce([{ time: 1.5, text: "Hello world" }]);
    const second = await useNeteaseStore.getState().loadLyric(999);
    expect(second).toEqual([{ time: 1.5, text: "Hello world" }]);
    expect(useNeteaseStore.getState().lyricsCache[999]).toEqual([
      { time: 1.5, text: "Hello world" },
    ]);
  });
});

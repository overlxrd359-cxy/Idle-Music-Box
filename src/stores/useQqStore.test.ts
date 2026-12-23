import { beforeEach, describe, expect, it, vi } from "vitest";
import type { QqPlaylistDto, QqUser } from "@/lib/tauri";

const { mockQqApi } = vi.hoisted(() => ({
  mockQqApi: {
    getAccount: vi.fn(),
    getUserPlaylists: vi.fn(),
    getSubscribedAlbums: vi.fn(),
    getPlaylistDetail: vi.fn(),
    getFeaturedPlaylists: vi.fn(),
    getToplists: vi.fn(),
    likeTrack: vi.fn(),
    playlistAddTrack: vi.fn(),
    logout: vi.fn(),
    getLyric: vi.fn(),
  },
}));

vi.mock("@/lib/tauri", () => ({
  isTauriEnv: () => true,
  qqApi: mockQqApi,
}));

import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const SAMPLE_USER: QqUser = {
  musicId: 1141979329,
  nickname: "QQ测试用户",
  avatarUrl: "https://example.com/avatar.jpg",
  expiresAtMs: Date.now() + 72 * 3600 * 1000,
  loginType: "qq",
  isExpired: false,
};

const SAMPLE_PLAYLIST: QqPlaylistDto = {
  id: 7772286665,
  title: "我喜欢",
  subtitle: "12 首歌曲",
  creator: "QQ测试用户",
  coverUrl: "https://example.com/cover.jpg",
  trackCount: 12,
  isLiked: true,
};

describe("useQqStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", {
      setTimeout: vi.fn(() => 1),
    });
    useToastStore.setState({ toasts: [] });
    useQqStore.setState({
      user: null,
      userPlaylists: [],
      subscribedAlbums: [],
      likedTracks: [],
      likedSongMids: [],
      likePendingMids: {},
      featuredPlaylists: [],
      toplists: [],
      lyricsCache: {},
      loading: false,
      initialized: false,
      preferredLoginTab: "netease",
      preferredAuthMethod: "qq",
      lastNotifiedExpiryKey: null,
    });
  });

  it("loads account, user playlists, subscribed albums, and preloads liked tracks when logged in", async () => {
    mockQqApi.getAccount.mockResolvedValue(SAMPLE_USER);
    mockQqApi.getUserPlaylists.mockResolvedValue([SAMPLE_PLAYLIST]);
    mockQqApi.getSubscribedAlbums.mockResolvedValue([
      {
        albumMid: "000MkMni19ClKG",
        name: "叶惠美",
        artist: "周杰伦",
        coverUrl: "https://y.gtimg.cn/music/photo_new/T002R300x300M000000MkMni19ClKG.jpg",
        publishDate: "2003-07-31",
        songCount: 11,
      },
    ]);
    mockQqApi.getPlaylistDetail.mockResolvedValue({
      playlist: SAMPLE_PLAYLIST,
      tracks: [
        {
          songId: 97773,
          songMid: "0039MnYb0qxYhV",
          mediaMid: "003Qui1q2u1Zho",
          title: "晴天",
          artist: "周杰伦",
          album: "叶惠美",
          albumMid: "000MkMni19ClKG",
          coverUrl: "",
          durationSecs: 269,
          payPlay: 1,
          qualityTag: "FLAC",
        },
      ],
    });

    await useQqStore.getState().initQq();

    const state = useQqStore.getState();
    expect(state.initialized).toBe(true);
    expect(state.user).toEqual(SAMPLE_USER);
    expect(state.userPlaylists).toEqual([SAMPLE_PLAYLIST]);
    expect(state.subscribedAlbums).toHaveLength(1);
    expect(state.likedTracks).toHaveLength(1);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it("makes zero playlist network calls when logged out", async () => {
    mockQqApi.getAccount.mockResolvedValue(null);

    await useQqStore.getState().initQq();

    expect(mockQqApi.getUserPlaylists).not.toHaveBeenCalled();
    expect(useQqStore.getState().user).toBeNull();
    expect(useQqStore.getState().userPlaylists).toEqual([]);
  });

  it("surfaces toast on playlist fetch error and clears state on logout", async () => {
    mockQqApi.getAccount.mockResolvedValue(SAMPLE_USER);
    mockQqApi.getUserPlaylists.mockRejectedValue({
      kind: "network",
      message: "timeout",
    });
    mockQqApi.getSubscribedAlbums.mockResolvedValue([]);

    await useQqStore.getState().initQq();
    expect(useToastStore.getState().toasts.length).toBe(1);

    mockQqApi.logout.mockResolvedValue(undefined);
    await useQqStore.getState().logout();
    expect(useQqStore.getState().user).toBeNull();
    expect(useQqStore.getState().userPlaylists).toEqual([]);
  });

  it("caches non-empty QQ lyrics and does not negative-cache failed loads", async () => {
    mockQqApi.getLyric.mockRejectedValueOnce(new Error("network down"));
    const failed = await useQqStore.getState().loadLyric(97773, "0039MnYb0qxYhV", "晴天");
    expect(failed).toEqual([]);
    expect(useQqStore.getState().lyricsCache["0039MnYb0qxYhV"]).toBeUndefined();

    mockQqApi.getLyric.mockResolvedValueOnce([{ time: 1.2, text: "故事的小黄花" }]);
    const loaded = await useQqStore.getState().loadLyric(97773, "0039MnYb0qxYhV", "晴天");
    expect(loaded).toHaveLength(1);
    expect(useQqStore.getState().lyricsCache["0039MnYb0qxYhV"]).toHaveLength(1);
  });

  it("skips playlist network requests when QQ session is expired and notifies once", async () => {
    const expiredWxUser: QqUser = {
      ...SAMPLE_USER,
      loginType: "wechat",
      isExpired: true,
      expiresAtMs: Date.now() - 10_000,
    };
    mockQqApi.getAccount.mockResolvedValue(expiredWxUser);

    await useQqStore.getState().initQq();

    expect(mockQqApi.getUserPlaylists).not.toHaveBeenCalled();
    expect(mockQqApi.getSubscribedAlbums).not.toHaveBeenCalled();
    expect(useQqStore.getState().preferredAuthMethod).toBe("wechat");
    expect(useToastStore.getState().toasts).toHaveLength(1);

    // Calling notifySessionHealthIfNeeded again for the same expired session should NOT spam
    useQqStore.getState().notifySessionHealthIfNeeded();
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it("optimistically toggles QQ like, rolls back on write failure, and deduplicates concurrent clicks", async () => {
    useQqStore.setState({
      user: SAMPLE_USER,
      userPlaylists: [{ ...SAMPLE_PLAYLIST, dirId: 201, isUserCreated: true }],
      likedSongMids: [],
    });

    let resolveFirst!: (val: boolean) => void;
    mockQqApi.likeTrack.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveFirst = resolve;
        }),
    );

    const p1 = useQqStore
      .getState()
      .toggleLikeQq({ songId: 97773, songMid: "0039MnYb0qxYhV", title: "晴天" });
    // Immediate optimistic update + second concurrent click ignored
    expect(useQqStore.getState().likedSongMids).toContain("0039MnYb0qxYhV");
    const p2 = useQqStore
      .getState()
      .toggleLikeQq({ songId: 97773, songMid: "0039MnYb0qxYhV", title: "晴天" });
    expect(mockQqApi.likeTrack).toHaveBeenCalledTimes(1);

    resolveFirst(true);
    await Promise.all([p1, p2]);
    expect(useQqStore.getState().likedSongMids).toContain("0039MnYb0qxYhV");
    expect(useQqStore.getState().userPlaylists[0].trackCount).toBe(13);

    // Failed unlike rolls back to liked state
    mockQqApi.likeTrack.mockRejectedValueOnce({ kind: "network", message: "write failed" });
    await useQqStore
      .getState()
      .toggleLikeQq({ songId: 97773, songMid: "0039MnYb0qxYhV", title: "晴天" });
    expect(useQqStore.getState().likedSongMids).toContain("0039MnYb0qxYhV");
  });

  it("adds QQ track to playlist and updates likedSongMids when target is dirId 201", async () => {
    useQqStore.setState({ user: SAMPLE_USER, likedSongMids: [] });
    mockQqApi.playlistAddTrack.mockResolvedValueOnce(true);
    mockQqApi.getUserPlaylists.mockResolvedValueOnce([SAMPLE_PLAYLIST]);

    const ok = await useQqStore
      .getState()
      .addTrackToQqPlaylist(201, 97773, "我喜欢", "0039MnYb0qxYhV");
    expect(ok).toBe(true);
    expect(mockQqApi.playlistAddTrack).toHaveBeenCalledWith(201, 97773);
    expect(useQqStore.getState().likedSongMids).toContain("0039MnYb0qxYhV");
  });
});

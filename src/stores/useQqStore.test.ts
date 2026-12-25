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
    playlistRemoveTrack: vi.fn(),
    getDailyTracks: vi.fn(),
    favPlaylist: vi.fn(),
    favAlbum: vi.fn(),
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
      playlistRemovePendingKeys: {},
      playlistFavPendingIds: {},
      albumFavPendingMids: {},
      dailyTracks: [],
      dailyTitle: "",
      dailyCoverUrl: "",
      dailyLoading: false,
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

  it("removes QQ track from owned playlist, syncs liked state for dirId 201, and deduplicates concurrent calls", async () => {
    useQqStore.setState({
      user: SAMPLE_USER,
      userPlaylists: [
        { ...SAMPLE_PLAYLIST, dirId: 201, isUserCreated: true, trackCount: 12 },
        {
          id: 888001,
          dirId: 7,
          title: "深夜刷副本",
          subtitle: "5 首歌曲",
          creator: "QQ测试用户",
          coverUrl: "",
          trackCount: 5,
          isLiked: false,
          isUserCreated: true,
        },
      ],
      likedSongMids: ["0039MnYb0qxYhV"],
    });

    let resolveRemove!: (val: boolean) => void;
    mockQqApi.playlistRemoveTrack.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveRemove = resolve;
        }),
    );
    mockQqApi.getUserPlaylists.mockResolvedValueOnce([
      { ...SAMPLE_PLAYLIST, dirId: 201, isUserCreated: true, trackCount: 12 },
      {
        id: 888001,
        dirId: 7,
        title: "深夜刷副本",
        subtitle: "4 首歌曲",
        creator: "QQ测试用户",
        coverUrl: "",
        trackCount: 4,
        isLiked: false,
        isUserCreated: true,
      },
    ]);

    const p1 = useQqStore
      .getState()
      .removeTrackFromQqPlaylist(7, 97773, "深夜刷副本", "0039MnYb0qxYhV", "晴天");
    const p2 = useQqStore
      .getState()
      .removeTrackFromQqPlaylist(7, 97773, "深夜刷副本", "0039MnYb0qxYhV", "晴天");
    expect(mockQqApi.playlistRemoveTrack).toHaveBeenCalledTimes(1);

    resolveRemove(true);
    const [ok1, ok2] = await Promise.all([p1, p2]);
    expect(ok1).toBe(true);
    expect(ok2).toBe(false);
    expect(useQqStore.getState().userPlaylists[1].trackCount).toBe(4);
    expect(useQqStore.getState().likedSongMids).toContain("0039MnYb0qxYhV");

    // Removing from dirId=201 ("我喜欢") also strips the track from likedSongMids
    mockQqApi.playlistRemoveTrack.mockResolvedValueOnce(true);
    mockQqApi.getUserPlaylists.mockResolvedValueOnce([
      { ...SAMPLE_PLAYLIST, dirId: 201, isUserCreated: true, trackCount: 11 },
      {
        id: 888001,
        dirId: 7,
        title: "深夜刷副本",
        subtitle: "4 首歌曲",
        creator: "QQ测试用户",
        coverUrl: "",
        trackCount: 4,
        isLiked: false,
        isUserCreated: true,
      },
    ]);
    const okLiked = await useQqStore
      .getState()
      .removeTrackFromQqPlaylist(201, 97773, "我喜欢", "0039MnYb0qxYhV", "晴天");
    expect(okLiked).toBe(true);
    expect(useQqStore.getState().likedSongMids).not.toContain("0039MnYb0qxYhV");
    expect(useQqStore.getState().userPlaylists[0].trackCount).toBe(11);
  });

  it("marks QQ session expired when removeTrackFromQqPlaylist returns authExpired", async () => {
    useQqStore.setState({ user: SAMPLE_USER });
    mockQqApi.playlistRemoveTrack.mockRejectedValueOnce({
      kind: "authExpired",
      message: "QQ 音乐登录态已失效，请重新扫码登录",
    });

    const ok = await useQqStore
      .getState()
      .removeTrackFromQqPlaylist(7, 97773, "深夜刷副本", "0039MnYb0qxYhV", "晴天");
    expect(ok).toBe(false);
    expect(useQqStore.getState().user?.isExpired).toBe(true);
    expect(useToastStore.getState().toasts.length).toBeGreaterThan(0);
  });

  it("loads and caches QQ Daily 30 tracks when logged in and clears on logout", async () => {
    // Logged out: zero network calls
    const loggedOut = await useQqStore.getState().loadDailyTracks();
    expect(loggedOut).toEqual([]);
    expect(mockQqApi.getDailyTracks).not.toHaveBeenCalled();

    useQqStore.setState({ user: SAMPLE_USER });
    mockQqApi.getDailyTracks.mockResolvedValueOnce({
      playlist: {
        ...SAMPLE_PLAYLIST,
        id: 8986620973,
        title: "今日私享",
        coverUrl: "https://example.com/daily.jpg",
      },
      tracks: [
        {
          songId: 97773,
          songMid: "0039MnYb0qxYhV",
          mediaMid: "003Qui1q2u1Zho",
          title: "晴天",
          artist: "周杰伦",
          album: "叶惠美",
          albumMid: "000MkMni19ClKG",
          coverUrl: "https://example.com/song.jpg",
          durationSecs: 269,
          payPlay: 1,
          qualityTag: "FLAC",
        },
      ],
    });

    const tracks = await useQqStore.getState().loadDailyTracks();
    expect(tracks).toHaveLength(1);
    expect(useQqStore.getState().dailyTitle).toBe("今日私享");
    expect(useQqStore.getState().dailyCoverUrl).toBe("https://example.com/daily.jpg");

    // Second call hits cache without extra API request
    await useQqStore.getState().loadDailyTracks();
    expect(mockQqApi.getDailyTracks).toHaveBeenCalledTimes(1);

    mockQqApi.logout.mockResolvedValueOnce(undefined);
    await useQqStore.getState().logout();
    expect(useQqStore.getState().dailyTracks).toEqual([]);
  });

  it("optimistically favorites/unfavorites third-party QQ playlists and rolls back on failure", async () => {
    const ownPl: QqPlaylistDto = { ...SAMPLE_PLAYLIST, dirId: 201, isUserCreated: true };
    const publicPl: QqPlaylistDto = {
      id: 7382629476,
      title: "精选热歌",
      subtitle: "50 首",
      creator: "官方歌单",
      coverUrl: "",
      trackCount: 50,
      isLiked: false,
      isUserCreated: false,
    };
    useQqStore.setState({ user: SAMPLE_USER, userPlaylists: [ownPl] });

    // Refuses own created playlist without calling API
    const ownRes = await useQqStore.getState().toggleFavQqPlaylist(ownPl);
    expect(ownRes).toBe(false);
    expect(mockQqApi.favPlaylist).not.toHaveBeenCalled();

    let resolveFav!: (val: boolean) => void;
    mockQqApi.favPlaylist.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveFav = resolve;
        }),
    );
    mockQqApi.getUserPlaylists.mockResolvedValueOnce([ownPl, publicPl]);

    const p1 = useQqStore.getState().toggleFavQqPlaylist(publicPl);
    const p2 = useQqStore.getState().toggleFavQqPlaylist(publicPl);
    expect(mockQqApi.favPlaylist).toHaveBeenCalledTimes(1);
    expect(useQqStore.getState().userPlaylists.some((p) => p.id === publicPl.id)).toBe(true);

    resolveFav(true);
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(true);
    expect(r2).toBe(false);

    // Failed unfavorite rolls back to kept state
    mockQqApi.favPlaylist.mockRejectedValueOnce({ kind: "network", message: "write failed" });
    const unfavRes = await useQqStore.getState().toggleFavQqPlaylist(publicPl);
    expect(unfavRes).toBe(false);
    expect(useQqStore.getState().userPlaylists.some((p) => p.id === publicPl.id)).toBe(true);
  });

  it("optimistically favorites/unfavorites QQ albums and handles authExpired rollback", async () => {
    const album = {
      albumMid: "000MkMni19ClKG",
      name: "叶惠美",
      artist: "周杰伦",
      coverUrl: "",
      publishDate: "2003-07-31",
      songCount: 11,
    };
    useQqStore.setState({ user: SAMPLE_USER, subscribedAlbums: [] });

    mockQqApi.favAlbum.mockResolvedValueOnce(true);
    const favOk = await useQqStore.getState().toggleFavQqAlbum(album);
    expect(favOk).toBe(true);
    expect(mockQqApi.favAlbum).toHaveBeenCalledWith(album.albumMid, true);
    expect(useQqStore.getState().subscribedAlbums.some((a) => a.albumMid === album.albumMid)).toBe(
      true,
    );

    mockQqApi.favAlbum.mockRejectedValueOnce({
      kind: "authExpired",
      message: "QQ 音乐登录态已失效",
    });
    const unfavOk = await useQqStore.getState().toggleFavQqAlbum(album);
    expect(unfavOk).toBe(false);
    expect(useQqStore.getState().user?.isExpired).toBe(true);
    expect(useQqStore.getState().subscribedAlbums.some((a) => a.albumMid === album.albumMid)).toBe(
      true,
    );
  });
});

import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  AudioOutputDeviceDto,
  GlobalShortcutsDto,
  PlayerSnapshot,
  PlayMode,
  ScrobbleStatus,
  SleepTimerMode,
} from "@/types/player";

export interface NeteaseUser {
  userId: number;
  nickname: string;
  avatarUrl: string;
  vipType: number;
  signature: string;
}

export interface QrKeyInfo {
  unikey: string;
  qrUrl: string;
}

export interface QrCheckStatus {
  code: number;
  message: string;
  nickname: string | null;
  avatarUrl: string | null;
}

export interface NeteaseArtistBriefDto {
  id: number;
  name: string;
}

export interface NeteaseTrackDto {
  id: number;
  title: string;
  artist: string;
  artists: NeteaseArtistBriefDto[];
  album: string;
  albumId: number;
  coverUrl: string;
  durationSecs: number;
  fee: number;
  qualityTag: string;
}

export interface NeteaseArtistCardDto {
  id: number;
  name: string;
  avatarUrl: string;
  albumSize: number;
  musicSize: number;
}

export interface NeteaseAlbumCardDto {
  id: number;
  name: string;
  artist: string;
  artistId: number;
  coverUrl: string;
  publishTime: number;
  size: number;
}

export interface NeteaseArtistDetailDto {
  id: number;
  name: string;
  avatarUrl: string;
  briefDesc: string;
  albumSize: number;
  musicSize: number;
  hotSongs: NeteaseTrackDto[];
  albums: NeteaseAlbumCardDto[];
}

export interface NeteaseAlbumDetailDto {
  album: NeteaseAlbumCardDto;
  description: string;
  tracks: NeteaseTrackDto[];
}

export interface NeteaseSearchAllDto {
  songs: NeteaseTrackDto[];
  artists: NeteaseArtistCardDto[];
  albums: NeteaseAlbumCardDto[];
  playlists: NeteasePlaylistDto[];
}

export interface NeteasePlaylistDto {
  id: number;
  title: string;
  subtitle: string;
  creator: string;
  coverUrl: string;
  playCount: number;
  trackCount: number;
  isUserCreated: boolean;
}

export interface NeteasePlaylistDetailDto {
  playlist: NeteasePlaylistDto;
  tracks: NeteaseTrackDto[];
}

export interface LyricLineDto {
  time: number;
  text: string;
  subText?: string | null;
}

export interface QqUser {
  musicId: number;
  nickname: string;
  avatarUrl: string;
  expiresAtMs: number | null;
  loginType: "qq" | "wechat" | string;
  isExpired: boolean;
}

export interface QqArtistBriefDto {
  singerMid: string;
  name: string;
}

export interface QqQrInit {
  qrKey: string;
  qrImageDataUrl: string;
}

export interface QqQrCheckStatus {
  status: "waiting" | "confirming" | "confirmed" | "expired" | string;
  message: string;
  user: QqUser | null;
}

export interface QqTrackDto {
  songId: number;
  songMid: string;
  mediaMid: string;
  title: string;
  artist: string;
  singers?: QqArtistBriefDto[];
  album: string;
  albumMid: string;
  coverUrl: string;
  durationSecs: number;
  payPlay: number;
  qualityTag: string;
}

export interface QqPlaylistDto {
  id: number;
  dirId?: number;
  title: string;
  subtitle: string;
  creator: string;
  coverUrl: string;
  trackCount: number;
  isLiked: boolean;
  isUserCreated?: boolean;
}

export interface QqPlaylistDetailDto {
  playlist: QqPlaylistDto;
  tracks: QqTrackDto[];
}

export interface QqAlbumCardDto {
  albumMid: string;
  name: string;
  artist: string;
  singerMid?: string;
  coverUrl: string;
  publishDate: string;
  songCount: number;
}

export interface QqAlbumDetailDto {
  album: QqAlbumCardDto;
  description: string;
  tracks: QqTrackDto[];
}

export interface QqArtistCardDto {
  singerMid: string;
  name: string;
  avatarUrl: string;
  songCount: number;
  albumCount: number;
}

export interface QqArtistDetailDto {
  singerMid: string;
  name: string;
  avatarUrl: string;
  briefDesc: string;
  songCount: number;
  albumCount: number;
  hotSongs: QqTrackDto[];
  albums: QqAlbumCardDto[];
}

export interface QqSearchAllDto {
  songs: QqTrackDto[];
  artists: QqArtistCardDto[];
  albums: QqAlbumCardDto[];
  playlists: QqPlaylistDto[];
}

export interface QqToplistCardDto {
  topId: number;
  title: string;
  period: string;
  updateTips: string;
  coverUrl: string;
  groupName: string;
  listenNum: number;
}

export interface QqToplistDetailDto {
  toplist: QqToplistCardDto;
  description: string;
  totalNum: number;
  tracks: QqTrackDto[];
}

export interface AppSettingsDto {
  autoStealthOnGame: boolean;
  detectFullscreen: boolean;
  gameProcesses: string[];
  defaultCrossfadeSecs: number;
  persistPlaybackState: boolean;
  visualMode: string;
  auroraAudioReactive: boolean;
  audioQuality: string;
  themePreset: string;
  wallpaperDim: number;
  wallpaperBlur: number;
  wallpaperAccent: string | null;
  holidayDecorMode: string;
  holidaySnowEnabled: boolean;
  petEnabled: boolean;
  playerBarStyle: string;
  lyricsStageStyle: string;
  glassOpacity: number;
  lastSeenVersion: string | null;
  audioOutputDevice: string | null;
  systemMediaControls: boolean;
  shortcuts: GlobalShortcutsDto;
  autoCheckUpdates: boolean;
  lastUpdateCheckMs: number;
}

export interface WallpaperInfoDto {
  exists: boolean;
  dataUrl: string | null;
  accentHex: string;
  secondaryHex: string;
  width: number;
  height: number;
}

export interface UpdateCheckResultDto {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  notes: string;
  publishedAt: string | null;
}

export interface PlatformInfoDto {
  os: string;
  gameGuardSupported: boolean;
  lastAutoStealthReason: string | null;
}

export interface CacheStatsDto {
  fileCount: number;
  totalBytes: number;
  maxBytes: number;
}

export interface ListenTogetherMemberDto {
  userId: number;
  nickname: string;
  avatarUrl: string;
  isCreator: boolean;
}

export interface ListenTogetherStateDto {
  inRoom: boolean;
  roomId: string | null;
  creatorId: number | null;
  inviterId: number | null;
  status: string;
  shareUrl: string | null;
  members: ListenTogetherMemberDto[];
  lastSyncAtMs: number | null;
  lastError: string | null;
}

export const isTauriEnv = () =>
  typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

export const playerApi = {
  getState: () => invoke<PlayerSnapshot>("get_player_state"),
  addLocalFiles: (paths: string[]) => invoke<PlayerSnapshot>("add_local_files", { paths }),
  playNeteaseQueue: (tracks: NeteaseTrackDto[], startIndex: number, sourceId?: number | null) =>
    invoke<PlayerSnapshot>("play_netease_queue", {
      tracks,
      startIndex,
      sourceId: sourceId ?? null,
    }),
  playQqQueue: (tracks: QqTrackDto[], startIndex: number) =>
    invoke<PlayerSnapshot>("play_qq_queue", {
      tracks,
      startIndex,
    }),
  playPersonalFm: (tracks: NeteaseTrackDto[], startIndex: number) =>
    invoke<PlayerSnapshot>("play_personal_fm", {
      tracks,
      startIndex,
    }),
  fmTrashCurrent: () => invoke<PlayerSnapshot>("fm_trash_current"),
  setSleepTimer: (mode: SleepTimerMode, minutes?: number | null) =>
    invoke<PlayerSnapshot>("set_sleep_timer", {
      mode,
      minutes: minutes ?? null,
    }),
  listAudioOutputDevices: () => invoke<AudioOutputDeviceDto[]>("list_audio_output_devices"),
  getLocalTrackCover: (path: string) => invoke<string | null>("get_local_track_cover", { path }),
  playNextNetease: (track: NeteaseTrackDto, sourceId?: number | null) =>
    invoke<PlayerSnapshot>("play_next_netease", {
      track,
      sourceId: sourceId ?? null,
    }),
  playNextQq: (track: QqTrackDto) => invoke<PlayerSnapshot>("play_next_qq", { track }),
  enqueueNetease: (track: NeteaseTrackDto, sourceId?: number | null) =>
    invoke<PlayerSnapshot>("enqueue_netease", {
      track,
      sourceId: sourceId ?? null,
    }),
  enqueueQq: (track: QqTrackDto) => invoke<PlayerSnapshot>("enqueue_qq", { track }),
  removeFromQueue: (index: number) => invoke<PlayerSnapshot>("remove_from_queue", { index }),
  moveQueueItem: (from: number, to: number) =>
    invoke<PlayerSnapshot>("move_queue_item", { from, to }),
  clearPersistedPlaybackState: () => invoke<void>("clear_persisted_playback_state"),
  playIndex: (index: number) => invoke<PlayerSnapshot>("play_index", { index }),
  togglePlay: () => invoke<PlayerSnapshot>("toggle_play"),
  nextTrack: () => invoke<PlayerSnapshot>("next_track"),
  prevTrack: () => invoke<PlayerSnapshot>("prev_track"),
  seekTrack: (seconds: number) => invoke<PlayerSnapshot>("seek_track", { seconds }),
  setVolume: (volume: number) => invoke<number>("set_volume", { volume }),
  setCrossfade: (seconds: number) => invoke<number>("set_crossfade", { seconds }),
  setPlayMode: (mode: PlayMode) => invoke<PlayerSnapshot>("set_play_mode", { mode }),
  toggleLike: (trackId: string) => invoke<PlayerSnapshot>("toggle_like", { trackId }),
  clearQueue: () => invoke<PlayerSnapshot>("clear_queue"),
  enterStealthMode: () => invoke<void>("enter_stealth_mode"),

  async pickLocalAudioFiles(): Promise<string[]> {
    if (!isTauriEnv()) return [];
    const selected = await open({
      multiple: true,
      filters: [
        {
          name: "Audio Files",
          extensions: ["mp3", "flac", "wav", "ogg", "m4a", "aac"],
        },
      ],
    });
    if (!selected) return [];
    return Array.isArray(selected) ? selected : [selected];
  },
};

export const neteaseApi = {
  getQrKey: () => invoke<QrKeyInfo>("netease_qr_key"),
  checkQrStatus: (unikey: string) => invoke<QrCheckStatus>("netease_qr_check", { unikey }),
  getAccount: () => invoke<NeteaseUser | null>("netease_account"),
  logout: () => invoke<void>("netease_logout"),
  getDailyTracks: () => invoke<NeteaseTrackDto[]>("netease_daily_tracks"),
  getPersonalFm: () => invoke<NeteaseTrackDto[]>("netease_personal_fm"),
  getRecommendPlaylists: (limit = 15) =>
    invoke<NeteasePlaylistDto[]>("netease_recommend_playlists", { limit }),
  getTopPlaylists: (cat: string, limit = 20) =>
    invoke<NeteasePlaylistDto[]>("netease_top_playlists", { cat, limit }),
  getUserPlaylists: (uid: number) =>
    invoke<NeteasePlaylistDto[]>("netease_user_playlists", { uid }),
  getPlaylistDetail: (id: number) =>
    invoke<NeteasePlaylistDetailDto>("netease_playlist_detail", { id }),
  getLikedIds: (uid: number) => invoke<number[]>("netease_liked_ids", { uid }),
  likeTrack: (trackId: number, like: boolean) =>
    invoke<boolean>("netease_like_track", { trackId, like }),
  playlistAddTrack: (playlistId: number, trackId: number) =>
    invoke<boolean>("netease_playlist_add_track", { playlistId, trackId }),
  createPlaylist: (name: string) => invoke<NeteasePlaylistDto>("netease_create_playlist", { name }),
  searchSongs: (keywords: string, limit = 30) =>
    invoke<NeteaseTrackDto[]>("netease_search_songs", { keywords, limit }),
  searchAll: (keywords: string) => invoke<NeteaseSearchAllDto>("netease_search_all", { keywords }),
  getSubscribedAlbums: () => invoke<NeteaseAlbumCardDto[]>("netease_subscribed_albums"),
  getAlbumDetail: (albumId: number) =>
    invoke<NeteaseAlbumDetailDto>("netease_album_detail", { albumId }),
  getArtistDetail: (artistId: number) =>
    invoke<NeteaseArtistDetailDto>("netease_artist_detail", { artistId }),
  getLyric: (trackId: number) => invoke<LyricLineDto[]>("netease_lyric", { trackId }),
  getUserRecord: (uid: number, weekOnly: boolean) =>
    invoke<NeteaseTrackDto[]>("netease_user_record", { uid, weekOnly }),
  getScrobbleStatus: () => invoke<ScrobbleStatus>("netease_scrobble_status"),
};

export const qqApi = {
  initQrLogin: () => invoke<QqQrInit>("qq_qr_init"),
  checkQrStatus: (qrKey: string) => invoke<QqQrCheckStatus>("qq_qr_check", { qrKey }),
  initWxQrLogin: () => invoke<QqQrInit>("qq_wx_qr_init"),
  checkWxQrStatus: (qrKey: string) => invoke<QqQrCheckStatus>("qq_wx_qr_check", { qrKey }),
  getAccount: () => invoke<QqUser | null>("qq_account"),
  logout: () => invoke<void>("qq_logout"),
  getUserPlaylists: () => invoke<QqPlaylistDto[]>("qq_user_playlists"),
  getFeaturedPlaylists: (limit = 12, category?: string) =>
    invoke<QqPlaylistDto[]>("qq_featured_playlists", {
      limit,
      category: category ?? null,
    }),
  getPlaylistDetail: (dissid: number) =>
    invoke<QqPlaylistDetailDto>("qq_playlist_detail", { dissid }),
  getSubscribedAlbums: () => invoke<QqAlbumCardDto[]>("qq_subscribed_albums"),
  getAlbumDetail: (albumMid: string) => invoke<QqAlbumDetailDto>("qq_album_detail", { albumMid }),
  getArtistDetail: (singerMid: string) =>
    invoke<QqArtistDetailDto>("qq_artist_detail", { singerMid }),
  searchAll: (keywords: string, limit = 25) =>
    invoke<QqSearchAllDto>("qq_search_all", { keywords, limit }),
  getLyric: (songId: number, songMid: string, title: string) =>
    invoke<LyricLineDto[]>("qq_lyric", { songId, songMid, title }),
  getToplists: () => invoke<QqToplistCardDto[]>("qq_toplists"),
  getToplistDetail: (topId: number, period?: string, limit = 100) =>
    invoke<QqToplistDetailDto>("qq_toplist_detail", {
      topId,
      period: period ?? null,
      limit,
    }),
  likeTrack: (songId: number, like: boolean) => invoke<boolean>("qq_like_track", { songId, like }),
  playlistAddTrack: (dirId: number, songId: number) =>
    invoke<boolean>("qq_playlist_add_track", { dirId, songId }),
  playlistRemoveTrack: (dirId: number, songId: number) =>
    invoke<boolean>("qq_playlist_remove_track", { dirId, songId }),
  getDailyTracks: () => invoke<QqPlaylistDetailDto>("qq_daily_tracks"),
  favPlaylist: (dissid: number, fav: boolean) =>
    invoke<boolean>("qq_fav_playlist", { dissid, fav }),
  favAlbum: (albumMid: string, fav: boolean) => invoke<boolean>("qq_fav_album", { albumMid, fav }),
};

export const settingsApi = {
  getSettings: () => invoke<AppSettingsDto>("get_app_settings"),
  saveSettings: (settings: AppSettingsDto) =>
    invoke<AppSettingsDto>("save_app_settings", { settings }),
  getPlatformInfo: () => invoke<PlatformInfoDto>("get_platform_info"),
  takeStartupWarnings: () => invoke<string[]>("take_startup_warnings"),
  getCacheStats: () => invoke<CacheStatsDto>("get_cache_stats"),
  clearAudioCache: () => invoke<CacheStatsDto>("clear_audio_cache"),
};

export const listenTogetherApi = {
  getState: () => invoke<ListenTogetherStateDto>("listen_together_state"),
  createRoom: () => invoke<ListenTogetherStateDto>("listen_together_create"),
  joinRoom: (inviteInput: string) =>
    invoke<ListenTogetherStateDto>("listen_together_join", { inviteInput }),
  attachExisting: () => invoke<ListenTogetherStateDto>("listen_together_attach"),
  leaveRoom: () => invoke<ListenTogetherStateDto>("listen_together_leave"),
};

export const updaterApi = {
  getAppVersion: () => invoke<string>("get_app_version"),
  checkForUpdates: (force: boolean) =>
    invoke<UpdateCheckResultDto | null>("check_for_updates", { force }),
  openReleasePage: (url: string) => invoke<void>("open_release_page", { url }),
};

export const wallpaperApi = {
  pickImageFile: async (): Promise<string | null> => {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Static Wallpaper Images",
          extensions: ["jpg", "jpeg", "png", "webp"],
        },
      ],
    });
    if (!selected) return null;
    return Array.isArray(selected) ? (selected[0] ?? null) : selected;
  },
  importWallpaper: (path: string) => invoke<WallpaperInfoDto>("import_custom_wallpaper", { path }),
  getWallpaper: () => invoke<WallpaperInfoDto>("get_custom_wallpaper"),
  clearWallpaper: () => invoke<void>("clear_custom_wallpaper"),
  extractCoverPalette: (coverUrl: string) =>
    invoke<{ primary: string; secondary: string; accent: string }>("extract_cover_palette", {
      coverUrl,
    }),
};

export type VisualMode = "full" | "balanced" | "lite";

export type HolidayDecorMode = "auto" | "always" | "off";

export type ThemePreset =
  "aurora" | "vinyl_obsidian" | "album_glow" | "matte_slate" | "custom_wallpaper";

export type PlayerBarStyle = "classic" | "floating" | "vinyl";

export type LyricsStageStyle = "editorial" | "vinyl" | "focus" | "coverflow";

export type AudioQualityLevel = "standard" | "exhigh" | "lossless" | "hires";

export type ActiveProvider = "netease" | "qq";

export type AppRoute =
  | { name: "home" }
  | { name: "explore"; category?: string }
  | { name: "albums" }
  | { name: "library"; tab?: LibraryTab }
  | { name: "playlist"; id: string; neteaseId?: number; qqDissId?: number }
  | { name: "album"; albumId?: number; qqAlbumMid?: string }
  | { name: "artist"; artistId?: number; qqSingerMid?: string }
  | { name: "toplist"; topId: number; period?: string }
  | { name: "daily" }
  | { name: "search"; query: string };

export type LibraryTab = "playlists" | "albums" | "local" | "history";

export interface AuroraPalette {
  primary: string;
  secondary: string;
  accent: string;
}

export interface ArtistBrief {
  id: number;
  name: string;
}

export interface QqArtistBrief {
  singerMid: string;
  name: string;
}

export interface LyricLine {
  time: number;
  text: string;
  subText?: string;
}

export interface MusicTrack {
  id: string;
  source?: "local" | "netease" | "qq";
  title: string;
  artist: string;
  artists?: ArtistBrief[];
  album: string;
  albumId?: number;
  durationSecs: number;
  coverUrl?: string;
  coverGradient: string;
  coverAccent: string;
  palette: AuroraPalette;
  qualityTag: "Hi-Res" | "FLAC" | "SQ" | "HQ" | "STD" | "LOCAL";
  sampleRate?: number;
  localPath?: string;
  neteaseId?: number;
  qqMid?: string;
  qqSongId?: number;
  qqAlbumMid?: string;
  qqSingers?: QqArtistBrief[];
  isTrial?: boolean;
  lyrics?: LyricLine[];
}

export interface Playlist {
  id: string;
  neteaseId?: number;
  title: string;
  subtitle: string;
  creator: string;
  category: string;
  playCount: string;
  coverUrl?: string;
  coverGradient: string;
  palette: AuroraPalette;
  trackIds: string[];
  isUserCreated?: boolean;
}

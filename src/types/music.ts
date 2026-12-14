export type VisualMode = "full" | "balanced" | "lite";

export type AppRoute =
  | { name: "home" }
  | { name: "explore"; category?: string }
  | { name: "library"; tab?: LibraryTab }
  | { name: "playlist"; id: string; neteaseId?: number }
  | { name: "search"; query: string };

export type LibraryTab = "playlists" | "albums" | "local" | "history";

export interface AuroraPalette {
  primary: string;
  secondary: string;
  accent: string;
}

export interface LyricLine {
  time: number; // seconds
  text: string;
  subText?: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSecs: number;
  coverUrl?: string;
  coverGradient: string;
  coverAccent: string;
  palette: AuroraPalette;
  qualityTag: "Hi-Res" | "SQ" | "HQ" | "LOCAL";
  sampleRate?: number;
  /** Non-empty when backed by a real local audio file in Rust AudioEngine */
  localPath?: string;
  /** Present when backed by real NetEase Cloud Music track */
  neteaseId?: number;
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

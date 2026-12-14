export type VisualMode = "full" | "balanced" | "lite";

export type AppRoute =
  | { name: "home" }
  | { name: "explore"; category?: string }
  | { name: "library"; tab?: LibraryTab }
  | { name: "playlist"; id: string }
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
  coverGradient: string;
  coverAccent: string;
  palette: AuroraPalette;
  qualityTag: "Hi-Res" | "SQ" | "HQ" | "LOCAL";
  sampleRate?: number;
  /** Non-empty when backed by a real local audio file in Rust AudioEngine */
  localPath?: string;
  lyrics?: LyricLine[];
}

export interface Playlist {
  id: string;
  title: string;
  subtitle: string;
  creator: string;
  category: string;
  playCount: string;
  coverGradient: string;
  palette: AuroraPalette;
  trackIds: string[];
  isUserCreated?: boolean;
}

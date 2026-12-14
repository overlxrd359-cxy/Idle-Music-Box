export type PlayMode = "sequence" | "repeatAll" | "repeatOne" | "shuffle";

export interface ScrobbleStatus {
  syncedCount: number;
  syncedSecs: number;
  lastTrackTitle: string | null;
  lastSyncedAtMs: number | null;
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  path: string;
  durationSecs: number;
  sampleRate: number;
  qualityTag: string;
  liked: boolean;
  neteaseId: number | null;
  sourceId: number | null;
  isTrial: boolean;
}

export interface PlayerSnapshot {
  queue: TrackItem[];
  currentIndex: number | null;
  currentTrack: TrackItem | null;
  isPlaying: boolean;
  positionSecs: number;
  durationSecs: number;
  volume: number;
  crossfadeSecs: number;
  playMode: PlayMode;
  stealthCount: number;
  scrobbleStatus: ScrobbleStatus;
}

export interface AudioEnergy {
  bass: number;
  rms: number;
  peak: number;
}

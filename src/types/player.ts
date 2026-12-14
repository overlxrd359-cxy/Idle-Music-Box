export type PlayMode = "sequence" | "repeatAll" | "repeatOne" | "shuffle";

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  path: string;
  durationSecs: number;
  sampleRate: number;
  liked: boolean;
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
}

export interface AudioEnergy {
  bass: number;
  rms: number;
  peak: number;
}

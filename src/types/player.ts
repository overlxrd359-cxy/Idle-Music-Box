export type PlayMode = "sequence" | "repeatAll" | "repeatOne" | "shuffle";

export type TrackSource = "local" | "netease" | "qq";

export type SleepTimerMode = "off" | "countdown" | "afterTrack";

export interface AudioOutputDeviceDto {
  name: string;
  isDefault: boolean;
}

export interface GlobalShortcutsDto {
  playPause: string;
  nextTrack: string;
  prevTrack: string;
  toggleStealth: string;
}

export interface ScrobbleStatus {
  syncedCount: number;
  syncedSecs: number;
  lastTrackTitle: string | null;
  lastSyncedAtMs: number | null;
}

export interface ArtistBriefDto {
  id: number;
  name: string;
}

export interface QqArtistBriefDto {
  singerMid: string;
  name: string;
}

export interface TrackItem {
  id: string;
  source?: TrackSource;
  title: string;
  artist: string;
  artists: ArtistBriefDto[];
  album: string;
  albumId: number;
  coverUrl: string;
  path: string;
  durationSecs: number;
  sampleRate: number;
  qualityTag: string;
  liked: boolean;
  neteaseId: number | null;
  sourceId: number | null;
  qqMid?: string | null;
  qqMediaMid?: string | null;
  qqSongId?: number | null;
  qqAlbumMid?: string | null;
  qqSingers?: QqArtistBriefDto[];
  isTrial: boolean;
}

export interface PlayerSnapshot {
  revision: number;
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
  sleepTimerMode: SleepTimerMode;
  sleepTimerRemainingSecs: number | null;
  isPersonalFm: boolean;
}

export interface AudioEnergy {
  bass: number;
  rms: number;
  peak: number;
}

export interface PlayerProgressTick {
  isPlaying: boolean;
  positionSecs: number;
  durationSecs: number;
  sleepTimerMode: SleepTimerMode;
  sleepTimerRemainingSecs: number | null;
}

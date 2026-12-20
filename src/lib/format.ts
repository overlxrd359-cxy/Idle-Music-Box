export interface TimedLyric {
  time: number;
  text: string;
  subText?: string | null;
}

/** Format playback seconds as `m:ss`, safely handling negative or non-finite values. */
export function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const total = Math.floor(secs);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Format byte sizes into human-readable KB / MB strings. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0.0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Find the active lyric line index for the current playback position. */
export function findActiveLyricIndex(
  lyrics: readonly TimedLyric[],
  positionSecs: number,
): number {
  if (lyrics.length === 0) return 0;
  let activeIdx = 0;
  for (let i = 0; i < lyrics.length; i++) {
    if (positionSecs >= lyrics[i].time) {
      activeIdx = i;
    } else {
      break;
    }
  }
  return activeIdx;
}

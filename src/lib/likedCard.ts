import type { LyricLineDto } from "@/lib/tauri";

export interface LikedCardTrack {
  key: string;
  title: string;
  artist: string;
  coverUrl?: string;
}

const CREDIT_LINE_RE =
  /^(?:作词|作曲|编曲|制作人?|演唱|歌手|词曲|词|曲|混音|母带|录音|和声|吉他|贝斯|鼓|弦乐|钢琴|键盘|监制|出品|统筹|企划|文案|封面|发行|版权|翻唱|原唱|OP|SP|Lyricist|Lyrics|Composer|Arranger|Producer|Vocal|Mixing|Mastering)\s*[:：]/i;

const INSTRUMENTAL_LINE_RE = /(?:纯音乐|没有填词|暂无歌词|请欣赏|instrumental|no\s+lyrics)/i;

const PUNCTUATION_ONLY_RE = /^[\s~～\-—–_·•.,!?;:'"()[\]{}♪♫♬★☆♡♥/\\|]+$/;

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function isMetadataOrPlaceholderLine(text: string, time: number, trackTitle?: string): boolean {
  if (!text) return true;
  if (PUNCTUATION_ONLY_RE.test(text)) return true;
  if (CREDIT_LINE_RE.test(text)) return true;
  if (INSTRUMENTAL_LINE_RE.test(text)) return true;

  // Many LRC files put "Song Title - Artist" at t=0..2s
  if (time <= 2.5 && trackTitle) {
    const cleanTitle = normalizeText(trackTitle).toLowerCase();
    const lower = text.toLowerCase();
    if (
      cleanTitle.length >= 2 &&
      (lower === cleanTitle ||
        lower.startsWith(`${cleanTitle} -`) ||
        lower.startsWith(`${cleanTitle} —`) ||
        lower.startsWith(`${cleanTitle}-`))
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts a clean 2–3 line lyric excerpt from parsed LRC lines, stripping
 * credit headers, title echoes, and instrumental placeholders.
 * Returns `null` when fewer than 2 meaningful lines exist.
 */
export function extractLyricExcerpt(
  lines: LyricLineDto[],
  trackTitle?: string,
  maxLines = 3,
): string[] | null {
  if (!lines.length || maxLines <= 0) return null;

  const meaningful: string[] = [];
  for (const line of lines) {
    const text = normalizeText(line.text);
    if (isMetadataOrPlaceholderLine(text, line.time, trackTitle)) {
      continue;
    }
    meaningful.push(text);
  }

  if (meaningful.length < 2) return null;
  if (meaningful.length <= maxLines) return meaningful;

  // Skip opening intro lines slightly on longer songs so excerpts feel more evocative
  const preferredStart =
    meaningful.length >= 10
      ? Math.min(Math.floor(meaningful.length * 0.2), meaningful.length - maxLines)
      : 0;

  return meaningful.slice(preferredStart, preferredStart + maxLines);
}

/**
 * Builds up to 3 distinct cover items ordered `[back, middle, front]` so the
 * frontmost card in the fanned stack matches the currently featured track.
 */
export function buildLikedCoverStack(
  candidates: LikedCardTrack[],
  activeIndex: number,
  fallbackCoverUrl?: string,
  fallbackPool: LikedCardTrack[] = [],
): LikedCardTrack[] {
  const picked: LikedCardTrack[] = [];
  const seenCovers = new Set<string>();
  const seenKeys = new Set<string>();

  const tryPush = (item: LikedCardTrack | undefined) => {
    if (!item || picked.length >= 3) return;
    if (seenKeys.has(item.key)) return;
    const coverKey = item.coverUrl?.trim() || "";
    if (coverKey && seenCovers.has(coverKey)) return;
    seenKeys.add(item.key);
    if (coverKey) seenCovers.add(coverKey);
    picked.push(item);
  };

  if (candidates.length > 0) {
    const safeIndex = ((activeIndex % candidates.length) + candidates.length) % candidates.length;
    for (let offset = 0; offset < candidates.length && picked.length < 3; offset++) {
      tryPush(candidates[(safeIndex + offset) % candidates.length]);
    }
  }

  if (picked.length < 3 && fallbackCoverUrl?.trim()) {
    tryPush({
      key: "liked-playlist-cover",
      title: "我喜欢的音乐",
      artist: "",
      coverUrl: fallbackCoverUrl.trim(),
    });
  }

  for (const item of fallbackPool) {
    if (picked.length >= 3) break;
    tryPush(item);
  }

  // Reverse so index 0 is back-left and the last item is front-right (active track)
  return picked.reverse();
}

/**
 * Picks a safe random start index for shuffle playback.
 */
export function pickRandomStartIndex(length: number, rng: () => number = Math.random): number {
  if (length <= 1) return 0;
  const raw = Math.floor(rng() * length);
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(length - 1, raw);
}

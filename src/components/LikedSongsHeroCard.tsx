import { Heart, Play, RefreshCw, Shuffle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { buildLikedCoverStack, extractLyricExcerpt, type LikedCardTrack } from "@/lib/likedCard";
import type { LyricLineDto } from "@/lib/tauri";

export interface LikedSongsHeroCardProps {
  provider: "netease" | "qq";
  connected: boolean;
  subtitle: string;
  eyebrow: string;
  fallbackLines: [string, string, string];
  fallbackCoverUrl?: string;
  fallbackCoverPool?: LikedCardTrack[];
  candidates: LikedCardTrack[];
  getCachedLyrics: (track: LikedCardTrack) => LyricLineDto[] | undefined;
  loadLyric: (track: LikedCardTrack) => Promise<LyricLineDto[]>;
  onOpen: () => void;
  onPlay: () => void;
  onShufflePlay: () => void;
}

const FALLBACK_GRADIENTS = {
  netease: "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)",
  qq: "linear-gradient(145deg, #0f2928 0%, #164e4a 55%, #0a1420 100%)",
} as const;

const VEIL_GRADIENTS = {
  netease:
    "linear-gradient(135deg, rgba(14, 68, 80, 0.74) 0%, rgba(24, 38, 76, 0.74) 55%, rgba(7, 11, 22, 0.88) 100%)",
  qq: "linear-gradient(135deg, rgba(14, 84, 66, 0.74) 0%, rgba(16, 48, 68, 0.74) 55%, rgba(7, 12, 22, 0.88) 100%)",
} as const;

const FAN_SLOT_CLASSES = [
  "liked-cover-fan-0 absolute left-2 top-2 h-12 w-12 sm:left-3 sm:h-14 sm:w-14 ring-white/20 shadow-lg",
  "liked-cover-fan-1 absolute left-4 top-1 h-[52px] w-[52px] sm:left-5 sm:h-[60px] sm:w-[60px] ring-white/25 shadow-xl",
  "liked-cover-fan-2 absolute left-6 top-1.5 h-14 w-14 sm:left-7 sm:h-16 sm:w-16 ring-white/35 shadow-2xl",
] as const;

const MAX_AUTO_SKIP_INSTRUMENTAL = 2;

function toAmbientThumbUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.includes("?")) return url;
  if (url.includes("126.net")) return `${url}?param=200y200`;
  return url;
}

export function LikedSongsHeroCard({
  provider,
  connected,
  subtitle,
  eyebrow,
  fallbackLines,
  fallbackCoverUrl,
  fallbackCoverPool = [],
  candidates,
  getCachedLyrics,
  loadLyric,
  onOpen,
  onPlay,
  onShufflePlay,
}: LikedSongsHeroCardProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isSwitching, setIsSwitching] = useState(false);
  const [loadedExcerpts, setLoadedExcerpts] = useState<Record<string, string[] | null>>({});

  const attemptedKeysRef = useRef<Set<string>>(new Set());
  const autoSkipCountRef = useRef(0);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeActiveIndex = candidates.length > 0 ? activeIndex % candidates.length : 0;
  const activeTrack = connected && candidates.length > 0 ? candidates[safeActiveIndex] : null;

  const cachedLines = activeTrack ? getCachedLyrics(activeTrack) : undefined;

  const resolvedExcerpt = useMemo(() => {
    if (!activeTrack) return null;
    if (cachedLines && cachedLines.length > 0) {
      return extractLyricExcerpt(cachedLines, activeTrack.title);
    }
    return loadedExcerpts[activeTrack.key] ?? null;
  }, [activeTrack, cachedLines, loadedExcerpts]);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current !== null) {
        clearTimeout(switchTimerRef.current);
      }
    };
  }, []);

  // Lazily load lyrics for at most the single active liked candidate (cached in store)
  useEffect(() => {
    if (!connected || !activeTrack) return;

    if (cachedLines && cachedLines.length > 0) {
      const excerpt = extractLyricExcerpt(cachedLines, activeTrack.title);
      if (
        !excerpt &&
        candidates.length > 1 &&
        autoSkipCountRef.current < MAX_AUTO_SKIP_INSTRUMENTAL
      ) {
        autoSkipCountRef.current += 1;
        setActiveIndex((idx) => idx + 1);
      }
      return;
    }

    if (attemptedKeysRef.current.has(activeTrack.key)) return;
    attemptedKeysRef.current.add(activeTrack.key);

    let cancelled = false;
    void loadLyric(activeTrack)
      .then((lines) => {
        if (cancelled) return;
        const excerpt = extractLyricExcerpt(lines, activeTrack.title);
        setLoadedExcerpts((prev) => ({ ...prev, [activeTrack.key]: excerpt }));
        if (
          !excerpt &&
          candidates.length > 1 &&
          autoSkipCountRef.current < MAX_AUTO_SKIP_INSTRUMENTAL
        ) {
          autoSkipCountRef.current += 1;
          setActiveIndex((idx) => idx + 1);
        }
      })
      .catch((err) => {
        console.warn("LikedSongsHeroCard failed to load lyric preview:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [connected, activeTrack, cachedLines, candidates.length, loadLyric]);

  const coverStack = useMemo(() => {
    if (!connected) return [];
    return buildLikedCoverStack(candidates, safeActiveIndex, fallbackCoverUrl, fallbackCoverPool);
  }, [connected, candidates, safeActiveIndex, fallbackCoverUrl, fallbackCoverPool]);

  const ambientCoverUrl = useMemo(() => {
    if (!connected) return undefined;
    const front = coverStack[coverStack.length - 1]?.coverUrl || fallbackCoverUrl;
    return toAmbientThumbUrl(front);
  }, [connected, coverStack, fallbackCoverUrl]);

  const handleCycleLyric = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (candidates.length <= 1) return;
    autoSkipCountRef.current = 0;
    setIsSwitching(true);
    if (switchTimerRef.current !== null) {
      clearTimeout(switchTimerRef.current);
    }
    switchTimerRef.current = setTimeout(() => {
      setActiveIndex((idx) => (idx + 1) % candidates.length);
      setIsSwitching(false);
    }, 140);
  };

  const isQq = provider === "qq";
  const eyebrowClass = isQq ? "text-emerald-300/90" : "text-teal-300/90";
  const subtitleClass = isQq ? "text-emerald-200/75" : "text-white/60";
  const fallbackGrad = FALLBACK_GRADIENTS[provider];

  // Display order: real lyric excerpt -> real liked track titles (if any) -> atmospheric fallback
  const fallbackTrackLines = useMemo(() => {
    if (!connected || candidates.length === 0) return null;
    const slice: string[] = [];
    for (let i = 0; i < Math.min(3, candidates.length); i++) {
      const tr = candidates[(safeActiveIndex + i) % candidates.length];
      slice.push(tr.artist ? `${tr.title} — ${tr.artist}` : tr.title);
    }
    return slice;
  }, [connected, candidates, safeActiveIndex]);

  const displayLines = resolvedExcerpt ?? fallbackTrackLines ?? fallbackLines;
  const attribution =
    resolvedExcerpt && activeTrack
      ? `——《${activeTrack.title}》${activeTrack.artist ? ` · ${activeTrack.artist}` : ""}`
      : !connected
        ? "登录同步红心歌单后，自动展示真实歌词与封面墙"
        : null;

  // Align 1..3 covers to the rightmost slots so even 1–2 covers sit neatly
  const slotOffset = 3 - coverStack.length;

  return (
    <div
      onClick={onOpen}
      className="liked-hero-card theme-surface-dark glass-hero group relative flex min-h-56 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6 transition duration-300 hover:brightness-108 lg:col-span-5"
      style={{ background: VEIL_GRADIENTS[provider] }}
    >
      {/* Ambient blurred cover backdrop (Plan A; blur disabled automatically in visual-lite) */}
      {ambientCoverUrl && (
        <img
          src={ambientCoverUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="liked-hero-ambient pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-32 blur-xl transition-all duration-500"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: VEIL_GRADIENTS[provider] }}
      />

      {/* Subtle oversized heart watermark */}
      <Heart
        aria-hidden="true"
        className="pointer-events-none absolute -top-5 -right-5 h-32 w-32 fill-white/[0.045] text-transparent"
      />

      {/* Top Row: Eyebrow + Lyrics (Left) & Fanned Mini Cover Stack (Right) */}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.2em] uppercase ${eyebrowClass}`}
            >
              <Heart className="h-3 w-3 fill-current" />
              {eyebrow}
            </span>

            {connected && candidates.length > 1 && (
              <button
                type="button"
                onClick={handleCycleLyric}
                title="换一首红心歌词"
                aria-label="换一首红心歌词"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/75 transition hover:bg-white/20 hover:text-white"
              >
                <RefreshCw className="h-2.5 w-2.5" />
                换一句
              </button>
            )}
          </div>

          <div
            className={`space-y-1 text-[13px] leading-relaxed text-white/85 transition-all duration-200 ${
              isSwitching ? "translate-y-1 opacity-0" : "translate-y-0 opacity-100"
            }`}
          >
            {displayLines[0] && <p className="truncate font-medium">{displayLines[0]}</p>}
            {displayLines[1] && <p className="truncate font-medium">{displayLines[1]}</p>}
            {displayLines[2] && (
              <p className="truncate font-medium text-white/65">{displayLines[2]}</p>
            )}
            {attribution && (
              <p className="truncate pt-0.5 text-[11px] text-white/48">{attribution}</p>
            )}
          </div>
        </div>

        {/* Fanned Mini Cover Stack (Plan B) */}
        {connected && coverStack.length > 0 && (
          <div
            aria-hidden="true"
            className="relative mt-1.5 mr-1 h-[76px] w-[86px] shrink-0 sm:h-[82px] sm:w-[96px]"
          >
            {coverStack.map((item, idx) => {
              const slotClass = FAN_SLOT_CLASSES[slotOffset + idx] ?? FAN_SLOT_CLASSES[2];
              return (
                <div
                  key={item.key}
                  className={`liked-cover-fan-card overflow-hidden rounded-xl ring-1 ${slotClass}`}
                >
                  <CoverArt
                    gradient={fallbackGrad}
                    coverUrl={item.coverUrl}
                    title={item.title}
                    size="xs"
                    rounded="rounded-xl"
                    className="h-full w-full"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Row: Title + Subtitle & Shuffle + Play Actions */}
      <div className="relative z-10 mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-2xl font-extrabold tracking-tight text-white">我喜欢的音乐</h3>
          <p className={`mt-1 truncate text-xs font-medium ${subtitleClass}`}>{subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {connected && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShufflePlay();
              }}
              title="随机播放我喜欢的音乐"
              aria-label="随机播放我喜欢的音乐"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white/90 ring-1 ring-white/15 backdrop-blur-md transition hover:scale-105 hover:bg-white/22 hover:text-white"
            >
              <Shuffle className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            title="顺序播放我喜欢的音乐"
            aria-label="播放我喜欢的音乐"
            className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-lg transition group-hover:scale-105"
          >
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
}

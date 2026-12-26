import { useEffect } from "react";
import { resolveTrackSource } from "@/components/SourceBadge";
import type { NeteaseTrackDto, QqTrackDto } from "@/lib/tauri";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useQqStore } from "@/stores/useQqStore";
import type { MusicTrack } from "@/types/music";

const DEFAULT_GRADIENT = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

/**
 * Single source of truth playback hook backed 100% by the pure-Rust PlayerController.
 * No frontend demo/mock playback timeline exists.
 */
export function useUnifiedPlayback() {
  const rustSnap = usePlayerStore((s) => s.snapshot);
  const rustEnergy = usePlayerStore((s) => s.energy);
  const rustTogglePlay = usePlayerStore((s) => s.togglePlay);
  const rustNext = usePlayerStore((s) => s.nextTrack);
  const rustPrev = usePlayerStore((s) => s.prevTrack);
  const rustSeek = usePlayerStore((s) => s.seek);
  const rustSetVolume = usePlayerStore((s) => s.setVolume);
  const rustSetCrossfade = usePlayerStore((s) => s.setCrossfade);
  const rustSetPlayMode = usePlayerStore((s) => s.setPlayMode);
  const rustCycleMode = usePlayerStore((s) => s.cyclePlayMode);
  const rustPlayIndex = usePlayerStore((s) => s.playIndex);
  const rustPlayNeteaseQueue = usePlayerStore((s) => s.playNeteaseQueue);
  const rustPlayQqQueue = usePlayerStore((s) => s.playQqQueue);
  const rustPlayPersonalFm = usePlayerStore((s) => s.playPersonalFm);
  const rustFmTrashCurrent = usePlayerStore((s) => s.fmTrashCurrent);
  const rustSetSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const localCoverCache = usePlayerStore((s) => s.localCoverCache);
  const loadLocalCover = usePlayerStore((s) => s.loadLocalCover);
  const rustPlayNextNetease = usePlayerStore((s) => s.playNextNetease);
  const rustPlayNextQq = usePlayerStore((s) => s.playNextQq);
  const rustEnqueueNetease = usePlayerStore((s) => s.enqueueNetease);
  const rustEnqueueQq = usePlayerStore((s) => s.enqueueQq);
  const rustRemoveFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const rustMoveQueueItem = usePlayerStore((s) => s.moveQueueItem);
  const rustClearQueue = usePlayerStore((s) => s.clearQueue);
  const rustToggleLike = usePlayerStore((s) => s.toggleLike);
  const rustPickFiles = usePlayerStore((s) => s.pickAndAddFiles);
  const rustEnterStealth = usePlayerStore((s) => s.enterStealthMode);

  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const ncmLyricsCache = useNeteaseStore((s) => s.lyricsCache);
  const ncmLoadLyric = useNeteaseStore((s) => s.loadLyric);

  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const qqToggleLike = useQqStore((s) => s.toggleLikeQq);
  const qqLyricsCache = useQqStore((s) => s.lyricsCache);
  const qqLoadLyric = useQqStore((s) => s.loadLyric);

  const usingRust = rustSnap.currentTrack !== null;
  const activeSource = rustSnap.currentTrack
    ? resolveTrackSource(
        rustSnap.currentTrack.source,
        rustSnap.currentTrack.neteaseId,
        rustSnap.currentTrack.qqMid,
      )
    : null;
  const activeNcmId =
    activeSource === "netease" ? (rustSnap.currentTrack?.neteaseId ?? null) : null;
  const activeQqMid = activeSource === "qq" ? (rustSnap.currentTrack?.qqMid ?? null) : null;
  const activeQqSongId = activeSource === "qq" ? (rustSnap.currentTrack?.qqSongId ?? 0) : 0;
  const activeTitle = rustSnap.currentTrack?.title ?? "";
  const activeLocalPath = activeSource === "local" ? (rustSnap.currentTrack?.path ?? null) : null;

  // Auto-fetch real bilingual lyrics whenever a NetEase track becomes active
  useEffect(() => {
    if (activeNcmId && !ncmLyricsCache[activeNcmId]) {
      void ncmLoadLyric(activeNcmId);
    }
  }, [activeNcmId, ncmLyricsCache, ncmLoadLyric]);

  // Auto-fetch real bilingual lyrics whenever a QQ Music track becomes active
  useEffect(() => {
    if (activeQqMid && !qqLyricsCache[activeQqMid]) {
      void qqLoadLyric(activeQqSongId, activeQqMid, activeTitle);
    }
  }, [activeQqMid, activeQqSongId, activeTitle, qqLyricsCache, qqLoadLyric]);

  // Lazily extract embedded album cover for active local audio file
  useEffect(() => {
    if (activeLocalPath && !(activeLocalPath in localCoverCache)) {
      void loadLocalCover(activeLocalPath);
    }
  }, [activeLocalPath, localCoverCache, loadLocalCover]);

  const resolvedCoverUrl =
    rustSnap.currentTrack?.coverUrl ||
    (activeLocalPath ? (localCoverCache[activeLocalPath] ?? undefined) : undefined);

  const resolvedLyrics = activeNcmId
    ? ncmLyricsCache[activeNcmId]?.map((l) => ({
        time: l.time,
        text: l.text,
        subText: l.subText ?? undefined,
      }))
    : activeQqMid
      ? qqLyricsCache[activeQqMid]?.map((l) => ({
          time: l.time,
          text: l.text,
          subText: l.subText ?? undefined,
        }))
      : undefined;

  const currentTrack: MusicTrack | null = rustSnap.currentTrack
    ? {
        id: rustSnap.currentTrack.id,
        source: activeSource ?? "local",
        title: rustSnap.currentTrack.title,
        artist: rustSnap.currentTrack.artist,
        artists: rustSnap.currentTrack.artists,
        album: rustSnap.currentTrack.album || "本地音频",
        albumId: rustSnap.currentTrack.albumId || undefined,
        coverUrl: resolvedCoverUrl || undefined,
        durationSecs: rustSnap.durationSecs || rustSnap.currentTrack.durationSecs,
        coverGradient: DEFAULT_GRADIENT,
        coverAccent: "#5eead4",
        palette: {
          primary: "#2dd4bf",
          secondary: "#38bdf8",
          accent: "#818cf8",
        },
        qualityTag: (rustSnap.currentTrack.qualityTag as MusicTrack["qualityTag"]) || "LOCAL",
        sampleRate: rustSnap.currentTrack.sampleRate,
        localPath: rustSnap.currentTrack.path || undefined,
        neteaseId: rustSnap.currentTrack.neteaseId ?? undefined,
        qqMid: rustSnap.currentTrack.qqMid ?? undefined,
        qqSongId: rustSnap.currentTrack.qqSongId ?? undefined,
        qqAlbumMid: rustSnap.currentTrack.qqAlbumMid ?? undefined,
        qqSingers: rustSnap.currentTrack.qqSingers ?? undefined,
        isTrial: rustSnap.currentTrack.isTrial,
        lyrics: resolvedLyrics,
      }
    : null;

  const isLiked = currentTrack
    ? currentTrack.neteaseId
      ? ncmLikedIds.includes(currentTrack.neteaseId)
      : currentTrack.qqMid
        ? qqLikedMids.includes(currentTrack.qqMid)
        : Boolean(rustSnap.currentTrack?.liked)
    : false;

  const playNeteaseTracks = (
    tracks: NeteaseTrackDto[],
    startIndex: number,
    sourceId?: number | null,
  ) => {
    void rustPlayNeteaseQueue(tracks, startIndex, sourceId);
  };

  const playQqTracks = (tracks: QqTrackDto[], startIndex: number) => {
    void rustPlayQqQueue(tracks, startIndex);
  };

  const playPersonalFm = (tracks: NeteaseTrackDto[], startIndex: number) => {
    void rustPlayPersonalFm(tracks, startIndex);
  };

  const playNextNetease = (track: NeteaseTrackDto, sourceId?: number | null) => {
    void rustPlayNextNetease(track, sourceId);
  };

  const playNextQq = (track: QqTrackDto) => {
    void rustPlayNextQq(track);
  };

  const enqueueNetease = (track: NeteaseTrackDto, sourceId?: number | null) => {
    void rustEnqueueNetease(track, sourceId);
  };

  const enqueueQq = (track: QqTrackDto) => {
    void rustEnqueueQq(track);
  };

  const playTrack = (track: MusicTrack) => {
    const idx = rustSnap.queue.findIndex((q) => q.id === track.id);
    if (idx >= 0) {
      void rustPlayIndex(idx);
    }
  };

  const toggleCurrentLike = () => {
    if (!currentTrack) return;
    if (currentTrack.neteaseId) {
      void ncmToggleLike(currentTrack.neteaseId);
    } else if (currentTrack.qqMid) {
      void qqToggleLike({
        songId: currentTrack.qqSongId ?? 0,
        songMid: currentTrack.qqMid,
        title: currentTrack.title,
      });
    } else {
      void rustToggleLike(currentTrack.id);
    }
  };

  return {
    usingRust,
    currentTrack,
    isPlaying: rustSnap.isPlaying,
    positionSecs: rustSnap.positionSecs,
    durationSecs: Math.max(rustSnap.durationSecs, 0.01),
    isLiked,
    volume: rustSnap.volume,
    crossfadeSecs: rustSnap.crossfadeSecs,
    playMode: rustSnap.playMode,
    energy: rustEnergy,
    stealthCount: rustSnap.stealthCount,
    scrobbleStatus: rustSnap.scrobbleStatus,
    sleepTimerMode: rustSnap.sleepTimerMode,
    sleepTimerRemainingSecs: rustSnap.sleepTimerRemainingSecs,
    isPersonalFm: rustSnap.isPersonalFm,
    rustQueue: rustSnap.queue,
    rustCurrentIndex: rustSnap.currentIndex,
    playTrack,
    playNeteaseTracks,
    playQqTracks,
    playPersonalFm,
    fmTrashCurrent: rustFmTrashCurrent,
    setSleepTimer: rustSetSleepTimer,
    playNextNetease,
    playNextQq,
    enqueueNetease,
    enqueueQq,
    removeFromQueue: rustRemoveFromQueue,
    moveQueueItem: rustMoveQueueItem,
    clearQueue: rustClearQueue,
    playRustIndex: rustPlayIndex,
    togglePlay: () => {
      if (rustSnap.queue.length > 0) {
        void rustTogglePlay();
      }
    },
    next: () => {
      if (rustSnap.queue.length > 0) {
        void rustNext();
      }
    },
    prev: () => {
      if (rustSnap.queue.length > 0) {
        void rustPrev();
      }
    },
    seek: (secs: number) => {
      if (rustSnap.currentTrack) {
        void rustSeek(secs);
      }
    },
    setVolume: rustSetVolume,
    setCrossfade: rustSetCrossfade,
    setPlayMode: rustSetPlayMode,
    cyclePlayMode: rustCycleMode,
    toggleCurrentLike,
    pickLocalFiles: rustPickFiles,
    enterStealthMode: rustEnterStealth,
  };
}

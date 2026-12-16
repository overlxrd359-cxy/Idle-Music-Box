import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import type { NeteaseTrackDto } from "@/lib/tauri";
import type { MusicTrack } from "@/types/music";

const LOCAL_GRADIENT =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function useUnifiedPlayback() {
  const rustSnap = usePlayerStore((s) => s.snapshot);
  const rustEnergy = usePlayerStore((s) => s.energy);
  const rustError = usePlayerStore((s) => s.error);
  const rustTogglePlay = usePlayerStore((s) => s.togglePlay);
  const rustNext = usePlayerStore((s) => s.nextTrack);
  const rustPrev = usePlayerStore((s) => s.prevTrack);
  const rustSeek = usePlayerStore((s) => s.seek);
  const rustSetVolume = usePlayerStore((s) => s.setVolume);
  const rustSetCrossfade = usePlayerStore((s) => s.setCrossfade);
  const rustCycleMode = usePlayerStore((s) => s.cyclePlayMode);
  const rustPlayIndex = usePlayerStore((s) => s.playIndex);
  const rustPlayNeteaseQueue = usePlayerStore((s) => s.playNeteaseQueue);
  const rustPlayNextNetease = usePlayerStore((s) => s.playNextNetease);
  const rustEnqueueNetease = usePlayerStore((s) => s.enqueueNetease);
  const rustRemoveFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const rustClearQueue = usePlayerStore((s) => s.clearQueue);
  const rustToggleLike = usePlayerStore((s) => s.toggleLike);
  const rustPickFiles = usePlayerStore((s) => s.pickAndAddFiles);
  const rustEnterStealth = usePlayerStore((s) => s.enterStealthMode);

  const app = useAppStore();
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const ncmLyricsCache = useNeteaseStore((s) => s.lyricsCache);
  const ncmLoadLyric = useNeteaseStore((s) => s.loadLyric);

  const usingRust =
    rustSnap.currentTrack !== null && (rustSnap.isPlaying || !app.demoIsPlaying);

  const activeNcmId = usingRust ? rustSnap.currentTrack?.neteaseId ?? null : null;

  // Auto-fetch real bilingual lyrics whenever a NetEase track becomes active
  useEffect(() => {
    if (activeNcmId && !ncmLyricsCache[activeNcmId]) {
      void ncmLoadLyric(activeNcmId);
    }
  }, [activeNcmId, ncmLyricsCache, ncmLoadLyric]);

  const currentTrack: MusicTrack | null =
    usingRust && rustSnap.currentTrack
      ? {
          id: rustSnap.currentTrack.id,
          title: rustSnap.currentTrack.title,
          artist: rustSnap.currentTrack.artist,
          artists: rustSnap.currentTrack.artists,
          album: rustSnap.currentTrack.album || "本地音频",
          albumId: rustSnap.currentTrack.albumId || undefined,
          coverUrl: rustSnap.currentTrack.coverUrl || undefined,
          durationSecs:
            rustSnap.durationSecs || rustSnap.currentTrack.durationSecs,
          coverGradient: LOCAL_GRADIENT,
          coverAccent: "#5eead4",
          palette: {
            primary: "#2dd4bf",
            secondary: "#38bdf8",
            accent: "#818cf8",
          },
          qualityTag:
            (rustSnap.currentTrack.qualityTag as MusicTrack["qualityTag"]) ||
            "LOCAL",
          sampleRate: rustSnap.currentTrack.sampleRate,
          localPath: rustSnap.currentTrack.path || undefined,
          neteaseId: rustSnap.currentTrack.neteaseId ?? undefined,
          isTrial: rustSnap.currentTrack.isTrial,
          lyrics: activeNcmId
            ? ncmLyricsCache[activeNcmId]?.map((l) => ({
                time: l.time,
                text: l.text,
                subText: l.subText ?? undefined,
              }))
            : undefined,
        }
      : app.tracks.find((t) => t.id === app.demoTrackId) ??
        app.tracks[0] ??
        null;

  const isPlaying = usingRust ? rustSnap.isPlaying : app.demoIsPlaying;
  const positionSecs = usingRust ? rustSnap.positionSecs : app.demoPositionSecs;
  const durationSecs = usingRust
    ? Math.max(rustSnap.durationSecs, 0.01)
    : Math.max(currentTrack?.durationSecs ?? 1, 0.01);

  const isLiked = currentTrack
    ? currentTrack.neteaseId
      ? ncmLikedIds.includes(currentTrack.neteaseId)
      : usingRust
        ? Boolean(rustSnap.currentTrack?.liked)
        : app.likedIds.includes(currentTrack.id)
    : false;

  const playNeteaseTracks = (
    tracks: NeteaseTrackDto[],
    startIndex: number,
    sourceId?: number | null,
  ) => {
    app.clearDemoActive();
    void rustPlayNeteaseQueue(tracks, startIndex, sourceId);
  };

  const playNextNetease = (track: NeteaseTrackDto, sourceId?: number | null) => {
    app.clearDemoActive();
    void rustPlayNextNetease(track, sourceId);
  };

  const enqueueNetease = (track: NeteaseTrackDto, sourceId?: number | null) => {
    app.clearDemoActive();
    void rustEnqueueNetease(track, sourceId);
  };

  const playTrack = (track: MusicTrack, queueIds?: string[]) => {
    if (track.localPath || track.neteaseId) {
      const idx = rustSnap.queue.findIndex((q) => q.id === track.id);
      if (idx >= 0) {
        app.clearDemoActive();
        void rustPlayIndex(idx);
        return;
      }
    }
    if (rustSnap.isPlaying) {
      void rustTogglePlay();
    }
    app.playDemoTrack(track.id, queueIds);
  };

  const togglePlay = () => {
    if (usingRust) {
      void rustTogglePlay();
    } else {
      app.toggleDemoPlay();
    }
  };

  const next = () => {
    if (usingRust) {
      void rustNext();
    } else {
      app.nextDemoTrack();
    }
  };

  const prev = () => {
    if (usingRust) {
      void rustPrev();
    } else {
      app.prevDemoTrack();
    }
  };

  const seek = (secs: number) => {
    if (usingRust) {
      void rustSeek(secs);
    } else {
      app.seekDemo(secs);
    }
  };

  const toggleCurrentLike = () => {
    if (!currentTrack) return;
    if (currentTrack.neteaseId) {
      void ncmToggleLike(currentTrack.neteaseId);
    } else if (usingRust) {
      void rustToggleLike(currentTrack.id);
    } else {
      app.toggleLikeTrack(currentTrack.id);
    }
  };

  return {
    usingRust,
    currentTrack,
    isPlaying,
    positionSecs,
    durationSecs,
    isLiked,
    volume: rustSnap.volume,
    crossfadeSecs: rustSnap.crossfadeSecs,
    playMode: rustSnap.playMode,
    energy: rustEnergy,
    error: rustError,
    stealthCount: rustSnap.stealthCount,
    scrobbleStatus: rustSnap.scrobbleStatus,
    rustQueue: rustSnap.queue,
    rustCurrentIndex: rustSnap.currentIndex,
    playTrack,
    playNeteaseTracks,
    playNextNetease,
    enqueueNetease,
    removeFromQueue: rustRemoveFromQueue,
    clearQueue: rustClearQueue,
    playRustIndex: rustPlayIndex,
    togglePlay,
    next,
    prev,
    seek,
    setVolume: rustSetVolume,
    setCrossfade: rustSetCrossfade,
    cyclePlayMode: rustCycleMode,
    toggleCurrentLike,
    pickLocalFiles: async () => {
      app.clearDemoActive();
      await rustPickFiles();
    },
    enterStealthMode: rustEnterStealth,
  };
}

import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import type { MusicTrack } from "@/types/music";

const LOCAL_GRADIENT =
  "linear-gradient(135deg, #1e1b4b 0%, #4f46e5 50%, #06b6d4 100%)";

export function useUnifiedPlayback() {
  const rustSnap = usePlayerStore((s) => s.snapshot);
  const rustEnergy = usePlayerStore((s) => s.energy);
  const rustTogglePlay = usePlayerStore((s) => s.togglePlay);
  const rustNext = usePlayerStore((s) => s.nextTrack);
  const rustPrev = usePlayerStore((s) => s.prevTrack);
  const rustSeek = usePlayerStore((s) => s.seek);
  const rustSetVolume = usePlayerStore((s) => s.setVolume);
  const rustSetCrossfade = usePlayerStore((s) => s.setCrossfade);
  const rustCycleMode = usePlayerStore((s) => s.cyclePlayMode);
  const rustPlayIndex = usePlayerStore((s) => s.playIndex);
  const rustToggleLike = usePlayerStore((s) => s.toggleLike);
  const rustPickFiles = usePlayerStore((s) => s.pickAndAddFiles);
  const rustEnterStealth = usePlayerStore((s) => s.enterStealthMode);

  const app = useAppStore();

  // If Rust engine has loaded local tracks and either is playing or demo isn't actively overriding
  const usingRust =
    rustSnap.currentTrack !== null && (rustSnap.isPlaying || !app.demoIsPlaying);

  const currentTrack: MusicTrack | null = usingRust && rustSnap.currentTrack
    ? {
        id: rustSnap.currentTrack.id,
        title: rustSnap.currentTrack.title,
        artist: rustSnap.currentTrack.artist,
        album: "本地高解析音频",
        durationSecs: rustSnap.durationSecs || rustSnap.currentTrack.durationSecs,
        coverGradient: LOCAL_GRADIENT,
        coverAccent: "#818cf8",
        palette: { primary: "#6366f1", secondary: "#22d3ee", accent: "#a855f7" },
        qualityTag: "LOCAL",
        sampleRate: rustSnap.currentTrack.sampleRate,
        localPath: rustSnap.currentTrack.path,
      }
    : app.tracks.find((t) => t.id === app.demoTrackId) ?? app.tracks[0] ?? null;

  const isPlaying = usingRust ? rustSnap.isPlaying : app.demoIsPlaying;
  const positionSecs = usingRust ? rustSnap.positionSecs : app.demoPositionSecs;
  const durationSecs = usingRust
    ? Math.max(rustSnap.durationSecs, 0.01)
    : Math.max(currentTrack?.durationSecs ?? 1, 0.01);

  const isLiked = currentTrack
    ? usingRust
      ? Boolean(rustSnap.currentTrack?.liked)
      : app.likedIds.includes(currentTrack.id)
    : false;

  const playTrack = (track: MusicTrack, queueIds?: string[]) => {
    if (track.localPath) {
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
    if (usingRust) {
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
    stealthCount: rustSnap.stealthCount,
    rustQueue: rustSnap.queue,
    playTrack,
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

import { listen } from "@tauri-apps/api/event";
import { create } from "zustand";
import { parseAppError } from "@/lib/errors";
import { isTauriEnv, type NeteaseTrackDto, playerApi, type QqTrackDto } from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";
import type {
  AudioEnergy,
  PlayerProgressTick,
  PlayerSnapshot,
  PlayMode,
  ScrobbleStatus,
  SleepTimerMode,
} from "@/types/player";

interface PlayerStore {
  snapshot: PlayerSnapshot;
  energy: AudioEnergy;
  error: string | null;
  hydrated: boolean;
  localCoverCache: Record<string, string | null>;
  init: () => Promise<() => void>;
  pickAndAddFiles: () => Promise<void>;
  playNeteaseQueue: (
    tracks: NeteaseTrackDto[],
    startIndex: number,
    sourceId?: number | null,
  ) => Promise<void>;
  playQqQueue: (tracks: QqTrackDto[], startIndex: number) => Promise<void>;
  playPersonalFm: (tracks: NeteaseTrackDto[], startIndex: number) => Promise<void>;
  fmTrashCurrent: () => Promise<void>;
  setSleepTimer: (mode: SleepTimerMode, minutes?: number | null) => Promise<void>;
  loadLocalCover: (path: string) => Promise<void>;
  playNextNetease: (track: NeteaseTrackDto, sourceId?: number | null) => Promise<void>;
  playNextQq: (track: QqTrackDto) => Promise<void>;
  enqueueNetease: (track: NeteaseTrackDto, sourceId?: number | null) => Promise<void>;
  enqueueQq: (track: QqTrackDto) => Promise<void>;
  removeFromQueue: (index: number) => Promise<void>;
  playIndex: (index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (seconds: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  setCrossfade: (seconds: number) => Promise<void>;
  cyclePlayMode: () => Promise<void>;
  toggleLike: (trackId: string) => Promise<void>;
  clearQueue: () => Promise<void>;
  enterStealthMode: () => Promise<void>;
}

const DEFAULT_SNAPSHOT: PlayerSnapshot = {
  queue: [],
  currentIndex: null,
  currentTrack: null,
  isPlaying: false,
  positionSecs: 0,
  durationSecs: 0,
  volume: 0.8,
  crossfadeSecs: 3.0,
  playMode: "repeatAll",
  stealthCount: 0,
  scrobbleStatus: {
    syncedCount: 0,
    syncedSecs: 0,
    lastTrackTitle: null,
    lastSyncedAtMs: null,
  },
  sleepTimerMode: "off",
  sleepTimerRemainingSecs: null,
  isPersonalFm: false,
};

const MODE_ORDER: PlayMode[] = ["repeatAll", "sequence", "repeatOne", "shuffle"];

// Lightweight trailing-edge throttler for 0ms optimistic slider dragging
let pendingVolume: number | null = null;
let volumeTimer: ReturnType<typeof setTimeout> | null = null;
let lastVolumeSentAt = 0;

let pendingCrossfade: number | null = null;
let crossfadeTimer: ReturnType<typeof setTimeout> | null = null;
let lastCrossfadeSentAt = 0;

const SLIDER_IPC_THROTTLE_MS = 25;

function flushVolumeIpc(value: number) {
  lastVolumeSentAt = Date.now();
  pendingVolume = null;
  if (isTauriEnv()) {
    void playerApi.setVolume(value).catch((err) => {
      console.warn("Failed to sync volume IPC:", parseAppError(err).message);
    });
  }
}

function flushCrossfadeIpc(value: number) {
  lastCrossfadeSentAt = Date.now();
  pendingCrossfade = null;
  if (isTauriEnv()) {
    void playerApi.setCrossfade(value).catch((err) => {
      console.warn("Failed to sync crossfade IPC:", parseAppError(err).message);
    });
  }
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  snapshot: DEFAULT_SNAPSHOT,
  energy: { bass: 0, rms: 0, peak: 0 },
  error: null,
  hydrated: false,
  localCoverCache: {},

  init: async () => {
    if (!isTauriEnv()) {
      set({ hydrated: true });
      return () => {};
    }

    try {
      const snap = await playerApi.getState();
      set({ snapshot: snap, hydrated: true });
    } catch (err) {
      const msg = parseAppError(err).message;
      set({ error: msg, hydrated: true });
      useToastStore.getState().showToast(`播放器初始化失败：${msg}`, "error", 4200);
    }

    const unlistenState = await listen<PlayerSnapshot>("player://state", (e) => {
      set({ snapshot: e.payload });
    });
    const unlistenTick = await listen<PlayerProgressTick>("player://tick", (e) => {
      set((s) => ({
        snapshot: {
          ...s.snapshot,
          isPlaying: e.payload.isPlaying,
          positionSecs: e.payload.positionSecs,
          durationSecs: e.payload.durationSecs,
          sleepTimerMode: e.payload.sleepTimerMode,
          sleepTimerRemainingSecs: e.payload.sleepTimerRemainingSecs,
        },
      }));
    });
    const unlistenEnergy = await listen<AudioEnergy>("player://energy", (e) => {
      set({ energy: e.payload });
    });
    const unlistenError = await listen<string>("player://error", (e) => {
      set({ error: e.payload });
      useToastStore.getState().showToast(e.payload, "error", 3800);
    });
    const unlistenNotice = await listen<string>("player://notice", (e) => {
      useToastStore.getState().showToast(e.payload, "info", 3200);
    });
    const unlistenScrobble = await listen<ScrobbleStatus>("player://scrobble", (e) => {
      set((s) => ({
        snapshot: { ...s.snapshot, scrobbleStatus: e.payload },
      }));
    });

    return () => {
      unlistenState();
      unlistenTick();
      unlistenEnergy();
      unlistenError();
      unlistenNotice();
      unlistenScrobble();
    };
  },

  pickAndAddFiles: async () => {
    const paths = await playerApi.pickLocalAudioFiles();
    if (paths.length === 0) return;
    const snap = await playerApi.addLocalFiles(paths);
    set({ snapshot: snap, error: null });
  },

  playNeteaseQueue: async (tracks, startIndex, sourceId) => {
    if (!isTauriEnv() || tracks.length === 0) return;
    const snap = await playerApi.playNeteaseQueue(tracks, startIndex, sourceId);
    set({ snapshot: snap, error: null });
  },

  playQqQueue: async (tracks, startIndex) => {
    if (!isTauriEnv() || tracks.length === 0) return;
    const snap = await playerApi.playQqQueue(tracks, startIndex);
    set({ snapshot: snap, error: null });
  },

  playPersonalFm: async (tracks, startIndex) => {
    if (!isTauriEnv() || tracks.length === 0) return;
    const snap = await playerApi.playPersonalFm(tracks, startIndex);
    set({ snapshot: snap, error: null });
  },

  fmTrashCurrent: async () => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.fmTrashCurrent();
    set({ snapshot: snap, error: null });
    useToastStore.getState().showToast("已移入私人 FM 垃圾桶并切下一首", "info");
  },

  setSleepTimer: async (mode, minutes) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.setSleepTimer(mode, minutes ?? null);
    set({ snapshot: snap });
    if (mode === "off") {
      useToastStore.getState().showToast("已关闭睡眠定时器", "info");
    } else if (mode === "afterTrack") {
      useToastStore.getState().showToast("已设置：播完本曲后自动暂停", "success");
    } else if (minutes) {
      useToastStore.getState().showToast(`已开启睡眠定时器：${minutes} 分钟后淡出暂停`, "success");
    }
  },

  loadLocalCover: async (path) => {
    if (!isTauriEnv() || !path) return;
    if (path in get().localCoverCache) return;
    // Mark in-flight with null to prevent duplicate probes
    set((s) => ({
      localCoverCache: { ...s.localCoverCache, [path]: null },
    }));
    try {
      const dataUrl = await playerApi.getLocalTrackCover(path);
      set((s) => ({
        localCoverCache: { ...s.localCoverCache, [path]: dataUrl },
      }));
    } catch {
      // ignore cover decode failures cleanly
    }
  },

  playNextNetease: async (track, sourceId) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.playNextNetease(track, sourceId);
    set({ snapshot: snap, error: null });
  },

  playNextQq: async (track) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.playNextQq(track);
    set({ snapshot: snap, error: null });
  },

  enqueueNetease: async (track, sourceId) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.enqueueNetease(track, sourceId);
    set({ snapshot: snap, error: null });
  },

  enqueueQq: async (track) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.enqueueQq(track);
    set({ snapshot: snap, error: null });
  },

  removeFromQueue: async (index) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.removeFromQueue(index);
    set({ snapshot: snap });
  },

  playIndex: async (index) => {
    const snap = await playerApi.playIndex(index);
    set({ snapshot: snap, error: null });
  },

  togglePlay: async () => {
    const snap = await playerApi.togglePlay();
    set({ snapshot: snap });
  },

  nextTrack: async () => {
    const snap = await playerApi.nextTrack();
    set({ snapshot: snap });
  },

  prevTrack: async () => {
    const snap = await playerApi.prevTrack();
    set({ snapshot: snap });
  },

  seek: async (seconds) => {
    const snap = await playerApi.seekTrack(seconds);
    set({ snapshot: snap });
  },

  setVolume: async (volume) => {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0.8));
    // Optimistic local state update: 0ms slider response with zero queue cloning
    set((s) => ({
      snapshot: { ...s.snapshot, volume: clamped },
    }));

    if (!isTauriEnv()) return;

    const elapsed = Date.now() - lastVolumeSentAt;
    if (elapsed >= SLIDER_IPC_THROTTLE_MS) {
      if (volumeTimer !== null) {
        clearTimeout(volumeTimer);
        volumeTimer = null;
      }
      flushVolumeIpc(clamped);
    } else {
      pendingVolume = clamped;
      if (volumeTimer === null) {
        volumeTimer = setTimeout(() => {
          volumeTimer = null;
          if (pendingVolume !== null) {
            flushVolumeIpc(pendingVolume);
          }
        }, SLIDER_IPC_THROTTLE_MS - elapsed);
      }
    }
  },

  setCrossfade: async (seconds) => {
    const clamped = Math.min(8, Math.max(0, Number.isFinite(seconds) ? seconds : 3.0));
    set((s) => ({
      snapshot: { ...s.snapshot, crossfadeSecs: clamped },
    }));

    if (!isTauriEnv()) return;

    const elapsed = Date.now() - lastCrossfadeSentAt;
    if (elapsed >= SLIDER_IPC_THROTTLE_MS) {
      if (crossfadeTimer !== null) {
        clearTimeout(crossfadeTimer);
        crossfadeTimer = null;
      }
      flushCrossfadeIpc(clamped);
    } else {
      pendingCrossfade = clamped;
      if (crossfadeTimer === null) {
        crossfadeTimer = setTimeout(() => {
          crossfadeTimer = null;
          if (pendingCrossfade !== null) {
            flushCrossfadeIpc(pendingCrossfade);
          }
        }, SLIDER_IPC_THROTTLE_MS - elapsed);
      }
    }
  },

  cyclePlayMode: async () => {
    const cur = get().snapshot.playMode;
    const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
    const snap = await playerApi.setPlayMode(next);
    set({ snapshot: snap });
  },

  toggleLike: async (trackId) => {
    const snap = await playerApi.toggleLike(trackId);
    set({ snapshot: snap });
  },

  clearQueue: async () => {
    const snap = await playerApi.clearQueue();
    set({ snapshot: snap });
  },

  enterStealthMode: async () => {
    if (!isTauriEnv()) return;
    await playerApi.enterStealthMode();
  },
}));

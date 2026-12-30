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
  hydrated: boolean;
  localCoverCache: Record<string, string | null>;
  applySnapshot: (incoming: PlayerSnapshot) => void;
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
  moveQueueItem: (from: number, to: number) => Promise<void>;
  playIndex: (index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (seconds: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  setCrossfade: (seconds: number) => Promise<void>;
  setPlayMode: (mode: PlayMode) => Promise<void>;
  cyclePlayMode: () => Promise<void>;
  toggleLike: (trackId: string) => Promise<void>;
  clearQueue: () => Promise<void>;
  enterStealthMode: () => Promise<void>;
}

const DEFAULT_SNAPSHOT: PlayerSnapshot = {
  revision: 0,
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

const SLIDER_IPC_THROTTLE_MS = 16;

export function sendVolumeIpcThrottled(volume: number) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0.8));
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
}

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

/**
 * Monotonic snapshot guard preventing stale IPC `invoke` replies or delayed
 * `player://state` events from overwriting newer Rust state.
 */
export function shouldAcceptSnapshot(current: PlayerSnapshot, incoming: PlayerSnapshot): boolean {
  const curRev = current.revision ?? 0;
  const nextRev = incoming.revision ?? 0;
  if (nextRev === 0) return true;
  return nextRev >= curRev;
}

export const usePlayerStore = create<PlayerStore>((set, get) => {
  const applySnapshot = (incoming: PlayerSnapshot) => {
    set((s) => (shouldAcceptSnapshot(s.snapshot, incoming) ? { snapshot: incoming } : s));
  };

  return {
    snapshot: DEFAULT_SNAPSHOT,
    energy: { bass: 0, rms: 0, peak: 0 },
    hydrated: false,
    localCoverCache: {},
    applySnapshot,

    init: async () => {
      if (!isTauriEnv()) {
        set({ hydrated: true });
        return () => {};
      }

      try {
        const snap = await playerApi.getState();
        set((s) => ({
          snapshot: shouldAcceptSnapshot(s.snapshot, snap) ? snap : s.snapshot,
          hydrated: true,
        }));
      } catch (err) {
        const msg = parseAppError(err).message;
        set({ hydrated: true });
        useToastStore.getState().showToast(`播放器初始化失败：${msg}`, "error", 4200);
      }

      const unlistenState = await listen<PlayerSnapshot>("player://state", (e) => {
        applySnapshot(e.payload);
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
        // WebGL2 backdrops sample `usePlayerStore.getState().energy` directly inside rAF;
        // mutating in-place avoids 20-30Hz React subscriber storms across the UI tree.
        const cur = get().energy;
        cur.bass = e.payload.bass;
        cur.rms = e.payload.rms;
        cur.peak = e.payload.peak;
      });
      const unlistenError = await listen<string>("player://error", (e) => {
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
      applySnapshot(snap);
    },

    playNeteaseQueue: async (tracks, startIndex, sourceId) => {
      if (!isTauriEnv() || tracks.length === 0) return;
      const snap = await playerApi.playNeteaseQueue(tracks, startIndex, sourceId);
      applySnapshot(snap);
    },

    playQqQueue: async (tracks, startIndex) => {
      if (!isTauriEnv() || tracks.length === 0) return;
      const snap = await playerApi.playQqQueue(tracks, startIndex);
      applySnapshot(snap);
    },

    playPersonalFm: async (tracks, startIndex) => {
      if (!isTauriEnv() || tracks.length === 0) return;
      const snap = await playerApi.playPersonalFm(tracks, startIndex);
      applySnapshot(snap);
    },

    fmTrashCurrent: async () => {
      if (!isTauriEnv()) return;
      const snap = await playerApi.fmTrashCurrent();
      applySnapshot(snap);
      useToastStore.getState().showToast("已移入私人 FM 垃圾桶并切下一首", "info");
    },

    setSleepTimer: async (mode, minutes) => {
      if (!isTauriEnv()) return;
      const snap = await playerApi.setSleepTimer(mode, minutes ?? null);
      applySnapshot(snap);
      if (mode === "off") {
        useToastStore.getState().showToast("已关闭睡眠定时器", "info");
      } else if (mode === "afterTrack") {
        useToastStore.getState().showToast("已设置：播完本曲后自动暂停", "success");
      } else if (minutes) {
        useToastStore
          .getState()
          .showToast(`已开启睡眠定时器：${minutes} 分钟后淡出暂停`, "success");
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
      applySnapshot(snap);
    },

    playNextQq: async (track) => {
      if (!isTauriEnv()) return;
      const snap = await playerApi.playNextQq(track);
      applySnapshot(snap);
    },

    enqueueNetease: async (track, sourceId) => {
      if (!isTauriEnv()) return;
      const snap = await playerApi.enqueueNetease(track, sourceId);
      applySnapshot(snap);
    },

    enqueueQq: async (track) => {
      if (!isTauriEnv()) return;
      const snap = await playerApi.enqueueQq(track);
      applySnapshot(snap);
    },

    removeFromQueue: async (index) => {
      if (!isTauriEnv()) return;
      const snap = await playerApi.removeFromQueue(index);
      applySnapshot(snap);
    },

    moveQueueItem: async (from, to) => {
      if (from === to) return;
      if (!isTauriEnv()) {
        set((s) => {
          const queue = [...s.snapshot.queue];
          if (from < 0 || to < 0 || from >= queue.length || to >= queue.length) return s;
          const [item] = queue.splice(from, 1);
          queue.splice(to, 0, item);
          let currentIndex = s.snapshot.currentIndex;
          if (currentIndex !== null) {
            if (currentIndex === from) currentIndex = to;
            else if (from < currentIndex && to >= currentIndex) currentIndex -= 1;
            else if (from > currentIndex && to <= currentIndex) currentIndex += 1;
          }
          return { snapshot: { ...s.snapshot, queue, currentIndex } };
        });
        return;
      }
      const snap = await playerApi.moveQueueItem(from, to);
      applySnapshot(snap);
    },

    playIndex: async (index) => {
      const snap = await playerApi.playIndex(index);
      applySnapshot(snap);
    },

    togglePlay: async () => {
      const snap = await playerApi.togglePlay();
      applySnapshot(snap);
    },

    nextTrack: async () => {
      const snap = await playerApi.nextTrack();
      applySnapshot(snap);
    },

    prevTrack: async () => {
      const snap = await playerApi.prevTrack();
      applySnapshot(snap);
    },

    seek: async (seconds) => {
      const snap = await playerApi.seekTrack(seconds);
      applySnapshot(snap);
    },

    setVolume: async (volume) => {
      const clamped = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0.8));
      // Optimistic local state update: 0ms slider response with zero queue cloning
      set((s) => ({
        snapshot: { ...s.snapshot, volume: clamped },
      }));
      sendVolumeIpcThrottled(clamped);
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

    setPlayMode: async (mode) => {
      if (get().snapshot.playMode === mode) return;
      if (!isTauriEnv()) {
        set((s) => ({ snapshot: { ...s.snapshot, playMode: mode } }));
        return;
      }
      try {
        const snap = await playerApi.setPlayMode(mode);
        applySnapshot(snap);
      } catch (err) {
        useToastStore.getState().showToast(parseAppError(err).message, "error", 3600);
      }
    },

    cyclePlayMode: async () => {
      const cur = get().snapshot.playMode;
      const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
      await get().setPlayMode(next);
    },

    toggleLike: async (trackId) => {
      const snap = await playerApi.toggleLike(trackId);
      applySnapshot(snap);
    },

    clearQueue: async () => {
      const snap = await playerApi.clearQueue();
      applySnapshot(snap);
    },

    enterStealthMode: async () => {
      if (!isTauriEnv()) return;
      await playerApi.enterStealthMode();
    },
  };
});

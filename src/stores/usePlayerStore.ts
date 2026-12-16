import { create } from "zustand";
import { listen } from "@tauri-apps/api/event";
import {
  isTauriEnv,
  playerApi,
  type NeteaseTrackDto,
} from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";
import type {
  AudioEnergy,
  PlayerProgressTick,
  PlayerSnapshot,
  PlayMode,
  ScrobbleStatus,
} from "@/types/player";

interface PlayerStore {
  snapshot: PlayerSnapshot;
  energy: AudioEnergy;
  error: string | null;
  hydrated: boolean;
  init: () => Promise<() => void>;
  pickAndAddFiles: () => Promise<void>;
  playNeteaseQueue: (
    tracks: NeteaseTrackDto[],
    startIndex: number,
    sourceId?: number | null,
  ) => Promise<void>;
  playNextNetease: (
    track: NeteaseTrackDto,
    sourceId?: number | null,
  ) => Promise<void>;
  enqueueNetease: (
    track: NeteaseTrackDto,
    sourceId?: number | null,
  ) => Promise<void>;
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
};

const MODE_ORDER: PlayMode[] = ["repeatAll", "sequence", "repeatOne", "shuffle"];

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  snapshot: DEFAULT_SNAPSHOT,
  energy: { bass: 0, rms: 0, peak: 0 },
  error: null,
  hydrated: false,

  init: async () => {
    if (!isTauriEnv()) {
      set({ hydrated: true });
      return () => {};
    }

    try {
      const snap = await playerApi.getState();
      set({ snapshot: snap, hydrated: true });
    } catch (err) {
      set({ error: String(err), hydrated: true });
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
    const unlistenScrobble = await listen<ScrobbleStatus>(
      "player://scrobble",
      (e) => {
        set((s) => ({
          snapshot: { ...s.snapshot, scrobbleStatus: e.payload },
        }));
      },
    );

    return () => {
      unlistenState();
      unlistenTick();
      unlistenEnergy();
      unlistenError();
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

  playNextNetease: async (track, sourceId) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.playNextNetease(track, sourceId);
    set({ snapshot: snap, error: null });
  },

  enqueueNetease: async (track, sourceId) => {
    if (!isTauriEnv()) return;
    const snap = await playerApi.enqueueNetease(track, sourceId);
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
    const snap = await playerApi.setVolume(volume);
    set({ snapshot: snap });
  },

  setCrossfade: async (seconds) => {
    const snap = await playerApi.setCrossfade(seconds);
    set({ snapshot: snap });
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

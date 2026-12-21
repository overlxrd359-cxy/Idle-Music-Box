import { create } from "zustand";
import { listen } from "@tauri-apps/api/event";
import {
  isTauriEnv,
  listenTogetherApi,
  type ListenTogetherStateDto,
} from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";
import { parseAppError } from "@/lib/errors";

const DEFAULT_LT_STATE: ListenTogetherStateDto = {
  inRoom: false,
  roomId: null,
  creatorId: null,
  inviterId: null,
  status: "IDLE",
  shareUrl: null,
  members: [],
  lastSyncAtMs: null,
  lastError: null,
};

interface ListenTogetherStore {
  state: ListenTogetherStateDto;
  isModalOpen: boolean;
  busy: boolean;
  setModalOpen: (open: boolean) => void;
  init: () => Promise<() => void>;
  createRoom: () => Promise<void>;
  joinRoom: (inviteInput: string) => Promise<void>;
  attachExisting: () => Promise<void>;
  leaveRoom: () => Promise<void>;
}

export const useListenTogetherStore = create<ListenTogetherStore>((set) => ({
  state: DEFAULT_LT_STATE,
  isModalOpen: false,
  busy: false,

  setModalOpen: (open) => set({ isModalOpen: open }),

  init: async () => {
    if (!isTauriEnv()) return () => {};
    try {
      const snap = await listenTogetherApi.getState();
      set({ state: snap });
    } catch {
      // ignore
    }

    const unlisten = await listen<ListenTogetherStateDto>(
      "listen-together://state",
      (e) => {
        set({ state: e.payload });
      },
    );
    return () => unlisten();
  },

  createRoom: async () => {
    if (!isTauriEnv()) return;
    set({ busy: true });
    try {
      const snap = await listenTogetherApi.createRoom();
      set({ state: snap });
      useToastStore.getState().showToast("一起听房间已创建，可复制链接邀请好友", "success");
    } catch (err) {
      useToastStore
        .getState()
        .showToast(parseAppError(err).message, "error", 4200);
    } finally {
      set({ busy: false });
    }
  },

  joinRoom: async (inviteInput) => {
    if (!isTauriEnv()) return;
    const trimmed = inviteInput.trim();
    if (!trimmed) {
      useToastStore.getState().showToast("请先粘贴好友的邀请链接或房间号", "info");
      return;
    }
    set({ busy: true });
    try {
      const snap = await listenTogetherApi.joinRoom(trimmed);
      set({ state: snap });
      useToastStore.getState().showToast("已成功加入一起听房间", "success");
    } catch (err) {
      useToastStore
        .getState()
        .showToast(parseAppError(err).message, "error", 4200);
    } finally {
      set({ busy: false });
    }
  },

  attachExisting: async () => {
    if (!isTauriEnv()) return;
    set({ busy: true });
    try {
      const snap = await listenTogetherApi.attachExisting();
      set({ state: snap });
      useToastStore.getState().showToast("已同步你账号当前的一起听房间", "success");
    } catch (err) {
      useToastStore
        .getState()
        .showToast(parseAppError(err).message, "error", 3800);
    } finally {
      set({ busy: false });
    }
  },

  leaveRoom: async () => {
    if (!isTauriEnv()) return;
    set({ busy: true });
    try {
      const snap = await listenTogetherApi.leaveRoom();
      set({ state: snap });
      useToastStore.getState().showToast("已退出一起听房间", "info");
    } catch (err) {
      useToastStore.getState().showToast(parseAppError(err).message, "error");
    } finally {
      set({ busy: false });
    }
  },
}));

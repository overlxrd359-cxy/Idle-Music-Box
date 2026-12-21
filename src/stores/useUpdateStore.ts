import { create } from "zustand";
import { parseAppError } from "@/lib/errors";
import { isTauriEnv, type UpdateCheckResultDto, updaterApi } from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";

interface UpdateStore {
  appVersion: string;
  result: UpdateCheckResultDto | null;
  checking: boolean;
  isModalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  loadVersion: () => Promise<void>;
  checkUpdates: (force: boolean) => Promise<void>;
  openDownloadPage: () => Promise<void>;
}

export const useUpdateStore = create<UpdateStore>((set, get) => ({
  appVersion: "1.3.4",
  result: null,
  checking: false,
  isModalOpen: false,

  setModalOpen: (open) => set({ isModalOpen: open }),

  loadVersion: async () => {
    if (!isTauriEnv()) return;
    try {
      const v = await updaterApi.getAppVersion();
      set({ appVersion: v });
    } catch (err) {
      console.warn("Failed to load app version:", parseAppError(err).message);
    }
  },

  checkUpdates: async (force) => {
    if (!isTauriEnv() || get().checking) return;
    set({ checking: true });
    try {
      const res = await updaterApi.checkForUpdates(force);
      if (!res) return; // auto check disabled or within 24h throttle
      set({ result: res });

      if (res.hasUpdate) {
        set({ isModalOpen: true });
        if (!force) {
          useToastStore
            .getState()
            .showToast(`发现新版本 v${res.latestVersion}，可前往下载更新`, "info", 4200);
        }
      } else if (force) {
        useToastStore.getState().showToast(`当前已是最新版本 (v${res.currentVersion})`, "success");
      }
    } catch (err) {
      if (force) {
        useToastStore.getState().showToast(parseAppError(err).message, "error", 4000);
      }
    } finally {
      set({ checking: false });
    }
  },

  openDownloadPage: async () => {
    const url =
      get().result?.releaseUrl ||
      "https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest";
    if (!isTauriEnv()) {
      window.open(url, "_blank", "noopener");
      return;
    }
    try {
      await updaterApi.openReleasePage(url);
    } catch (err) {
      useToastStore.getState().showToast(parseAppError(err).message, "error");
    }
  },
}));

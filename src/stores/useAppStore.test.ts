import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

describe("useAppStore", () => {
  beforeEach(() => {
    useAppStore.setState({
      activeProvider: "netease",
      activeProviderExplicit: false,
      history: [{ name: "home" }],
      historyIndex: 0,
      visualMode: "full",
      auroraAudioReactive: false,
      themePreset: "aurora",
      audioQuality: "exhigh",
      wallpaperDataUrl: null,
      wallpaperDim: 0.52,
      wallpaperBlur: 8.0,
      wallpaperAccent: null,
      isLyricsOpen: false,
      isQueueOpen: false,
      isWhatsNewOpen: false,
      whatsNewIsUpgrade: false,
    });
  });

  it("defaults auroraAudioReactive to false and toggles cleanly", () => {
    expect(useAppStore.getState().auroraAudioReactive).toBe(false);
    useAppStore.getState().setAuroraAudioReactive(true);
    expect(useAppStore.getState().auroraAudioReactive).toBe(true);
  });

  it("switches theme presets and clamps wallpaper dim & blur", () => {
    const store = useAppStore.getState();
    store.setThemePreset("custom_wallpaper");
    expect(useAppStore.getState().themePreset).toBe("custom_wallpaper");

    store.setWallpaperDim(0.01);
    expect(useAppStore.getState().wallpaperDim).toBeCloseTo(0.15);
    store.setWallpaperDim(1.5);
    expect(useAppStore.getState().wallpaperDim).toBeCloseTo(0.85);

    store.setWallpaperBlur(-5);
    expect(useAppStore.getState().wallpaperBlur).toBe(0);
    store.setWallpaperBlur(100);
    expect(useAppStore.getState().wallpaperBlur).toBe(28);
  });

  it("opens and closes What's New modal with upgrade flag", () => {
    useAppStore.getState().openWhatsNew(true);
    expect(useAppStore.getState().isWhatsNewOpen).toBe(true);
    expect(useAppStore.getState().whatsNewIsUpgrade).toBe(true);

    useAppStore.getState().closeWhatsNew();
    expect(useAppStore.getState().isWhatsNewOpen).toBe(false);
  });

  it("navigates forward and backward across history stack", () => {
    const store = useAppStore.getState();
    expect(store.canGoBack()).toBe(false);
    store.navigate({ name: "explore" });
    store.navigate({ name: "library" });
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "library" });
    expect(useAppStore.getState().canGoBack()).toBe(true);

    useAppStore.getState().goBack();
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "explore" });
    expect(useAppStore.getState().canGoForward()).toBe(true);

    // Navigating from mid-history truncates forward branch
    useAppStore.getState().navigate({ name: "albums" });
    expect(useAppStore.getState().canGoForward()).toBe(false);
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "albums" });
  });

  it("switches activeProvider and redirects NetEase-only routes back to home when switching to QQ", () => {
    useAppStore.getState().navigate({ name: "daily" });
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "daily" });

    useAppStore.getState().setActiveProvider("qq");
    expect(useAppStore.getState().activeProvider).toBe("qq");
    expect(useAppStore.getState().activeProviderExplicit).toBe(true);
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "home" });

    // Shared routes (albums, library) stay in place when switching providers
    useAppStore.getState().navigate({ name: "albums" });
    useAppStore.getState().setActiveProvider("netease");
    expect(useAppStore.getState().activeProvider).toBe("netease");
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "albums" });
  });
});

describe("usePlayerStore optimistic controls", () => {
  it("clamps and optimistically updates volume and crossfade immediately", async () => {
    await usePlayerStore.getState().setVolume(0.42);
    expect(usePlayerStore.getState().snapshot.volume).toBeCloseTo(0.42);

    await usePlayerStore.getState().setVolume(1.8);
    expect(usePlayerStore.getState().snapshot.volume).toBe(1);

    await usePlayerStore.getState().setVolume(-0.5);
    expect(usePlayerStore.getState().snapshot.volume).toBe(0);

    await usePlayerStore.getState().setCrossfade(5.5);
    expect(usePlayerStore.getState().snapshot.crossfadeSecs).toBe(5.5);

    await usePlayerStore.getState().setCrossfade(99);
    expect(usePlayerStore.getState().snapshot.crossfadeSecs).toBe(8);
  });
});

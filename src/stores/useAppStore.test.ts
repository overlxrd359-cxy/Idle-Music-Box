import { beforeEach, describe, expect, it } from "vitest";
import { filterPaletteCommands } from "@/components/CommandPaletteModal";
import { useAppStore } from "@/stores/useAppStore";
import { shouldAcceptSnapshot, usePlayerStore } from "@/stores/usePlayerStore";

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

  it("switches activeProvider, keeps shared routes like daily/albums, and redirects provider-only routes", () => {
    useAppStore.getState().navigate({ name: "artist", artistId: 6452 });
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "artist", artistId: 6452 });

    useAppStore.getState().setActiveProvider("qq");
    expect(useAppStore.getState().activeProvider).toBe("qq");
    expect(useAppStore.getState().activeProviderExplicit).toBe(true);
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "home" });

    // Shared routes (daily, albums, library) stay in place when switching providers
    useAppStore.getState().navigate({ name: "daily" });
    useAppStore.getState().setActiveProvider("netease");
    expect(useAppStore.getState().activeProvider).toBe("netease");
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "daily" });

    useAppStore.getState().setActiveProvider("qq");
    expect(useAppStore.getState().currentRoute()).toEqual({ name: "daily" });
  });

  it("stores playerBarStyle, lyricsStageStyle, and filters command palette entries cleanly", () => {
    useAppStore.getState().setPlayerBarStyle("floating");
    useAppStore.getState().setLyricsStageStyle("vinyl");
    useAppStore.getState().setCommandPaletteOpen(true);

    expect(useAppStore.getState().playerBarStyle).toBe("floating");
    expect(useAppStore.getState().lyricsStageStyle).toBe("vinyl");
    expect(useAppStore.getState().isCommandPaletteOpen).toBe(true);

    const sample = [
      { label: "主题：黑胶暗房", keywords: "vinyl obsidian", group: "视觉主题" },
      { label: "进入潜行模式", keywords: "stealth game", group: "常用操作" },
    ];
    expect(filterPaletteCommands(sample, "")).toHaveLength(2);
    expect(filterPaletteCommands(sample, "vinyl")).toHaveLength(1);
    expect(filterPaletteCommands(sample, "潜行")[0].label).toContain("潜行");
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

  it("drops stale out-of-order snapshots with lower monotonic revision", () => {
    const base = usePlayerStore.getState().snapshot;
    const rev10 = { ...base, revision: 10, currentIndex: 2, isPlaying: true };
    const rev11 = { ...base, revision: 11, currentIndex: 3, isPlaying: false };
    const staleRev9 = { ...base, revision: 9, currentIndex: 0, isPlaying: true };

    expect(shouldAcceptSnapshot(rev10, rev11)).toBe(true);
    expect(shouldAcceptSnapshot(rev11, rev11)).toBe(true);
    expect(shouldAcceptSnapshot(rev11, staleRev9)).toBe(false);

    usePlayerStore.getState().applySnapshot(rev10);
    expect(usePlayerStore.getState().snapshot.revision).toBe(10);
    expect(usePlayerStore.getState().snapshot.currentIndex).toBe(2);

    usePlayerStore.getState().applySnapshot(rev11);
    expect(usePlayerStore.getState().snapshot.revision).toBe(11);
    expect(usePlayerStore.getState().snapshot.currentIndex).toBe(3);

    // Late invoke reply with older revision must NOT roll back newer event state
    usePlayerStore.getState().applySnapshot(staleRev9);
    expect(usePlayerStore.getState().snapshot.revision).toBe(11);
    expect(usePlayerStore.getState().snapshot.currentIndex).toBe(3);
    expect(usePlayerStore.getState().snapshot.isPlaying).toBe(false);
  });
});

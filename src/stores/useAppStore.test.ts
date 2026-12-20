import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

describe("useAppStore", () => {
  beforeEach(() => {
    useAppStore.setState({
      history: [{ name: "home" }],
      historyIndex: 0,
      visualMode: "full",
      auroraAudioReactive: false,
      isLyricsOpen: false,
      isQueueOpen: false,
    });
  });

  it("defaults auroraAudioReactive to false and toggles cleanly", () => {
    expect(useAppStore.getState().auroraAudioReactive).toBe(false);
    useAppStore.getState().setAuroraAudioReactive(true);
    expect(useAppStore.getState().auroraAudioReactive).toBe(true);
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

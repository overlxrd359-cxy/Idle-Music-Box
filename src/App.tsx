import { useEffect } from "react";
import { ArcticAuroraSky } from "@/components/visuals/ArcticAuroraSky";
import { Navbar } from "@/components/Navbar";
import { PlayerBar } from "@/components/PlayerBar";
import { QueueDrawer } from "@/components/QueueDrawer";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import { LyricsStageModal } from "@/components/LyricsStageModal";
import { QrLoginModal } from "@/components/QrLoginModal";
import { HomeView } from "@/views/HomeView";
import { ExploreView } from "@/views/ExploreView";
import { LibraryView } from "@/views/LibraryView";
import { PlaylistDetailView } from "@/views/PlaylistDetailView";
import { SearchView } from "@/views/SearchView";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";

export function App() {
  const initRustPlayer = usePlayerStore((s) => s.init);
  const initNetease = useNeteaseStore((s) => s.initNetease);
  const route = useAppStore((s) => s.currentRoute());
  const visualMode = useAppStore((s) => s.visualMode);
  const setWindowFocused = useAppStore((s) => s.setWindowFocused);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const tickDemo = useAppStore((s) => s.tickDemo);

  // Hydrate Rust audio state & NetEase session immediately on mount / recreate from Stealth Mode
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    initRustPlayer().then((fn) => {
      cleanup = fn;
    });
    void initNetease();
    return () => cleanup?.();
  }, [initRustPlayer, initNetease]);

  // Strict Performance Guard: freeze WebGL2 aurora & meteors to 0fps on blur/hidden
  useEffect(() => {
    const onFocus = () => setWindowFocused(true);
    const onBlur = () => setWindowFocused(false);
    const onVis = () => setWindowFocused(!document.hidden);

    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [setWindowFocused]);

  // Demo playback ticker (Phase 2 curated tracks when no local Rust track is playing)
  useEffect(() => {
    const timer = window.setInterval(() => {
      tickDemo(0.25);
    }, 250);
    return () => window.clearInterval(timer);
  }, [tickDemo]);

  // Esc closes overlays
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLyricsOpen(false);
        setQueueOpen(false);
        openAddToPlaylist(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setLyricsOpen, setQueueOpen, openAddToPlaylist]);

  return (
    <div
      className={`relative flex h-full flex-col overflow-hidden ${
        visualMode === "lite" ? "visual-lite" : ""
      }`}
    >
      {/* Volumetric WebGL2 Arctic Aurora Night Sky + Multi-Colored Shooting Stars */}
      <ArcticAuroraSky />

      {/* Top Optical Glass Navbar */}
      <Navbar />

      {/* Main Generous Editorial Viewport */}
      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-8 pt-8 md:px-14">
        {route.name === "home" && <HomeView />}
        {route.name === "explore" && <ExploreView />}
        {route.name === "library" && <LibraryView />}
        {route.name === "playlist" && (
          <PlaylistDetailView
            playlistId={route.id}
            neteaseId={route.neteaseId}
          />
        )}
        {route.name === "search" && <SearchView query={route.query} />}
      </main>

      {/* Bottom Floating Optical Glass Player Bar */}
      <PlayerBar />

      {/* Overlays & Drawers */}
      <QueueDrawer />
      <AddToPlaylistModal />
      <LyricsStageModal />
      <QrLoginModal />
    </div>
  );
}

export default App;

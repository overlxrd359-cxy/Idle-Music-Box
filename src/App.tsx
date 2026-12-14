import { useEffect } from "react";
import { ArcticAuroraSky } from "@/components/visuals/ArcticAuroraSky";
import { Navbar } from "@/components/Navbar";
import { PlayerBar } from "@/components/PlayerBar";
import { QueueDrawer } from "@/components/QueueDrawer";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import { LyricsStageModal } from "@/components/LyricsStageModal";
import { QrLoginModal } from "@/components/QrLoginModal";
import { SettingsModal } from "@/components/SettingsModal";
import { TrackContextMenu } from "@/components/TrackContextMenu";
import { HomeView } from "@/views/HomeView";
import { ExploreView } from "@/views/ExploreView";
import { AlbumsView } from "@/views/AlbumsView";
import { AlbumDetailView } from "@/views/AlbumDetailView";
import { ArtistDetailView } from "@/views/ArtistDetailView";
import { DailyTracksView } from "@/views/DailyTracksView";
import { LibraryView } from "@/views/LibraryView";
import { PlaylistDetailView } from "@/views/PlaylistDetailView";
import { SearchView } from "@/views/SearchView";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

export function App() {
  const initRustPlayer = usePlayerStore((s) => s.init);
  const initNetease = useNeteaseStore((s) => s.initNetease);
  const route = useAppStore((s) => s.currentRoute());
  const visualMode = useAppStore((s) => s.visualMode);
  const setWindowFocused = useAppStore((s) => s.setWindowFocused);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const tickDemo = useAppStore((s) => s.tickDemo);

  const { togglePlay, seek, positionSecs, durationSecs } = useUnifiedPlayback();

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    initRustPlayer().then((fn) => {
      cleanup = fn;
    });
    void initNetease();
    return () => cleanup?.();
  }, [initRustPlayer, initNetease]);

  // Freeze WebGL2 aurora & meteors to 0fps when window loses focus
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

  useEffect(() => {
    const timer = window.setInterval(() => {
      tickDemo(0.25);
    }, 250);
    return () => window.clearInterval(timer);
  }, [tickDemo]);

  // In-window keyboard ergonomics: Esc closes overlays; Space play/pause; Left/Right seek 5s
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLyricsOpen(false);
        setQueueOpen(false);
        setSettingsOpen(false);
        openAddToPlaylist(null);
        openContextMenu(null);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seek(Math.min(durationSecs, positionSecs + 5));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        seek(Math.max(0, positionSecs - 5));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    setLyricsOpen,
    setQueueOpen,
    setSettingsOpen,
    openAddToPlaylist,
    openContextMenu,
    togglePlay,
    seek,
    positionSecs,
    durationSecs,
  ]);

  return (
    <div
      className={`relative flex h-full flex-col overflow-hidden ${
        visualMode === "lite" ? "visual-lite" : ""
      }`}
    >
      <ArcticAuroraSky />
      <Navbar />

      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-8 pt-8 md:px-14">
        {route.name === "home" && <HomeView />}
        {route.name === "explore" && <ExploreView />}
        {route.name === "albums" && <AlbumsView />}
        {route.name === "album" && <AlbumDetailView albumId={route.albumId} />}
        {route.name === "artist" && <ArtistDetailView artistId={route.artistId} />}
        {route.name === "daily" && <DailyTracksView />}
        {route.name === "library" && <LibraryView />}
        {route.name === "playlist" && (
          <PlaylistDetailView
            playlistId={route.id}
            neteaseId={route.neteaseId}
          />
        )}
        {route.name === "search" && <SearchView query={route.query} />}
      </main>

      <PlayerBar />

      <QueueDrawer />
      <AddToPlaylistModal />
      <LyricsStageModal />
      <QrLoginModal />
      <SettingsModal />
      <TrackContextMenu />
    </div>
  );
}

export default App;

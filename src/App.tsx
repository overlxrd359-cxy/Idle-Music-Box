import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect } from "react";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import { ChristmasSnowCanvas } from "@/components/christmas/ChristmasSnowCanvas";
import { XiaoUuPet } from "@/components/christmas/XiaoUuPet";
import { ListenTogetherModal } from "@/components/ListenTogetherModal";
import { LyricsStageModal } from "@/components/LyricsStageModal";
import { Navbar } from "@/components/Navbar";
import { PlayerBar } from "@/components/PlayerBar";
import { QrLoginModal } from "@/components/QrLoginModal";
import { QueueDrawer } from "@/components/QueueDrawer";
import { SettingsModal } from "@/components/SettingsModal";
import { ToastHost } from "@/components/ToastHost";
import { TrackContextMenu } from "@/components/TrackContextMenu";
import { UpdateModal } from "@/components/UpdateModal";
import { ThemeBackdrop } from "@/components/visuals/ThemeBackdrop";
import { WhatsNewModal } from "@/components/WhatsNewModal";
import { shouldShowWhatsNew } from "@/data/releaseHighlights";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { isHolidayDecorActive } from "@/lib/holiday";
import { extractVisualSettings } from "@/lib/settingsHydration";
import { isTauriEnv, settingsApi, wallpaperApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useListenTogetherStore } from "@/stores/useListenTogetherStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUpdateStore } from "@/stores/useUpdateStore";
import { AlbumDetailView } from "@/views/AlbumDetailView";
import { AlbumsView } from "@/views/AlbumsView";
import { ArtistDetailView } from "@/views/ArtistDetailView";
import { DailyTracksView } from "@/views/DailyTracksView";
import { ExploreView } from "@/views/ExploreView";
import { HomeView } from "@/views/HomeView";
import { LibraryView } from "@/views/LibraryView";
import { PlaylistDetailView } from "@/views/PlaylistDetailView";
import { QqToplistDetailView } from "@/views/QqToplistDetailView";
import { SearchView } from "@/views/SearchView";

export function App() {
  const initRustPlayer = usePlayerStore((s) => s.init);
  const initNetease = useNeteaseStore((s) => s.initNetease);
  const initQq = useQqStore((s) => s.initQq);
  const initListenTogether = useListenTogetherStore((s) => s.init);
  const setLtModalOpen = useListenTogetherStore((s) => s.setModalOpen);
  const appVersion = useUpdateStore((s) => s.appVersion);
  const loadAppVersion = useUpdateStore((s) => s.loadVersion);
  const checkUpdates = useUpdateStore((s) => s.checkUpdates);
  const setUpdateModalOpen = useUpdateStore((s) => s.setModalOpen);
  const route = useAppStore((s) => s.currentRoute());
  const goBack = useAppStore((s) => s.goBack);
  const goForward = useAppStore((s) => s.goForward);
  const canGoBack = useAppStore((s) => s.canGoBack());
  const canGoForward = useAppStore((s) => s.canGoForward());
  const visualMode = useAppStore((s) => s.visualMode);
  const setVisualMode = useAppStore((s) => s.setVisualMode);
  const setAuroraAudioReactive = useAppStore((s) => s.setAuroraAudioReactive);
  const setThemePreset = useAppStore((s) => s.setThemePreset);
  const setAudioQuality = useAppStore((s) => s.setAudioQuality);
  const setWallpaperDataUrl = useAppStore((s) => s.setWallpaperDataUrl);
  const setWallpaperDim = useAppStore((s) => s.setWallpaperDim);
  const setWallpaperBlur = useAppStore((s) => s.setWallpaperBlur);
  const setWallpaperAccent = useAppStore((s) => s.setWallpaperAccent);
  const setHolidayDecorMode = useAppStore((s) => s.setHolidayDecorMode);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidayActive = isHolidayDecorActive(holidayDecorMode);
  const setHolidaySnowEnabled = useAppStore((s) => s.setHolidaySnowEnabled);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const setWindowFocused = useAppStore((s) => s.setWindowFocused);
  const isLyricsOpen = useAppStore((s) => s.isLyricsOpen);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const isWhatsNewOpen = useAppStore((s) => s.isWhatsNewOpen);
  const whatsNewIsUpgrade = useAppStore((s) => s.whatsNewIsUpgrade);
  const openWhatsNew = useAppStore((s) => s.openWhatsNew);
  const closeWhatsNew = useAppStore((s) => s.closeWhatsNew);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);

  const { togglePlay, seek, positionSecs, durationSecs } = useUnifiedPlayback();

  const handleDismissWhatsNew = useCallback(() => {
    closeWhatsNew();
    if (!isTauriEnv()) return;
    const currentVer = useUpdateStore.getState().appVersion;
    void settingsApi
      .getSettings()
      .then((cfg) => {
        if (cfg.lastSeenVersion === currentVer) return;
        return settingsApi.saveSettings({
          ...cfg,
          lastSeenVersion: currentVer,
        });
      })
      .catch((err) => {
        console.warn("Failed to persist lastSeenVersion:", parseAppError(err).message);
      });
  }, [closeWhatsNew]);

  useEffect(() => {
    let cleanupPlayer: (() => void) | undefined;
    let cleanupLt: (() => void) | undefined;
    initRustPlayer().then((fn) => {
      cleanupPlayer = fn;
    });
    initListenTogether().then((fn) => {
      cleanupLt = fn;
    });
    void Promise.all([initNetease(), initQq()]).then(() => {
      const appState = useAppStore.getState();
      if (appState.activeProviderExplicit) return;
      const ncmLoggedIn = Boolean(useNeteaseStore.getState().user);
      const qqUser = useQqStore.getState().user;
      const qqLoggedIn = Boolean(qqUser && !qqUser.isExpired);
      if (qqLoggedIn && !ncmLoggedIn) {
        appState.setActiveProvider("qq", false);
      } else if (ncmLoggedIn && !qqLoggedIn) {
        appState.setActiveProvider("netease", false);
      }
    });
    if (isTauriEnv()) {
      void checkUpdates(false);
      void settingsApi
        .takeStartupWarnings()
        .then((warnings) => {
          for (const msg of warnings) {
            useToastStore.getState().showToast(msg, "error", 5500);
          }
        })
        .catch((err) => {
          console.warn("Failed to read startup warnings:", err);
        });
      void Promise.all([loadAppVersion(), settingsApi.getSettings()])
        .then(([, cfg]) => {
          const visual = extractVisualSettings(cfg);
          setVisualMode(visual.visualMode);
          setAuroraAudioReactive(visual.auroraAudioReactive);
          setThemePreset(visual.themePreset);
          setAudioQuality(visual.audioQuality);
          setWallpaperDim(visual.wallpaperDim);
          setWallpaperBlur(visual.wallpaperBlur);
          setWallpaperAccent(visual.wallpaperAccent);
          setHolidayDecorMode(visual.holidayDecorMode);
          setHolidaySnowEnabled(visual.holidaySnowEnabled);

          if (visual.themePreset === "custom_wallpaper") {
            void wallpaperApi
              .getWallpaper()
              .then((wp) => {
                if (wp) {
                  setWallpaperDataUrl(wp.dataUrl);
                  if (!cfg.wallpaperAccent) {
                    setWallpaperAccent(wp.accentHex);
                  }
                }
              })
              .catch((err) => {
                useToastStore
                  .getState()
                  .showToast(`自定义壁纸加载失败：${parseAppError(err).message}`, "error", 3800);
              });
          }

          const liveVersion = useUpdateStore.getState().appVersion;
          if (shouldShowWhatsNew(liveVersion, cfg.lastSeenVersion)) {
            openWhatsNew(Boolean(cfg.lastSeenVersion));
          }
        })
        .catch((err) => {
          useToastStore
            .getState()
            .showToast(
              `设置读取失败，已使用默认配置：${parseAppError(err).message}`,
              "error",
              4200,
            );
        });
    }
    return () => {
      cleanupPlayer?.();
      cleanupLt?.();
    };
  }, [
    initRustPlayer,
    initListenTogether,
    initNetease,
    initQq,
    setVisualMode,
    setAuroraAudioReactive,
    setThemePreset,
    setAudioQuality,
    setWallpaperDataUrl,
    setWallpaperDim,
    setWallpaperBlur,
    setWallpaperAccent,
    setHolidayDecorMode,
    setHolidaySnowEnabled,
    openWhatsNew,
    loadAppVersion,
    checkUpdates,
  ]);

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

  // In-window keyboard ergonomics: Esc closes overlays; Space play/pause; Left/Right seek 5s
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLyricsOpen(false);
        setQueueOpen(false);
        setSettingsOpen(false);
        setLtModalOpen(false);
        setUpdateModalOpen(false);
        if (useAppStore.getState().isWhatsNewOpen) {
          handleDismissWhatsNew();
        }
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
    setLtModalOpen,
    setUpdateModalOpen,
    handleDismissWhatsNew,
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
      } ${!isWindowFocused ? "xmas-paused" : ""}`}
    >
      <ThemeBackdrop />
      {!isLyricsOpen && <ChristmasSnowCanvas variant="global" />}
      <Navbar />

      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-8 pt-6 md:px-14">
        {(canGoBack || canGoForward) && (
          <div className="mx-auto mb-4 flex max-w-[1200px] items-center gap-1.5">
            <button
              onClick={goBack}
              disabled={!canGoBack}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/7 text-white/80 transition hover:bg-white/14 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
              title="后退"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={goForward}
              disabled={!canGoForward}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/7 text-white/80 transition hover:bg-white/14 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
              title="前进"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
        {route.name === "home" && <HomeView />}
        {route.name === "explore" && <ExploreView />}
        {route.name === "albums" && <AlbumsView />}
        {route.name === "album" && (
          <AlbumDetailView albumId={route.albumId} qqAlbumMid={route.qqAlbumMid} />
        )}
        {route.name === "artist" && (
          <ArtistDetailView artistId={route.artistId} qqSingerMid={route.qqSingerMid} />
        )}
        {route.name === "toplist" && (
          <QqToplistDetailView topId={route.topId} period={route.period} />
        )}
        {route.name === "daily" && <DailyTracksView />}
        {route.name === "library" && <LibraryView />}
        {route.name === "playlist" && (
          <PlaylistDetailView
            playlistId={route.id}
            neteaseId={route.neteaseId}
            qqDissId={route.qqDissId}
          />
        )}
        {route.name === "search" && <SearchView query={route.query} />}
      </main>

      <PlayerBar />
      {holidayActive && !isLyricsOpen && <XiaoUuPet />}

      <LyricsStageModal />
      <QueueDrawer />
      <AddToPlaylistModal />
      <QrLoginModal />
      <SettingsModal />
      <ListenTogetherModal />
      <UpdateModal />
      <WhatsNewModal
        isOpen={isWhatsNewOpen}
        version={appVersion}
        isUpgrade={whatsNewIsUpgrade}
        onDismiss={handleDismissWhatsNew}
      />
      <TrackContextMenu />
      <ToastHost />
    </div>
  );
}

export default App;

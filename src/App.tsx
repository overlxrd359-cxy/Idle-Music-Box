import { useCallback, useEffect, useRef } from "react";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import { CommandPaletteModal } from "@/components/CommandPaletteModal";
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
import {
  applyThemeAccentTokens,
  computeThemeAccentTokens,
  extractCoverPalette,
  isLightThemePreset,
} from "@/lib/colorPalette";
import { parseAppError } from "@/lib/errors";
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
  const visualMode = useAppStore((s) => s.visualMode);
  const setVisualMode = useAppStore((s) => s.setVisualMode);
  const setAuroraAudioReactive = useAppStore((s) => s.setAuroraAudioReactive);
  const themePreset = useAppStore((s) => s.themePreset);
  const setThemePreset = useAppStore((s) => s.setThemePreset);
  const setAudioQuality = useAppStore((s) => s.setAudioQuality);
  const setWallpaperDataUrl = useAppStore((s) => s.setWallpaperDataUrl);
  const setWallpaperDim = useAppStore((s) => s.setWallpaperDim);
  const setWallpaperBlur = useAppStore((s) => s.setWallpaperBlur);
  const wallpaperAccent = useAppStore((s) => s.wallpaperAccent);
  const setWallpaperAccent = useAppStore((s) => s.setWallpaperAccent);
  const setHolidayDecorMode = useAppStore((s) => s.setHolidayDecorMode);
  const setHolidaySnowEnabled = useAppStore((s) => s.setHolidaySnowEnabled);
  const petEnabled = useAppStore((s) => s.petEnabled);
  const setPetEnabled = useAppStore((s) => s.setPetEnabled);
  const playerBarStyle = useAppStore((s) => s.playerBarStyle);
  const setPlayerBarStyle = useAppStore((s) => s.setPlayerBarStyle);
  const setLyricsStageStyle = useAppStore((s) => s.setLyricsStageStyle);
  const glassOpacity = useAppStore((s) => s.glassOpacity);
  const setGlassOpacity = useAppStore((s) => s.setGlassOpacity);
  const activeAurora = useAppStore((s) => s.activeAurora);
  const setActiveAurora = useAppStore((s) => s.setActiveAurora);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const setWindowFocused = useAppStore((s) => s.setWindowFocused);
  const isLyricsOpen = useAppStore((s) => s.isLyricsOpen);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const isWhatsNewOpen = useAppStore((s) => s.isWhatsNewOpen);
  const whatsNewIsUpgrade = useAppStore((s) => s.whatsNewIsUpgrade);
  const openWhatsNew = useAppStore((s) => s.openWhatsNew);
  const closeWhatsNew = useAppStore((s) => s.closeWhatsNew);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);

  const { currentTrack, togglePlay, seek, positionSecs, durationSecs, volume, setVolume } =
    useUnifiedPlayback();
  const lastNonZeroVolumeRef = useRef(0.8);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  if (volume > 0.01) {
    lastNonZeroVolumeRef.current = volume;
  }

  const routeKey =
    route.name === "playlist"
      ? `playlist:${route.id}:${route.neteaseId ?? ""}:${route.qqDissId ?? ""}`
      : route.name === "album"
        ? `album:${route.albumId ?? ""}:${route.qqAlbumMid ?? ""}`
        : route.name === "artist"
          ? `artist:${route.artistId ?? ""}:${route.qqSingerMid ?? ""}`
          : route.name === "toplist"
            ? `toplist:${route.topId}:${route.period ?? ""}`
            : route.name === "search"
              ? `search:${route.query}`
              : route.name;

  // Scroll main viewport cleanly back to top on route navigation
  useEffect(() => {
    void routeKey;
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [routeKey]);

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
          setPetEnabled(visual.petEnabled);
          setPlayerBarStyle(visual.playerBarStyle);
          setLyricsStageStyle(visual.lyricsStageStyle);
          setGlassOpacity(visual.glassOpacity);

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
    setPetEnabled,
    setPlayerBarStyle,
    setLyricsStageStyle,
    setGlassOpacity,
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

  // Extract real dynamic album palette whenever the active track / cover changes
  const activeCoverUrl = currentTrack?.coverUrl;
  const activeTrackSeed = currentTrack ? `${currentTrack.id}:${currentTrack.title}` : "";
  useEffect(() => {
    if (!activeTrackSeed) return;
    let cancelled = false;
    void extractCoverPalette(activeCoverUrl, activeTrackSeed).then((palette) => {
      if (!cancelled) {
        setActiveAurora(palette);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeCoverUrl, activeTrackSeed, setActiveAurora]);

  // Synchronize site-wide CSS accent tokens, material skin (`data-theme`), and Light Mode
  useEffect(() => {
    applyThemeAccentTokens(computeThemeAccentTokens(themePreset, activeAurora, wallpaperAccent));
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = themePreset;
      document.documentElement.classList.toggle("theme-light", isLightThemePreset(themePreset));
    }
  }, [themePreset, activeAurora, wallpaperAccent]);

  // Synchronize user-tuned frosted glass opacity directly onto root CSS custom property (0 React overhead)
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.style.setProperty("--glass-opacity", glassOpacity.toFixed(2));
    }
  }, [glassOpacity]);

  // In-window keyboard ergonomics:
  // Cmd/Ctrl+K command palette; Cmd/Ctrl+, settings; Esc closes overlays;
  // Space play/pause; Left/Right seek 5s; Up/Down volume ±5%; L lyrics; Q queue; M mute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const lowerKey = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && lowerKey === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!useAppStore.getState().isCommandPaletteOpen);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
        return;
      }

      if (e.key === "Escape") {
        setCommandPaletteOpen(false);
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

      if (useAppStore.getState().isCommandPaletteOpen) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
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
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const nextVol = Math.min(1, Number((volume + 0.05).toFixed(2)));
        void setVolume(nextVol);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        const nextVol = Math.max(0, Number((volume - 0.05).toFixed(2)));
        void setVolume(nextVol);
      } else if (lowerKey === "l") {
        if (currentTrack) {
          e.preventDefault();
          setLyricsOpen(!isLyricsOpen);
        }
      } else if (lowerKey === "q") {
        e.preventDefault();
        setQueueOpen(!isQueueOpen);
      } else if (lowerKey === "m") {
        e.preventDefault();
        void setVolume(volume > 0.001 ? 0 : lastNonZeroVolumeRef.current || 0.8);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isLyricsOpen,
    isQueueOpen,
    currentTrack,
    setLyricsOpen,
    setQueueOpen,
    setSettingsOpen,
    setCommandPaletteOpen,
    setLtModalOpen,
    setUpdateModalOpen,
    handleDismissWhatsNew,
    openAddToPlaylist,
    openContextMenu,
    togglePlay,
    seek,
    positionSecs,
    durationSecs,
    volume,
    setVolume,
  ]);

  const isLightTheme = isLightThemePreset(themePreset);

  return (
    <div
      data-theme={themePreset}
      className={`relative flex h-full flex-col overflow-hidden ${
        visualMode === "lite" ? "visual-lite" : ""
      } ${isLightTheme ? "theme-light" : ""} ${!isWindowFocused ? "xmas-paused" : ""}`}
    >
      <ThemeBackdrop />
      {!isLyricsOpen && <ChristmasSnowCanvas variant="global" />}
      <Navbar />

      <main
        ref={mainScrollRef}
        className={`relative z-10 min-h-0 flex-1 overflow-y-auto px-8 pt-20 md:px-14 ${
          playerBarStyle === "floating" ? "pb-24" : ""
        }`}
      >
        <div key={routeKey} className="route-enter">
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
        </div>
      </main>

      <PlayerBar />
      {petEnabled && !isLyricsOpen && <XiaoUuPet />}

      <LyricsStageModal />
      <QueueDrawer />
      <CommandPaletteModal />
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

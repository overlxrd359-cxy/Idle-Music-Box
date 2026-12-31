import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Ghost,
  Headphones,
  Minus,
  Search,
  Settings,
  Square,
  TreePine,
  User,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TopbarFairyLights } from "@/components/christmas/TopbarFairyLights";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { isHolidayDecorActive, toggleHolidayDecorMode } from "@/lib/holiday";
import { isTauriEnv, settingsApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useListenTogetherStore } from "@/stores/useListenTogetherStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUpdateStore } from "@/stores/useUpdateStore";

function detectIsMac(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
}

/** Minimalist frameless crown + winged "V" badge shown only for NetEase VIP users. */
function VipBadge() {
  return (
    <span title="网易云黑胶 VIP" className="inline-flex shrink-0 items-center justify-center">
      <svg viewBox="0 0 22 20" className="h-[14px] w-auto" fill="none" aria-label="VIP">
        <defs>
          <linearGradient
            id="vipCrownGold"
            x1="2"
            y1="2"
            x2="20"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#fff4d2" />
            <stop offset="0.5" stopColor="#f5c06b" />
            <stop offset="1" stopColor="#e06d53" />
          </linearGradient>
        </defs>
        <path d="M6.4 5.8L7.6 2.8L11 4.6L14.4 2.8L15.6 5.8H6.4Z" fill="url(#vipCrownGold)" />
        <path
          d="M3.2 7.2H6.8L10.8 15.8L15.2 7.2H18.8L12.3 18.6H9.3L3.2 7.2Z"
          fill="url(#vipCrownGold)"
        />
      </svg>
    </span>
  );
}

const NAV_ITEMS = [
  { key: "home" as const, label: "首页" },
  { key: "explore" as const, label: "发现" },
  { key: "albums" as const, label: "专辑" },
  { key: "library" as const, label: "音乐库" },
];

export function Navbar() {
  const route = useAppStore((s) => s.currentRoute());
  const navigate = useAppStore((s) => s.navigate);
  const goBack = useAppStore((s) => s.goBack);
  const goForward = useAppStore((s) => s.goForward);
  const canGoBack = useAppStore((s) => s.canGoBack());
  const canGoForward = useAppStore((s) => s.canGoForward());
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const activeProvider = useAppStore((s) => s.activeProvider);
  const setActiveProvider = useAppStore((s) => s.setActiveProvider);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const setHolidayDecorMode = useAppStore((s) => s.setHolidayDecorMode);
  const showToast = useToastStore((s) => s.showToast);

  const holidayActive = isHolidayDecorActive(holidayDecorMode);

  const user = useNeteaseStore((s) => s.user);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const qqUser = useQqStore((s) => s.user);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);

  const ltInRoom = useListenTogetherStore((s) => s.state.inRoom);
  const setLtModalOpen = useListenTogetherStore((s) => s.setModalOpen);
  const hasAppUpdate = useUpdateStore((s) => Boolean(s.result?.hasUpdate));

  const { enterStealthMode } = useUnifiedPlayback();

  const [searchValue, setSearchValue] = useState("");
  const [isMaximized, setIsMaximized] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Quick `/` shortcut focuses the topbar search input cleanly when not typing in another field
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const inTauri = isTauriEnv();
  const isMac = detectIsMac();
  const showWinControls = inTauri && !isMac;

  useEffect(() => {
    if (!showWinControls) return;
    const win = getCurrentWindow();
    let mounted = true;
    const syncMax = () => {
      win
        .isMaximized()
        .then((v) => {
          if (mounted) setIsMaximized(v);
        })
        .catch(() => {});
    };
    syncMax();
    window.addEventListener("resize", syncMax);
    return () => {
      mounted = false;
      window.removeEventListener("resize", syncMax);
    };
  }, [showWinControls]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (!q) return;
    navigate({ name: "search", query: q });
  };

  const handleHeaderDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!inTauri) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, form, a")) return;
    void getCurrentWindow().toggleMaximize();
  };

  const handleToggleHolidayDecor = () => {
    const nextMode = toggleHolidayDecorMode(holidayDecorMode);
    setHolidayDecorMode(nextMode);
    showToast(nextMode === "off" ? "已关闭冬日装扮" : "已开启冬日极光装扮", "info", 2200);
    if (!inTauri) return;
    void settingsApi
      .getSettings()
      .then((cfg) => settingsApi.saveSettings({ ...cfg, holidayDecorMode: nextMode }))
      .catch((err) => {
        console.warn("Failed to persist holidayDecorMode:", parseAppError(err).message);
      });
  };

  return (
    <header
      data-tauri-drag-region
      onDoubleClick={handleHeaderDoubleClick}
      className={`glass-nav absolute inset-x-0 top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 ${
        inTauri && isMac ? "pl-[84px] pr-6" : showWinControls ? "pl-5 pr-2.5" : "px-8 md:px-14"
      }`}
    >
      {holidayActive && <TopbarFairyLights />}

      {/* Left: History + Gliding 4-Tab Primary Navigation */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={goBack}
            disabled={!canGoBack}
            aria-label="后退"
            title="后退"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-25 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={goForward}
            disabled={!canGoForward}
            aria-label="前进"
            title="前进"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-25 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="主导航">
          <SegmentedControl
            size="md"
            ariaLabel="主导航"
            value={route.name}
            onChange={(key) => {
              if (key === "home" || key === "explore" || key === "albums" || key === "library") {
                navigate({ name: key });
              }
            }}
            options={NAV_ITEMS}
            className="bg-transparent p-0"
            indicatorClassName="bg-white/12"
          />
        </nav>
      </div>

      {/* Center: Gliding Platform Switcher + Search Input */}
      <div className="mx-2 flex max-w-md flex-1 items-center justify-center gap-2">
        <SegmentedControl
          size="xs"
          ariaLabel="当前音乐平台"
          value={activeProvider}
          onChange={(p) => setActiveProvider(p)}
          options={[
            {
              key: "netease",
              label: "网易云",
              dotClassName: user ? "bg-rose-400" : undefined,
              title: "切换至网易云音乐视角",
            },
            {
              key: "qq",
              label: "QQ",
              dotClassName: qqUser
                ? qqUser.isExpired
                  ? "bg-amber-400"
                  : "bg-emerald-400"
                : undefined,
              title: "切换至 QQ 音乐视角",
            },
          ]}
          indicatorClassName={activeProvider === "qq" ? "bg-emerald-500/24" : "bg-white/14"}
          activeTextClassName={activeProvider === "qq" ? "text-emerald-200" : "text-white"}
        />

        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
          <input
            ref={inputRef}
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={activeProvider === "qq" ? "搜索 QQ 音乐" : "搜索网易云音乐"}
            className="w-full rounded-lg bg-white/[0.07] py-1.5 pr-12 pl-9 text-xs font-medium text-white placeholder-white/40 transition-colors focus:bg-white/12 focus:outline-none"
          />
          {searchValue ? (
            <button
              type="button"
              onClick={() => {
                setSearchValue("");
                inputRef.current?.focus();
              }}
              aria-label="清空搜索"
              className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-white/45 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              title="快捷指令 (⌘K / Ctrl+K)"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded-md bg-white/8 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/50 transition hover:bg-white/15 hover:text-white"
            >
              {isMac ? "⌘K" : "Ctrl K"}
            </button>
          )}
        </form>
      </div>

      {/* Right: Listen Together + (Seasonal) Holiday + Stealth + Settings + Account + Win Controls */}
      <div className="flex shrink-0 items-center gap-1">
        {(activeProvider === "netease" || ltInRoom) && (
          <button
            type="button"
            onClick={() => setLtModalOpen(true)}
            aria-label="一起听"
            title={ltInRoom ? "一起听进行中" : "一起听"}
            className={`relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${
              ltInRoom
                ? "bg-emerald-400/18 text-emerald-300 hover:bg-emerald-400/26"
                : "text-white/60 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Headphones className="h-4 w-4" />
            {ltInRoom && (
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
            )}
          </button>
        )}

        {holidayActive && (
          <button
            type="button"
            onClick={handleToggleHolidayDecor}
            aria-label="关闭冬日装扮"
            title="冬日极光装扮（点击关闭）"
            className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-emerald-400/14 text-emerald-300 transition hover:bg-emerald-400/22"
          >
            <TreePine className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={enterStealthMode}
          aria-label="潜行模式"
          title="潜行模式"
          className="theme-accent-text flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg opacity-85 transition hover:bg-white/10 hover:opacity-100"
        >
          <Ghost className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="设置"
          title={hasAppUpdate ? "设置（发现新版本）" : "设置"}
          className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          <Settings className="h-4 w-4" />
          {hasAppUpdate && (
            <span className="theme-progress-fill absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setPreferredLoginTab(activeProvider);
            setLoginModalOpen(true);
          }}
          title={
            activeProvider === "qq"
              ? qqUser
                ? `${qqUser.nickname} · 账号中心`
                : "登录 QQ 音乐"
              : user
                ? `${user.nickname} · 账号中心`
                : "登录网易云音乐"
          }
          className="relative ml-0.5 flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white/[0.08] p-0.5 pr-2.5 text-xs font-semibold text-white/90 transition hover:bg-white/15"
        >
          {activeProvider === "qq" ? (
            qqUser?.avatarUrl ? (
              <img
                src={qqUser.avatarUrl}
                alt={qqUser.nickname}
                className="h-7 w-7 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/18 text-emerald-300">
                <User className="h-3.5 w-3.5" />
              </span>
            )
          ) : user?.avatarUrl ? (
            <img
              src={`${user.avatarUrl}?param=64y64`}
              alt={user.nickname}
              className="h-7 w-7 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
              <User className="h-3.5 w-3.5" />
            </span>
          )}
          <span className="hidden max-w-24 truncate sm:inline">
            {activeProvider === "qq"
              ? qqUser
                ? qqUser.nickname
                : "登录 QQ"
              : user
                ? user.nickname
                : "登录"}
          </span>
          {activeProvider === "netease" && user && user.vipType > 0 && <VipBadge />}
        </button>

        {/* Windows / Linux Frameless Integrated Window Controls */}
        {showWinControls && (
          <div className="ml-1.5 flex items-center gap-0.5 border-l border-white/10 pl-2">
            <button
              type="button"
              onClick={() => void getCurrentWindow().minimize()}
              title="最小化"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                void getCurrentWindow()
                  .toggleMaximize()
                  .then(() => getCurrentWindow().isMaximized())
                  .then(setIsMaximized);
              }}
              title={isMaximized ? "向下还原" : "最大化"}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              {isMaximized ? <Copy className="h-3.5 w-3.5" /> : <Square className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => void getCurrentWindow().close()}
              title="关闭窗口（潜行后台播放）"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-rose-500/80 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

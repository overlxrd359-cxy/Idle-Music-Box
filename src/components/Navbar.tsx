import { getCurrentWindow } from "@tauri-apps/api/window";
import {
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

/** Original minimalist frameless crown + winged "V" badge shown only for NetEase VIP users. */
function VipBadge() {
  return (
    <span
      title="网易云黑胶 VIP"
      className="inline-flex shrink-0 items-center justify-center drop-shadow-[0_0_6px_rgba(245,192,107,0.35)]"
    >
      <svg viewBox="0 0 22 20" className="h-[15px] w-auto" fill="none" aria-label="VIP">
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

export function Navbar() {
  const route = useAppStore((s) => s.currentRoute());
  const navigate = useAppStore((s) => s.navigate);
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

  const inTauri = isTauriEnv();
  const isMac = detectIsMac();
  const showWinControls = inTauri && !isMac;

  // Track maximized state on Windows/Linux frameless window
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

  const navItems = [
    { key: "home" as const, label: "首页" },
    { key: "explore" as const, label: "发现" },
    { key: "albums" as const, label: "专辑" },
    { key: "library" as const, label: "音乐库" },
  ];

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
    showToast(
      nextMode === "off"
        ? "已暂关闭圣诞极光装扮（可随时点此或前往设置重开）"
        : "🎄 已开启北欧极光圣诞限定装扮",
      "info",
      2600,
    );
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
      className={`glass-nav relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 ${
        inTauri && isMac ? "pl-[84px] pr-6" : showWinControls ? "pl-6 pr-2.5" : "px-8 md:px-14"
      }`}
    >
      {holidayActive && <TopbarFairyLights />}
      {/* Left: Main 4-Tab Navigation (Back/Forward moved to main content area) */}
      <nav className="flex shrink-0 items-center gap-1">
        {navItems.map((item) => {
          const active = route.name === item.key;
          return (
            <button
              key={item.key}
              onClick={() => navigate({ name: item.key })}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[15px] font-bold tracking-tight transition ${
                active
                  ? "bg-white/12 text-white"
                  : "text-white/55 hover:bg-white/6 hover:text-white/90"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Center: Compact Active Source Switcher + Search Input */}
      <div className="mx-2 flex flex-1 items-center justify-center gap-2 max-w-md">
        <div
          role="tablist"
          aria-label="当前音乐平台"
          className="flex shrink-0 items-center rounded-xl bg-white/7 p-0.5 ring-1 ring-white/8"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeProvider === "netease"}
            onClick={() => setActiveProvider("netease")}
            title="切换至网易云音乐视角（不影响正在播放的队列）"
            className={`flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              activeProvider === "netease"
                ? "bg-white/16 text-white shadow-sm"
                : "text-white/50 hover:text-white/85"
            }`}
          >
            <span>网易云</span>
            {user && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeProvider === "qq"}
            onClick={() => setActiveProvider("qq")}
            title="切换至 QQ 音乐视角（不影响正在播放的队列）"
            className={`flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              activeProvider === "qq"
                ? "bg-emerald-500/25 text-emerald-200 shadow-sm ring-1 ring-emerald-400/30"
                : "text-white/50 hover:text-white/85"
            }`}
          >
            <span>QQ</span>
            {qqUser && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  qqUser.isExpired ? "bg-amber-400" : "bg-emerald-400"
                }`}
              />
            )}
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            ref={inputRef}
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={
              activeProvider === "qq"
                ? "搜索 QQ 音乐歌曲、艺人、专辑、歌单"
                : "搜索网易云歌曲、艺人、专辑、歌单"
            }
            className="w-full rounded-xl bg-white/8 py-1.5 pr-14 pl-10 text-xs font-medium text-white placeholder-white/40 transition-all focus:bg-white/13 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="打开快捷指令面板 (⌘K / Ctrl+K)"
            className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md bg-white/8 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/55 transition hover:bg-white/16 hover:text-white"
          >
            {isMac ? "⌘K" : "Ctrl K"}
          </button>
        </form>
      </div>

      {/* Right: Listen Together (NetEase / active room) + Stealth + Settings + Active Account + Win Controls */}
      <div className="flex shrink-0 items-center gap-1.5">
        {(activeProvider === "netease" || ltInRoom) && (
          <div className="group relative">
            <button
              onClick={() => setLtModalOpen(true)}
              aria-label="一起听"
              className={`relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${
                ltInRoom
                  ? "bg-emerald-400/18 text-emerald-300 ring-1 ring-emerald-400/35 hover:bg-emerald-400/26"
                  : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Headphones className="h-4 w-4" />
              {ltInRoom && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
              )}
            </button>
            <div className="pointer-events-none absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/12 bg-slate-950/92 px-2.5 py-1 text-[11px] font-medium text-white/95 opacity-0 shadow-xl backdrop-blur-md transition duration-150 group-hover:opacity-100">
              {ltInRoom ? "一起听进行中" : "一起听（网易云）"}
            </div>
          </div>
        )}

        {/* Compact Holiday Christmas Quick Toggle */}
        <div className="group relative">
          <button
            type="button"
            onClick={handleToggleHolidayDecor}
            aria-label="切换圣诞极光装扮"
            aria-pressed={holidayActive}
            className={`relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${
              holidayActive
                ? "bg-emerald-400/14 text-emerald-300 ring-1 ring-amber-300/35 hover:bg-emerald-400/24"
                : "text-white/55 hover:bg-white/10 hover:text-emerald-200"
            }`}
          >
            <TreePine className="h-4 w-4" />
            {holidayActive && (
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(253,230,138,0.95)]" />
            )}
          </button>
          <div className="pointer-events-none absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/12 bg-slate-950/92 px-2.5 py-1 text-[11px] font-medium text-white/95 opacity-0 shadow-xl backdrop-blur-md transition duration-150 group-hover:opacity-100">
            {holidayActive ? "圣诞极光装扮：开启" : "开启圣诞极光装扮"}
          </div>
        </div>

        {/* Compact Stealth Icon with refined hover popover */}
        <div className="group relative">
          <button
            onClick={enterStealthMode}
            aria-label="潜行模式"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-teal-300/85 transition hover:bg-white/10 hover:text-teal-200"
          >
            <Ghost className="h-4 w-4" />
          </button>
          <div className="pointer-events-none absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/12 bg-slate-950/92 px-2.5 py-1 text-[11px] font-medium text-white/95 opacity-0 shadow-xl backdrop-blur-md transition duration-150 group-hover:opacity-100">
            潜行模式
          </div>
        </div>

        <button
          onClick={() => setSettingsOpen(true)}
          title={hasAppUpdate ? "设置（发现新版本）" : "设置"}
          className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
        >
          <Settings className="h-4 w-4" />
          {hasAppUpdate && (
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_6px_rgba(94,234,212,0.9)]" />
          )}
        </button>

        <button
          onClick={() => {
            setPreferredLoginTab(activeProvider);
            setLoginModalOpen(true);
          }}
          title={
            activeProvider === "qq"
              ? qqUser
                ? `当前使用 QQ 音乐：${qqUser.nickname}（点击管理双账号）`
                : "登录 QQ 音乐 / 账号中心"
              : user
                ? `当前使用网易云：${user.nickname}（点击管理双账号）`
                : "登录网易云 / 账号中心"
          }
          className="relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white/9 p-0.5 pr-2.5 text-xs font-semibold text-white/90 transition hover:bg-white/16"
        >
          {activeProvider === "qq" ? (
            qqUser?.avatarUrl ? (
              <img
                src={qqUser.avatarUrl}
                alt={qqUser.nickname}
                className="h-7 w-7 rounded-full object-cover ring-1 ring-emerald-400/50"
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
                : "登录网易云"}
          </span>
          {activeProvider === "netease" && user && user.vipType > 0 && <VipBadge />}
          {activeProvider === "qq" && qqUser && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
          )}
        </button>

        {/* Windows / Linux Frameless Integrated Window Controls */}
        {showWinControls && (
          <div className="ml-1.5 flex items-center gap-0.5 border-l border-white/10 pl-2">
            <button
              onClick={() => void getCurrentWindow().minimize()}
              title="最小化"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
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
              onClick={() => void getCurrentWindow().close()}
              title="关闭窗口（进入潜行后台播放）"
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

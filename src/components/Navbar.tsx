import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Copy,
  Ghost,
  Headphones,
  Minus,
  Search,
  Settings,
  Square,
  User,
  X,
} from "lucide-react";
import { isTauriEnv } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useListenTogetherStore } from "@/stores/useListenTogetherStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUpdateStore } from "@/stores/useUpdateStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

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
      <svg
        viewBox="0 0 22 20"
        className="h-[15px] w-auto"
        fill="none"
        aria-label="VIP"
      >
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
        <path
          d="M6.4 5.8L7.6 2.8L11 4.6L14.4 2.8L15.6 5.8H6.4Z"
          fill="url(#vipCrownGold)"
        />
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

  const user = useNeteaseStore((s) => s.user);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  return (
    <header
      data-tauri-drag-region
      onDoubleClick={handleHeaderDoubleClick}
      className={`glass-nav relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 ${
        inTauri && isMac
          ? "pl-[84px] pr-6"
          : showWinControls
            ? "pl-6 pr-2.5"
            : "px-8 md:px-14"
      }`}
    >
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

      {/* Center: Spacious Search Input */}
      <form
        onSubmit={handleSearchSubmit}
        className="relative mx-2 flex-1 max-w-sm"
      >
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/40" />
        <input
          ref={inputRef}
          type="text"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          placeholder="搜索歌曲、艺人、专辑、歌单"
          className="w-full rounded-xl bg-white/8 py-1.5 pr-4 pl-10 text-xs font-medium text-white placeholder-white/40 transition-all focus:bg-white/13 focus:outline-none"
        />
      </form>

      {/* Right: Listen Together + Compact Icon Stealth + Settings + User(+VIP) + Windows Controls */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Listen Together Icon with live indicator when active */}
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
            {ltInRoom ? "一起听进行中" : "一起听"}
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
          onClick={() => setLoginModalOpen(true)}
          title={user ? user.nickname : "登录网易云音乐"}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white/9 p-0.5 pr-2.5 text-xs font-semibold text-white/90 transition hover:bg-white/16"
        >
          {user?.avatarUrl ? (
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
            {user ? user.nickname : "登录"}
          </span>
          {user && user.vipType > 0 && <VipBadge />}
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
              {isMaximized ? (
                <Copy className="h-3.5 w-3.5" />
              ) : (
                <Square className="h-3 w-3" />
              )}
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

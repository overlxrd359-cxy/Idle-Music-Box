import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Ghost,
  Search,
  Sparkles,
  User,
} from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import type { VisualMode } from "@/types/music";

const VISUAL_LABELS: Record<VisualMode, string> = {
  full: "极光全效",
  balanced: "静态夜空",
  lite: "极简纯黑",
};

export function Navbar() {
  const route = useAppStore((s) => s.currentRoute());
  const navigate = useAppStore((s) => s.navigate);
  const goBack = useAppStore((s) => s.goBack);
  const goForward = useAppStore((s) => s.goForward);
  const canGoBack = useAppStore((s) => s.canGoBack());
  const canGoForward = useAppStore((s) => s.canGoForward());
  const visualMode = useAppStore((s) => s.visualMode);
  const cycleVisualMode = useAppStore((s) => s.cycleVisualMode);
  const user = useNeteaseStore((s) => s.user);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const { pickLocalFiles, enterStealthMode } = useUnifiedPlayback();

  const [searchValue, setSearchValue] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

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

  const navItems = [
    { key: "home" as const, label: "首页" },
    { key: "explore" as const, label: "发现" },
    { key: "library" as const, label: "音乐库" },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (!q) return;
    navigate({ name: "search", query: q });
  };

  return (
    <header className="glass-nav relative z-20 flex h-16 shrink-0 items-center justify-between px-8 md:px-14">
      {/* Left: Clean YesPlayMusic Back / Forward */}
      <div className="flex w-1/3 items-center gap-1">
        <button
          onClick={goBack}
          disabled={!canGoBack}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/75 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
          title="后退"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={goForward}
          disabled={!canGoForward}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/75 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
          title="前进"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Center: YesPlayMusic Signature Bold 3-Tab Navigation */}
      <nav className="flex items-center gap-2">
        {navItems.map((item) => {
          const active = route.name === item.key;
          return (
            <button
              key={item.key}
              onClick={() => navigate({ name: item.key })}
              className={`cursor-pointer rounded-lg px-4 py-1.5 text-[16px] font-bold tracking-tight transition ${
                active
                  ? "text-white"
                  : "text-white/50 hover:bg-white/6 hover:text-white/85"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Right: Search + Subtle Utility Icons */}
      <div className="flex w-1/3 items-center justify-end gap-2">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
          <input
            ref={inputRef}
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="搜索"
            className="w-32 rounded-lg bg-white/8 py-1.5 pr-3 pl-8 text-xs font-medium text-white placeholder-white/40 transition-all focus:w-48 focus:bg-white/12 focus:outline-none"
          />
        </form>

        <button
          onClick={pickLocalFiles}
          title="导入本地音频 (Rust 原生引擎)"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
        >
          <FolderPlus className="h-4 w-4" />
        </button>

        <button
          onClick={cycleVisualMode}
          title={`视觉档位：${VISUAL_LABELS[visualMode]}（点击切换）`}
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <Sparkles
            className={`h-3.5 w-3.5 ${
              visualMode === "full"
                ? "text-teal-300"
                : visualMode === "balanced"
                  ? "text-sky-300"
                  : "text-white/40"
            }`}
          />
          <span className="hidden xl:inline">{VISUAL_LABELS[visualMode]}</span>
        </button>

        <button
          onClick={enterStealthMode}
          title="潜行模式：销毁 WebView 释放内存与 GPU，音乐后台继续"
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white/90 transition hover:bg-white/18"
        >
          <Ghost className="h-3.5 w-3.5 text-teal-300" />
          <span className="hidden lg:inline">潜行</span>
        </button>

        <button
          onClick={() => setLoginModalOpen(true)}
          title={user ? `${user.nickname}（点击管理账号）` : "扫码登录网易云音乐"}
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 p-0.5 pr-2.5 text-xs font-medium text-white/85 transition hover:bg-white/18"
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
          <span className="hidden max-w-20 truncate sm:inline">
            {user ? user.nickname : "登录"}
          </span>
        </button>
      </div>
    </header>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Ghost,
  Search,
  Settings,
  User,
} from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

export function Navbar() {
  const route = useAppStore((s) => s.currentRoute());
  const navigate = useAppStore((s) => s.navigate);
  const goBack = useAppStore((s) => s.goBack);
  const goForward = useAppStore((s) => s.goForward);
  const canGoBack = useAppStore((s) => s.canGoBack());
  const canGoForward = useAppStore((s) => s.canGoForward());
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  const user = useNeteaseStore((s) => s.user);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const { enterStealthMode } = useUnifiedPlayback();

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
    { key: "albums" as const, label: "专辑" },
    { key: "library" as const, label: "音乐库" },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (!q) return;
    navigate({ name: "search", query: q });
  };

  return (
    <header className="glass-nav relative z-20 flex h-16 shrink-0 items-center justify-between gap-4 px-8 md:px-14">
      {/* Left: History Controls + Main 4-Tab Navigation */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-0.5">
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

        <nav className="ml-1 flex items-center gap-1">
          {navItems.map((item) => {
            const active = route.name === item.key;
            return (
              <button
                key={item.key}
                onClick={() => navigate({ name: item.key })}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[15px] font-bold tracking-tight transition ${
                  active
                    ? "bg-white/12 text-white"
                    : "text-white/50 hover:bg-white/6 hover:text-white/90"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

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
          className="w-full rounded-xl bg-white/8 py-2 pr-4 pl-10 text-xs font-medium text-white placeholder-white/40 transition-all focus:bg-white/13 focus:outline-none"
        />
      </form>

      {/* Right: Clean System Controls Only (Stealth + Settings + User) */}
      <div className="flex shrink-0 items-center gap-2.5">
        <button
          onClick={enterStealthMode}
          title="潜行模式：收起界面至托盘，后台极轻播放"
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-3 text-xs font-semibold text-white/90 transition hover:bg-white/18"
        >
          <Ghost className="h-3.5 w-3.5 shrink-0 text-teal-300" />
          <span>潜行</span>
        </button>

        <button
          onClick={() => setSettingsOpen(true)}
          title="设置"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          onClick={() => setLoginModalOpen(true)}
          title={user ? user.nickname : "登录网易云音乐"}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-white/10 p-0.5 pr-3 text-xs font-semibold text-white/90 transition hover:bg-white/18"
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
        </button>
      </div>
    </header>
  );
}

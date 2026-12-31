import { Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { ThemePreviewSwatch } from "@/components/settings/ThemePreviewSwatch";
import { NordicSwitch } from "@/components/ui/NordicSwitch";
import { PrecisionSlider } from "@/components/ui/PrecisionSlider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  LyricsStageWireframe,
  PlayerBarWireframe,
  VisualModeGlyph,
} from "@/components/ui/StyleWireframes";
import type { WallpaperInfoDto } from "@/lib/tauri";
import type {
  HolidayDecorMode,
  LyricsStageStyle,
  PlayerBarStyle,
  ThemePreset,
  VisualMode,
} from "@/types/music";

const THEME_PRESETS: Array<{
  key: ThemePreset;
  label: string;
}> = [
  { key: "aurora", label: "极光夜空" },
  { key: "vinyl_obsidian", label: "霓虹雨窗" },
  { key: "album_glow", label: "流体唱片" },
  { key: "matte_slate", label: "海盐晴空" },
  { key: "custom_wallpaper", label: "自定义壁纸" },
];

const PLAYER_BAR_OPTIONS: Array<{ key: PlayerBarStyle; label: string }> = [
  { key: "classic", label: "经典全宽" },
  { key: "floating", label: "悬浮岛" },
  { key: "vinyl", label: "黑胶紧凑" },
];

const LYRICS_STAGE_OPTIONS: Array<{ key: LyricsStageStyle; label: string }> = [
  { key: "editorial", label: "流体画报" },
  { key: "vinyl", label: "黑胶唱机" },
  { key: "focus", label: "大字专注" },
  { key: "coverflow", label: "3D 队列" },
];

const VISUAL_MODES: Array<{ key: VisualMode; label: string }> = [
  { key: "full", label: "动态" },
  { key: "balanced", label: "静帧" },
  { key: "lite", label: "省电" },
];

const ACCENT_SWATCHES = ["#5eead4", "#38bdf8", "#818cf8", "#c084fc", "#f472b6", "#fbbf24"];

const GLASS_OPACITY_TICKS = [
  { value: 0.2, label: "极透" },
  { value: 0.42, label: "通透" },
  { value: 0.68, label: "磨砂" },
  { value: 0.9, label: "凝实" },
] as const;

interface ThemeWallpaperSectionProps {
  themePreset: ThemePreset;
  visualMode: VisualMode;
  auroraAudioReactive: boolean;
  wallpaperInfo: WallpaperInfoDto | null;
  wallpaperDataUrl: string | null;
  wallpaperDim: number;
  wallpaperBlur: number;
  wallpaperAccent: string | null;
  holidayDecorMode: HolidayDecorMode;
  holidaySnowEnabled: boolean;
  petEnabled: boolean;
  playerBarStyle: PlayerBarStyle;
  lyricsStageStyle: LyricsStageStyle;
  glassOpacity: number;
  importingWp: boolean;
  onSelectTheme: (preset: ThemePreset) => void;
  onSelectVisualMode: (mode: VisualMode) => void;
  onToggleAudioReactive: (enabled: boolean) => void;
  onSelectHolidayMode: (mode: HolidayDecorMode) => void;
  onToggleHolidaySnow: (enabled: boolean) => void;
  onTogglePetEnabled: (enabled: boolean) => void;
  onSelectPlayerBarStyle: (style: PlayerBarStyle) => void;
  onSelectLyricsStageStyle: (style: LyricsStageStyle) => void;
  onChangeGlassOpacity: (opacity: number) => void;
  onCommitGlassOpacity: (opacity: number) => void;
  onPickWallpaper: () => void;
  onClearWallpaper: () => void;
  onChangeDim: (dim: number) => void;
  onCommitDim: (dim: number) => void;
  onChangeBlur: (blur: number) => void;
  onCommitBlur: (blur: number) => void;
  onSelectAccent: (hex: string) => void;
}

export function ThemeWallpaperSection({
  themePreset,
  visualMode,
  auroraAudioReactive,
  wallpaperInfo,
  wallpaperDataUrl,
  wallpaperDim,
  wallpaperBlur,
  wallpaperAccent,
  holidayDecorMode,
  holidaySnowEnabled,
  petEnabled,
  playerBarStyle,
  lyricsStageStyle,
  glassOpacity,
  importingWp,
  onSelectTheme,
  onSelectVisualMode,
  onToggleAudioReactive,
  onSelectHolidayMode,
  onToggleHolidaySnow,
  onTogglePetEnabled,
  onSelectPlayerBarStyle,
  onSelectLyricsStageStyle,
  onChangeGlassOpacity,
  onCommitGlassOpacity,
  onPickWallpaper,
  onClearWallpaper,
  onChangeDim,
  onCommitDim,
  onChangeBlur,
  onCommitBlur,
  onSelectAccent,
}: ThemeWallpaperSectionProps) {
  return (
    <div className="space-y-6">
      {/* 1. Theme Swatches */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-semibold text-white/60">主题场景</h4>
        <div className="grid grid-cols-5 gap-2.5">
          {THEME_PRESETS.map((item) => {
            const active = themePreset === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => onSelectTheme(item.key)}
                className="group flex cursor-pointer flex-col items-center gap-1.5 text-center"
              >
                <div
                  className={`relative h-11 w-full overflow-hidden rounded-xl transition ${
                    active
                      ? "ring-2 ring-white ring-offset-2 ring-offset-transparent"
                      : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <ThemePreviewSwatch preset={item.key} wallpaperDataUrl={wallpaperDataUrl} />
                </div>
                <span
                  className={`text-[11px] font-semibold transition ${
                    active ? "text-white" : "text-white/55 group-hover:text-white/85"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Scene Motion OR Live Wallpaper Studio */}
      {themePreset !== "custom_wallpaper" ? (
        <div className="space-y-3 border-t border-white/[0.07] pt-5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-white/85">画面动态</span>
            <div className="grid grid-cols-3 gap-2">
              {VISUAL_MODES.map((item) => {
                const active = visualMode === item.key;
                return (
                  <button
                    type="button"
                    key={item.key}
                    onClick={() => onSelectVisualMode(item.key)}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl px-3 py-2 transition ${
                      active
                        ? "theme-accent-pill"
                        : "bg-white/[0.05] text-white/55 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <VisualModeGlyph mode={item.key} active={active} />
                    <span className="text-[11px] font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-xs font-semibold text-white">背景随音乐律动</p>
              <p className="text-[11px] text-white/45">低频驱动光影轻柔呼吸</p>
            </div>
            <NordicSwitch
              checked={auroraAudioReactive}
              onChange={onToggleAudioReactive}
              ariaLabel="背景随音乐律动"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4 border-t border-white/[0.07] pt-5">
          {/* Live visual wallpaper legibility preview (Make it visual) */}
          <div className="theme-surface-dark relative h-32 w-full overflow-hidden rounded-xl border border-white/10 bg-slate-950">
            {wallpaperDataUrl ? (
              <img
                src={wallpaperDataUrl}
                alt="自定义壁纸预览"
                className="h-full w-full scale-105 object-cover"
                style={{ filter: wallpaperBlur > 0 ? `blur(${wallpaperBlur * 0.4}px)` : undefined }}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-white/40">
                <ImageIcon className="h-5 w-5" />
                <span className="text-[11px]">选择 JPG / PNG / WebP 图片</span>
              </div>
            )}
            {wallpaperDataUrl && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ backgroundColor: `rgba(5, 8, 18, ${wallpaperDim})` }}
              />
            )}
            <div className="absolute inset-x-4 bottom-3 flex items-end justify-between">
              <div>
                <p className="text-sm font-bold text-white">文字可读性实时预览</p>
                <p className="text-[11px] text-white/65">
                  {wallpaperInfo
                    ? `${wallpaperInfo.width}×${wallpaperInfo.height}`
                    : "尚未导入图片"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={importingWp}
                  onClick={onPickWallpaper}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:opacity-90 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {importingWp ? "处理中" : "选择图片"}
                </button>
                {wallpaperDataUrl && (
                  <button
                    type="button"
                    onClick={onClearWallpaper}
                    className="cursor-pointer rounded-lg bg-black/45 p-1.5 text-white/80 backdrop-blur-md transition hover:bg-rose-500/70 hover:text-white"
                    title="清除壁纸"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-white/75">暗幕压暗</span>
                <span className="font-mono text-[11px] tabular-nums text-white/50">
                  {Math.round(wallpaperDim * 100)}%
                </span>
              </div>
              <PrecisionSlider
                value={wallpaperDim}
                min={0.15}
                max={0.85}
                step={0.01}
                onChange={onChangeDim}
                onCommit={onCommitDim}
                ariaLabel="暗幕压暗度"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-white/75">背景模糊</span>
                <span className="font-mono text-[11px] tabular-nums text-white/50">
                  {Math.round(wallpaperBlur)} px
                </span>
              </div>
              <PrecisionSlider
                value={wallpaperBlur}
                min={0}
                max={28}
                step={1}
                onChange={onChangeBlur}
                onCommit={onCommitBlur}
                ariaLabel="背景模糊强度"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-white/70">主题点缀色</span>
            <div className="flex items-center gap-1.5">
              {wallpaperInfo?.accentHex && (
                <button
                  type="button"
                  onClick={() => onSelectAccent(wallpaperInfo.accentHex)}
                  className="cursor-pointer rounded-md bg-white/10 px-2 py-1 text-[11px] font-medium text-white/85 hover:bg-white/18"
                >
                  自动色
                </button>
              )}
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  type="button"
                  key={hex}
                  onClick={() => onSelectAccent(hex)}
                  className={`h-5 w-5 cursor-pointer rounded-full border transition ${
                    wallpaperAccent?.toLowerCase() === hex
                      ? "scale-110 border-white ring-2 ring-white/40"
                      : "border-white/20 hover:scale-105"
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
              <input
                type="color"
                value={wallpaperAccent ?? "#5eead4"}
                onChange={(e) => onSelectAccent(e.target.value)}
                className="h-5 w-5 cursor-pointer rounded-full border border-white/20 bg-transparent"
                title="自定义取色"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. Player Bar Wireframe Selector (Make it visual) */}
      <div className="space-y-2.5 border-t border-white/[0.07] pt-5">
        <h4 className="text-xs font-semibold text-white/60">底部播放栏</h4>
        <div className="grid grid-cols-3 gap-2.5">
          {PLAYER_BAR_OPTIONS.map((item) => {
            const active = playerBarStyle === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => onSelectPlayerBarStyle(item.key)}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl p-2 transition ${
                  active
                    ? "theme-accent-pill"
                    : "bg-white/[0.04] text-white/55 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                <PlayerBarWireframe style={item.key} active={active} />
                <span className="text-[11px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3.5. Frosted Glass Opacity (Top Bar · Floating Island · Queue Drawer) */}
      <div className="space-y-3 border-t border-white/[0.07] pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-white/85">毛玻璃透明度</h4>
            <span className="text-[11px] text-white/40">
              {visualMode === "lite" ? "省电模式已禁用模糊" : "顶栏 · 悬浮岛 · 播放队列"}
            </span>
          </div>
          <span className="theme-accent-text font-mono text-xs font-semibold tabular-nums">
            {Math.round(glassOpacity * 100)}%
          </span>
        </div>

        {/* Live miniature preview of topbar + floating island + queue drawer over the active theme */}
        <div className="relative h-14 w-full overflow-hidden rounded-xl border border-white/10">
          <ThemePreviewSwatch preset={themePreset} wallpaperDataUrl={wallpaperDataUrl} />
          {/* Mini translucent topbar */}
          <div className="glass-nav pointer-events-none absolute inset-x-0 top-0 flex h-3.5 items-center justify-between px-2.5">
            <div className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-white/45" />
              <span className="h-1 w-8 rounded-full bg-white/35" />
            </div>
            <span className="h-1 w-10 rounded-full bg-white/25" />
          </div>
          {/* Mini translucent right-side queue drawer */}
          <div className="glass-drawer pointer-events-none absolute top-3.5 right-0 bottom-0 flex w-20 flex-col justify-center gap-1 px-2">
            <span className="h-1 w-11 rounded-full bg-white/45" />
            <span className="h-1 w-8 rounded-full bg-white/25" />
            <span className="h-1 w-10 rounded-full bg-white/25" />
          </div>
          {/* Mini translucent floating player island */}
          <div className="glass-player glass-player-floating pointer-events-none absolute bottom-1.5 left-3 flex h-4.5 w-36 items-center justify-between rounded-md px-2">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-white/50" />
              <span className="h-1 w-9 rounded-full bg-white/45" />
            </div>
            <span className="theme-progress-fill h-2 w-2 rounded-full" />
          </div>
        </div>

        <PrecisionSlider
          value={glassOpacity}
          min={0.15}
          max={0.95}
          step={0.01}
          ticks={GLASS_OPACITY_TICKS}
          formatPreview={(v) => `${Math.round(v * 100)}%`}
          onChange={onChangeGlassOpacity}
          onCommit={onCommitGlassOpacity}
          ariaLabel="界面毛玻璃透明度"
        />
      </div>

      {/* 4. Fullscreen Stage Wireframe Selector (Make it visual) */}
      <div className="space-y-2.5 border-t border-white/[0.07] pt-5">
        <h4 className="text-xs font-semibold text-white/60">全屏歌词舞台</h4>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {LYRICS_STAGE_OPTIONS.map((item) => {
            const active = lyricsStageStyle === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => onSelectLyricsStageStyle(item.key)}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl p-2 transition ${
                  active
                    ? "theme-accent-pill"
                    : "bg-white/[0.04] text-white/55 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                <LyricsStageWireframe style={item.key} active={active} />
                <span className="text-[11px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Seasonal Decor & Companion Pet */}
      <div className="divide-y divide-white/[0.06] border-t border-white/[0.07] pt-3">
        <div className="flex items-center justify-between gap-4 py-3">
          <div>
            <p className="text-xs font-semibold text-white">冬日极光装扮</p>
            <p className="text-[11px] text-white/45">12.20 – 1.3 自动点亮</p>
          </div>
          <SegmentedControl
            size="xs"
            ariaLabel="冬日装扮模式"
            value={holidayDecorMode}
            onChange={onSelectHolidayMode}
            options={[
              { key: "auto", label: "应季" },
              { key: "always", label: "常驻" },
              { key: "off", label: "关闭" },
            ]}
          />
        </div>

        {holidayDecorMode !== "off" && (
          <div className="flex items-center justify-between gap-4 py-3">
            <p className="text-xs font-semibold text-white">飘雪与雪橇</p>
            <NordicSwitch
              checked={holidaySnowEnabled}
              onChange={onToggleHolidaySnow}
              ariaLabel="飘雪与雪橇"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-4 py-3">
          <div>
            <p className="text-xs font-semibold text-white">「小uu」音乐桌宠</p>
            <p className="text-[11px] text-white/45">滚轮调音量 · 双击切歌</p>
          </div>
          <NordicSwitch
            checked={petEnabled}
            onChange={onTogglePetEnabled}
            ariaLabel="音乐桌宠开关"
          />
        </div>
      </div>
    </div>
  );
}

import {
  Disc3,
  Ghost,
  Image as ImageIcon,
  LayoutTemplate,
  Palette,
  Snowflake,
  Trash2,
  TreePine,
  Upload,
} from "lucide-react";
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
  desc: string;
  preview: string;
}> = [
  {
    key: "aurora",
    label: "极光夜空",
    desc: "WebGL2 极光 + 流星氛围",
    preview: "linear-gradient(135deg, #081224 0%, #0f766e 48%, #2563eb 100%)",
  },
  {
    key: "vinyl_obsidian",
    label: "绯樱暮色",
    desc: "WebGL2 晚霞云海 + 樱瓣",
    preview: "linear-gradient(160deg, #1d1038 0%, #9d2e5c 48%, #f58a5e 82%, #ffd29b 100%)",
  },
  {
    key: "album_glow",
    label: "流体唱片",
    desc: "WebGL2 封面实时液态流光",
    preview:
      "radial-gradient(circle at 20% 25%, #22d3ee 0%, transparent 56%), radial-gradient(circle at 82% 76%, #ec4899 0%, #4c1d95 62%, #0b1024 100%)",
  },
  {
    key: "matte_slate",
    label: "晨雾晴空",
    desc: "WebGL2 日光云海 · 瓷白浅色",
    preview: "linear-gradient(165deg, #5aa9f7 0%, #b5dcff 48%, #f6f9fd 82%, #fff7eb 100%)",
  },
  {
    key: "custom_wallpaper",
    label: "壁纸工坊",
    desc: "静态图 + 智能提色换肤",
    preview: "linear-gradient(135deg, #0f172a 0%, #0d9488 45%, #6366f1 100%)",
  },
];

const PLAYER_BAR_OPTIONS: Array<{ key: PlayerBarStyle; label: string; desc: string }> = [
  { key: "classic", label: "经典全宽栏", desc: "稳重铺底 · 顶边细进度条" },
  { key: "floating", label: "悬浮灵动岛", desc: "圆角悬浮 · 透出极光呼吸感" },
  { key: "vinyl", label: "黑胶紧凑条", desc: "迷你旋转黑胶 · 中置进度条" },
];

const LYRICS_STAGE_OPTIONS: Array<{ key: LyricsStageStyle; label: string; desc: string }> = [
  { key: "editorial", label: "流体画报", desc: "大封面 + 景深双语歌词" },
  { key: "vinyl", label: "黑胶唱机", desc: "旋转黑胶 + 落针/抬针动画" },
  { key: "focus", label: "大字专注", desc: "居中大字 · 静置自动隐控件" },
  { key: "coverflow", label: "3D 队列", desc: "3D 唱片封面流直切队列" },
];

const ACCENT_SWATCHES = ["#5eead4", "#38bdf8", "#818cf8", "#c084fc", "#f472b6", "#fbbf24"];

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
  importingWp: boolean;
  onSelectTheme: (preset: ThemePreset) => void;
  onSelectVisualMode: (mode: VisualMode) => void;
  onToggleAudioReactive: (enabled: boolean) => void;
  onSelectHolidayMode: (mode: HolidayDecorMode) => void;
  onToggleHolidaySnow: (enabled: boolean) => void;
  onTogglePetEnabled: (enabled: boolean) => void;
  onSelectPlayerBarStyle: (style: PlayerBarStyle) => void;
  onSelectLyricsStageStyle: (style: LyricsStageStyle) => void;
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
  importingWp,
  onSelectTheme,
  onSelectVisualMode,
  onToggleAudioReactive,
  onSelectHolidayMode,
  onToggleHolidaySnow,
  onTogglePetEnabled,
  onSelectPlayerBarStyle,
  onSelectLyricsStageStyle,
  onPickWallpaper,
  onClearWallpaper,
  onChangeDim,
  onCommitDim,
  onChangeBlur,
  onCommitBlur,
  onSelectAccent,
}: ThemeWallpaperSectionProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-teal-300 uppercase">
        <Palette className="h-4 w-4" />
        视觉主题与壁纸工坊
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {THEME_PRESETS.map((item) => {
          const active = themePreset === item.key;
          return (
            <button
              type="button"
              key={item.key}
              onClick={() => onSelectTheme(item.key)}
              className={`cursor-pointer rounded-2xl p-2.5 text-left transition ${
                active ? "bg-white/16 ring-1 ring-teal-300/60" : "bg-white/5 hover:bg-white/10"
              }`}
            >
              <div
                className="mb-2 h-8 w-full rounded-xl border border-white/10"
                style={{ background: item.preview }}
              />
              <p className="text-xs font-bold text-white">{item.label}</p>
              <p className="mt-0.5 text-[11px] text-white/45">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {themePreset !== "custom_wallpaper" && (
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: "full", label: "全效动效", desc: "WebGL2 活体流动场景" },
                { key: "balanced", label: "静态画卷", desc: "高清定格零动画开销" },
                { key: "lite", label: "极简省电", desc: "纯色渐变最低 GPU 占用" },
              ] as const
            ).map((item) => (
              <button
                type="button"
                key={item.key}
                onClick={() => onSelectVisualMode(item.key)}
                className={`cursor-pointer rounded-2xl p-3 text-left transition ${
                  visualMode === item.key
                    ? "bg-white/16 ring-1 ring-teal-300/50"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                <p className="text-xs font-bold text-white">{item.label}</p>
                <p className="mt-0.5 text-[11px] text-white/45">{item.desc}</p>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
            <div>
              <p className="font-semibold text-white">背景随音乐节奏律动</p>
              <p className="text-xs text-white/50">
                开启后极光、晚霞云光、液态流体与日光光束随低频轻柔呼吸；默认关闭保持静谧，窗口失焦自动
                0fps 冻结
              </p>
            </div>
            <input
              type="checkbox"
              checked={auroraAudioReactive}
              onChange={(e) => onToggleAudioReactive(e.target.checked)}
              className="h-4 w-4 cursor-pointer accent-teal-400"
            />
          </div>
        </div>
      )}

      {themePreset === "custom_wallpaper" && (
        <div className="space-y-3.5 rounded-2xl border border-white/8 bg-white/5 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-18 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/12 bg-black/40">
                {wallpaperDataUrl ? (
                  <img
                    src={wallpaperDataUrl}
                    alt="自定义壁纸预览"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-5 w-5 text-white/35" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-white">
                  {wallpaperInfo
                    ? `已载入壁纸 (${wallpaperInfo.width}×${wallpaperInfo.height})`
                    : "选择本地静态壁纸（JPG / PNG / WebP）"}
                </p>
                <p className="mt-0.5 text-[11px] text-white/45">
                  自动缩放至 ≤1920px 并清除 EXIF 元数据，零后台额外占用
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={importingWp}
                onClick={onPickWallpaper}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-white/90 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {importingWp ? "处理中..." : "选择图片"}
              </button>
              {wallpaperDataUrl && (
                <button
                  type="button"
                  onClick={onClearWallpaper}
                  className="cursor-pointer rounded-xl bg-white/10 p-1.5 text-white/65 transition hover:bg-rose-500/25 hover:text-rose-200"
                  title="清除壁纸"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-white/75">
                <span>暗幕压暗度（保证可读性）</span>
                <span className="font-mono text-white/55">{Math.round(wallpaperDim * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.85}
                step={0.01}
                value={wallpaperDim}
                onChange={(e) => onChangeDim(Number(e.target.value))}
                onPointerUp={() => onCommitDim(wallpaperDim)}
                onKeyUp={() => onCommitDim(wallpaperDim)}
                className="w-full cursor-pointer accent-teal-400"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-white/75">
                <span>高斯模糊强度</span>
                <span className="font-mono text-white/55">{Math.round(wallpaperBlur)} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={28}
                step={1}
                value={wallpaperBlur}
                onChange={(e) => onChangeBlur(Number(e.target.value))}
                onPointerUp={() => onCommitBlur(wallpaperBlur)}
                onKeyUp={() => onCommitBlur(wallpaperBlur)}
                className="w-full cursor-pointer accent-teal-400"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
            <span className="text-white/70">主题点缀色（自动提色 / 手动微调）</span>
            <div className="flex items-center gap-1.5">
              {wallpaperInfo?.accentHex && (
                <button
                  type="button"
                  onClick={() => onSelectAccent(wallpaperInfo.accentHex)}
                  className="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-white/85 hover:bg-white/18"
                  title="恢复图片自动提取主色"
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
                className="h-6 w-6 cursor-pointer rounded-md border border-white/15 bg-transparent"
                title="自定义取色"
              />
            </div>
          </div>
        </div>
      )}

      {/* v1.5.0 Nordic Aurora Christmas Edition Controls */}
      <div className="holiday-settings-card space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TreePine className="h-4 w-4 text-emerald-300" />
            <div>
              <p className="text-xs font-bold text-white">圣诞极光限定装扮（北欧主题）</p>
              <p className="text-[11px] text-white/50">
                北欧冰晶钻石彩灯、双行艺术字 Merry Christmas 与底栏积雪 · 潜行零开销
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-300/25">
            冬日限定
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { key: "auto", label: "自动应季", desc: "12.20 – 1.3 点亮" },
              { key: "always", label: "常驻开启", desc: "随时重温冬日雪夜" },
              { key: "off", label: "关闭装扮", desc: "恢复纯净默认界面" },
            ] as const
          ).map((item) => (
            <button
              type="button"
              key={item.key}
              onClick={() => onSelectHolidayMode(item.key)}
              className={`cursor-pointer rounded-xl p-2.5 text-left transition ${
                holidayDecorMode === item.key
                  ? "bg-emerald-500/20 ring-1 ring-emerald-300/55"
                  : "bg-white/5 hover:bg-white/10"
              }`}
            >
              <p className="text-xs font-bold text-white">{item.label}</p>
              <p className="mt-0.5 text-[10px] text-white/45">{item.desc}</p>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Snowflake className="h-3.5 w-3.5 text-sky-300" />
            <div>
              <p className="text-xs font-semibold text-white">
                3D 真冰晶飘雪与驯鹿雪橇（含歌词舞台慢雪）
              </p>
              <p className="text-[11px] text-white/45">
                4 种微距 6 瓣冰晶雪花 + 物理雪橇飞掠，窗口失焦或极简省电模式自动 0fps 冻结
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={holidaySnowEnabled}
            disabled={holidayDecorMode === "off"}
            onChange={(e) => onToggleHolidaySnow(e.target.checked)}
            className="h-4 w-4 cursor-pointer accent-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
          />
        </div>
      </div>

      {/* v1.6.0 Player Style Studio (Bottom Bar + Full-Screen Stage) */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-4 w-4 text-sky-300" />
            <div>
              <p className="text-xs font-bold text-white">播放器样式工坊（底栏 & 全屏舞台）</p>
              <p className="text-[11px] text-white/48">
                自由搭配底栏形态与沉浸歌词舞台，全纯 CSS/SVG 合成 · 失焦与潜行零开销
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-300/25">
            v1.6.0 新增
          </span>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-white/60">底部播放栏形态</p>
          <div className="grid grid-cols-3 gap-2">
            {PLAYER_BAR_OPTIONS.map((item) => (
              <button
                type="button"
                key={item.key}
                onClick={() => onSelectPlayerBarStyle(item.key)}
                className={`cursor-pointer rounded-xl p-2.5 text-left transition ${
                  playerBarStyle === item.key
                    ? "bg-teal-400/20 ring-1 ring-teal-300/55"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                <p className="text-xs font-bold text-white">{item.label}</p>
                <p className="mt-0.5 text-[10px] text-white/45">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/60">
            <Disc3 className="h-3.5 w-3.5 text-amber-200/80" />
            全屏沉浸播放舞台（亦可在全屏页顶栏一键切换）
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LYRICS_STAGE_OPTIONS.map((item) => (
              <button
                type="button"
                key={item.key}
                onClick={() => onSelectLyricsStageStyle(item.key)}
                className={`cursor-pointer rounded-xl p-2.5 text-left transition ${
                  lyricsStageStyle === item.key
                    ? "bg-teal-400/20 ring-1 ring-teal-300/55"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                <p className="text-xs font-bold text-white">{item.label}</p>
                <p className="mt-0.5 text-[10px] text-white/45">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Standalone Xiao UU Music Pet Toggle (decoupled from seasonal holiday mode) */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-teal-400/18 bg-white/[0.04] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <Ghost className="h-4 w-4 shrink-0 text-teal-300" />
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold text-white">「小uu」音乐桌宠（全年常驻可选）</p>
              <span className="rounded-full bg-teal-400/15 px-2 py-0.5 text-[10px] font-semibold text-teal-200 ring-1 ring-teal-300/25">
                独立开关
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-white/48">
              拖动记位、悬停滚轮调音量、双击/右键快捷切歌与点红心 · 潜行销毁窗口后 0 MB / 0% GPU
            </p>
          </div>
        </div>
        <input
          type="checkbox"
          checked={petEnabled}
          onChange={(e) => onTogglePetEnabled(e.target.checked)}
          className="h-4 w-4 shrink-0 cursor-pointer accent-teal-400"
        />
      </div>
    </section>
  );
}

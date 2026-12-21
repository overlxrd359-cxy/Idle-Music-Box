import { Keyboard, RotateCcw } from "lucide-react";
import { DEFAULT_GLOBAL_SHORTCUTS, formatShortcutLabel } from "@/lib/shortcuts";
import type { GlobalShortcutsDto } from "@/types/player";

const SHORTCUT_ITEMS: Array<{
  key: keyof GlobalShortcutsDto;
  label: string;
  hint: string;
}> = [
  { key: "playPause", label: "播放 / 暂停", hint: "硬件媒体播放键始终生效" },
  { key: "nextTrack", label: "下一首 (Crossfade)", hint: "硬件下一曲键始终生效" },
  { key: "prevTrack", label: "上一首", hint: "硬件上一曲键始终生效" },
  { key: "toggleStealth", label: "一键潜行 / 唤出窗口", hint: "全屏游戏内一键切出/收起" },
];

interface ShortcutsSectionProps {
  shortcuts: GlobalShortcutsDto;
  recordingShortcut: keyof GlobalShortcutsDto | null;
  onToggleRecord: (key: keyof GlobalShortcutsDto | null) => void;
  onResetDefaults: () => void;
}

export function ShortcutsSection({
  shortcuts,
  recordingShortcut,
  onToggleRecord,
  onResetDefaults,
}: ShortcutsSectionProps) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sky-300 uppercase">
          <Keyboard className="h-4 w-4" />
          自定义全局快捷键（全屏游戏 / 潜行模式均生效）
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/8 px-2 py-1 text-[11px] font-medium text-white/70 transition hover:bg-white/15 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          恢复默认
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 rounded-2xl bg-white/5 p-4 text-xs sm:grid-cols-2">
        {SHORTCUT_ITEMS.map((sc) => {
          const isRecording = recordingShortcut === sc.key;
          const combo = shortcuts?.[sc.key] ?? DEFAULT_GLOBAL_SHORTCUTS[sc.key];
          return (
            <div
              key={sc.key}
              className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="font-semibold text-white/90">{sc.label}</p>
                <p className="truncate text-[10px] text-white/40">{sc.hint}</p>
              </div>
              <button
                type="button"
                onClick={() => onToggleRecord(isRecording ? null : sc.key)}
                className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
                  isRecording
                    ? "animate-pulse bg-sky-400/25 text-sky-200 ring-1 ring-sky-300/60"
                    : "bg-white/10 text-white/90 hover:bg-white/18"
                }`}
                title="点击后按下新组合键（Esc 取消）"
              >
                {isRecording ? "请按组合键..." : formatShortcutLabel(combo)}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

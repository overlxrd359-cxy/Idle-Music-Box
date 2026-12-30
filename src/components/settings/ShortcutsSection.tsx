import { RotateCcw } from "lucide-react";
import { DEFAULT_GLOBAL_SHORTCUTS, formatShortcutLabel } from "@/lib/shortcuts";
import type { GlobalShortcutsDto } from "@/types/player";

const SHORTCUT_ITEMS: Array<{
  key: keyof GlobalShortcutsDto;
  label: string;
}> = [
  { key: "playPause", label: "播放 / 暂停" },
  { key: "nextTrack", label: "下一首" },
  { key: "prevTrack", label: "上一首" },
  { key: "toggleStealth", label: "潜行 / 唤出窗口" },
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
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-white/45">点击按键即可录制新组合，Esc 取消</p>
        <button
          type="button"
          onClick={onResetDefaults}
          className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1 text-[11px] font-medium text-white/70 transition hover:bg-white/15 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          恢复默认
        </button>
      </div>

      <div className="divide-y divide-white/[0.06] border-t border-white/[0.07]">
        {SHORTCUT_ITEMS.map((sc) => {
          const isRecording = recordingShortcut === sc.key;
          const combo = shortcuts?.[sc.key] ?? DEFAULT_GLOBAL_SHORTCUTS[sc.key];
          return (
            <div key={sc.key} className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-semibold text-white/90">{sc.label}</span>
              <button
                type="button"
                onClick={() => onToggleRecord(isRecording ? null : sc.key)}
                className={`min-w-28 cursor-pointer rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                  isRecording
                    ? "theme-accent-pill animate-pulse"
                    : "bg-white/10 text-white/90 hover:bg-white/16"
                }`}
              >
                {isRecording ? "请按组合键..." : formatShortcutLabel(combo)}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

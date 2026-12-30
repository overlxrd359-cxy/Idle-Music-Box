import { RefreshCw, Sparkles } from "lucide-react";
import { NordicSwitch } from "@/components/ui/NordicSwitch";
import type { UpdateCheckResultDto } from "@/lib/tauri";

interface UpdateCenterSectionProps {
  appVersion: string;
  updateResult: UpdateCheckResultDto | null;
  checkingUpdates: boolean;
  autoCheckUpdates: boolean;
  stealthCount: number;
  scrobbleCount: number;
  scrobbleMins: number;
  onOpenWhatsNew: () => void;
  onOpenDownloadPage: () => void;
  onCheckUpdates: () => void;
  onToggleAutoCheck: (enabled: boolean) => void;
}

export function UpdateCenterSection({
  appVersion,
  updateResult,
  checkingUpdates,
  autoCheckUpdates,
  stealthCount,
  scrobbleCount,
  scrobbleMins,
  onOpenWhatsNew,
  onOpenDownloadPage,
  onCheckUpdates,
  onToggleAutoCheck,
}: UpdateCenterSectionProps) {
  return (
    <div className="divide-y divide-white/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-white">Idle Music Box</span>
            <span className="theme-accent-subtle rounded px-1.5 py-0.5 font-mono text-[11px] font-bold">
              v{appVersion}
            </span>
            {updateResult?.hasUpdate && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                新版本 v{updateResult.latestVersion}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-white/45">覆盖安装自动保留登录态与配置</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenWhatsNew}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-xs font-semibold text-white/85 transition hover:bg-white/15"
          >
            <Sparkles className="theme-accent-text h-3.5 w-3.5" />
            更新亮点
          </button>
          {updateResult?.hasUpdate && (
            <button
              type="button"
              onClick={onOpenDownloadPage}
              className="cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:opacity-90"
            >
              去下载
            </button>
          )}
          <button
            type="button"
            disabled={checkingUpdates}
            onClick={onCheckUpdates}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/85 transition hover:bg-white/15 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdates ? "animate-spin" : ""}`} />
            {checkingUpdates ? "检查中" : "检查更新"}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 py-4">
        <div>
          <p className="text-xs font-semibold text-white">启动时检查更新</p>
          <p className="mt-0.5 text-[11px] text-white/45">关闭即零自动联网</p>
        </div>
        <NordicSwitch
          checked={autoCheckUpdates}
          onChange={onToggleAutoCheck}
          ariaLabel="启动时检查更新"
        />
      </div>

      <div className="grid grid-cols-3 gap-4 pt-4">
        <div>
          <p className="text-[11px] text-white/45">本次潜行</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
            {stealthCount}
            <span className="ml-1 font-sans text-[11px] font-normal text-white/45">次</span>
          </p>
        </div>
        <div>
          <p className="text-[11px] text-white/45">已同步打卡</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
            {scrobbleCount}
            <span className="ml-1 font-sans text-[11px] font-normal text-white/45">首</span>
          </p>
        </div>
        <div>
          <p className="text-[11px] text-white/45">同步时长</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
            {scrobbleMins}
            <span className="ml-1 font-sans text-[11px] font-normal text-white/45">分钟</span>
          </p>
        </div>
      </div>
    </div>
  );
}

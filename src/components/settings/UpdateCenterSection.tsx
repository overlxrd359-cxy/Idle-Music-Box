import { ArrowUpCircle, RefreshCw, Sparkles } from "lucide-react";
import type { UpdateCheckResultDto } from "@/lib/tauri";

interface UpdateCenterSectionProps {
  appVersion: string;
  updateResult: UpdateCheckResultDto | null;
  checkingUpdates: boolean;
  autoCheckUpdates: boolean;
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
  onOpenWhatsNew,
  onOpenDownloadPage,
  onCheckUpdates,
  onToggleAutoCheck,
}: UpdateCenterSectionProps) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-teal-300 uppercase">
        <ArrowUpCircle className="h-4 w-4" />
        版本与软件更新
      </div>

      <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-4 py-3">
        <div>
          <p className="font-semibold text-white">
            当前版本 <span className="font-mono text-teal-300">v{appVersion}</span>
            {updateResult?.hasUpdate && (
              <span className="ml-2 rounded-md bg-teal-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-200">
                发现 v{updateResult.latestVersion}
              </span>
            )}
          </p>
          <p className="text-xs text-white/50">
            仅查询公开版本号，更新跳转浏览器下载覆盖安装，不丢登录与设置
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenWhatsNew}
            className="flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-teal-200 transition hover:bg-white/18"
          >
            <Sparkles className="h-3.5 w-3.5" />
            更新亮点
          </button>
          {updateResult?.hasUpdate && (
            <button
              type="button"
              onClick={onOpenDownloadPage}
              className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:brightness-95"
            >
              去下载
            </button>
          )}
          <button
            type="button"
            disabled={checkingUpdates}
            onClick={onCheckUpdates}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-white/18 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdates ? "animate-spin" : ""}`} />
            {checkingUpdates ? "检查中..." : "检查更新"}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
        <div>
          <p className="font-semibold text-white">启动时自动提醒新版本（默认关闭）</p>
          <p className="text-xs text-white/50">
            开启后启动时每 24 小时最多检查 1 次 GitHub 公开版本；关闭即零静默联网
          </p>
        </div>
        <input
          type="checkbox"
          checked={autoCheckUpdates}
          onChange={(e) => onToggleAutoCheck(e.target.checked)}
          className="h-4 w-4 cursor-pointer accent-teal-400"
        />
      </div>
    </section>
  );
}

import { ArrowUpRight, Sparkles, ShieldCheck, X } from "lucide-react";
import { useUpdateStore } from "@/stores/useUpdateStore";

export function UpdateModal() {
  const isOpen = useUpdateStore((s) => s.isModalOpen);
  const setOpen = useUpdateStore((s) => s.setModalOpen);
  const result = useUpdateStore((s) => s.result);
  const openDownloadPage = useUpdateStore((s) => s.openDownloadPage);

  if (!isOpen || !result || !result.hasUpdate) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-400/15 text-teal-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                发现新版本 v{result.latestVersion}
              </h3>
              <p className="text-[11px] text-white/45">
                当前版本 v{result.currentVersion} → 最新版 v{result.latestVersion}
              </p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
          {result.notes ? (
            <div className="max-h-56 overflow-y-auto rounded-2xl bg-white/5 p-4 leading-relaxed whitespace-pre-wrap text-white/80">
              {result.notes}
            </div>
          ) : (
            <p className="rounded-2xl bg-white/5 p-4 text-white/70">
              新版本已发布，包含性能优化与体验更新，欢迎前往下载最新版本。
            </p>
          )}

          <div className="flex items-start gap-2 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-[11px] leading-relaxed text-white/50">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80" />
            <span>
              为保障安全与轻量，软件不会自动下载执行安装包；前往下载新版直接覆盖安装即可，你的网易云登录态与设置均会自动保留。
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/8 px-6 py-4">
          <button
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-xl bg-white/8 px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/14 hover:text-white"
          >
            稍后提醒
          </button>
          <button
            onClick={() => {
              void openDownloadPage();
              setOpen(false);
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-95"
          >
            前往下载新版
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

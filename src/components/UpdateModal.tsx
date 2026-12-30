import { ArrowUpRight, X } from "lucide-react";
import { useUpdateStore } from "@/stores/useUpdateStore";

export function UpdateModal() {
  const isOpen = useUpdateStore((s) => s.isModalOpen);
  const setOpen = useUpdateStore((s) => s.setModalOpen);
  const result = useUpdateStore((s) => s.result);
  const openDownloadPage = useUpdateStore((s) => s.openDownloadPage);

  if (!isOpen || !result?.hasUpdate) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel surface-enter flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-sm font-bold text-white">新版本 v{result.latestVersion}</h3>
            <span className="font-mono text-[11px] text-white/45">
              当前 v{result.currentVersion}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 text-xs">
          {result.notes ? (
            <div className="max-h-60 overflow-y-auto leading-relaxed whitespace-pre-wrap text-white/80">
              {result.notes}
            </div>
          ) : (
            <p className="text-white/70">包含性能优化与体验更新，下载覆盖安装即可保留全部设置。</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/8 px-5 py-3.5">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg bg-white/8 px-3.5 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/14 hover:text-white"
          >
            稍后
          </button>
          <button
            type="button"
            onClick={() => {
              void openDownloadPage();
              setOpen(false);
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
          >
            前往下载
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

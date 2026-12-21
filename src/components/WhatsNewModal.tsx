import { Check, Sparkles, X } from "lucide-react";
import { getHighlightsForVersion } from "@/data/releaseHighlights";

interface WhatsNewModalProps {
  isOpen: boolean;
  version: string;
  isUpgrade: boolean;
  onDismiss: () => void;
}

export function WhatsNewModal({
  isOpen,
  version,
  isUpgrade,
  onDismiss,
}: WhatsNewModalProps) {
  if (!isOpen) return null;

  const entry = getHighlightsForVersion(version);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/62 p-4 backdrop-blur-sm"
      onClick={onDismiss}
    >
      <div
        className="glass-panel flex max-h-[84vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-white/8 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-400/16 text-teal-300 ring-1 ring-teal-300/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-teal-400/18 px-2 py-0.5 font-mono text-[11px] font-bold text-teal-200">
                  v{entry.version}
                </span>
                <span className="text-[11px] font-medium text-white/50">
                  {isUpgrade ? "已更新至最新版本" : "版本更新亮点"}
                </span>
              </div>
              <h3 className="mt-1 text-base font-extrabold tracking-tight text-white">
                {entry.headline}
              </h3>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="cursor-pointer rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
            aria-label="关闭更新说明"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
          <p className="text-xs leading-relaxed text-white/60">{entry.subtitle}</p>

          <div className="space-y-2.5">
            {entry.items.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/6 bg-white/5 px-4 py-3"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-teal-300">
                    {item.tag}
                  </span>
                  <h4 className="text-xs font-bold text-white">{item.title}</h4>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-white/60">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/8 px-6 py-4">
          <p className="text-[11px] text-white/40">
            随时可在「设置 → 版本与软件更新」中重看
          </p>
          <button
            onClick={onDismiss}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white/90"
          >
            <Check className="h-3.5 w-3.5" />
            知道了，开始听歌
          </button>
        </div>
      </div>
    </div>
  );
}

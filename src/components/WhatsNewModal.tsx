import { Check, X } from "lucide-react";
import { getHighlightsForVersion } from "@/data/releaseHighlights";

interface WhatsNewModalProps {
  isOpen: boolean;
  version: string;
  isUpgrade: boolean;
  onDismiss: () => void;
}

export function WhatsNewModal({ isOpen, version, isUpgrade, onDismiss }: WhatsNewModalProps) {
  if (!isOpen) return null;

  const entry = getHighlightsForVersion(version);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/58 p-4 backdrop-blur-sm"
      onClick={onDismiss}
    >
      <div
        className="glass-panel surface-enter flex max-h-[84vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-white/8 px-6 py-4.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="theme-accent-subtle rounded px-1.5 py-0.5 font-mono text-[11px] font-bold">
                v{entry.version}
              </span>
              {isUpgrade && <span className="text-[11px] text-white/45">已更新</span>}
            </div>
            <h3 className="mt-1.5 text-base font-extrabold tracking-tight text-white">
              {entry.headline}
            </h3>
            {entry.subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-white/55">{entry.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="cursor-pointer rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
            aria-label="关闭更新说明"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-white/[0.06] overflow-y-auto px-6 py-2">
          {entry.items.map((item) => (
            <div key={item.title} className="py-3.5">
              <div className="flex items-center gap-2">
                <span className="theme-accent-text font-mono text-[10px] font-bold">
                  {item.tag}
                </span>
                <h4 className="text-[13px] font-bold text-white">{item.title}</h4>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-white/60">{item.description}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end border-t border-white/8 px-6 py-3.5">
          <button
            type="button"
            onClick={onDismiss}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
          >
            <Check className="h-3.5 w-3.5" />
            开始听歌
          </button>
        </div>
      </div>
    </div>
  );
}

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore } from "@/stores/useToastStore";

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 px-4">
      {toasts.map((toast) => {
        const tone =
          toast.kind === "error"
            ? "border-rose-400/35 bg-rose-950/85 text-rose-100"
            : toast.kind === "success"
              ? "border-emerald-400/30 bg-emerald-950/80 text-emerald-100"
              : "border-white/15 bg-slate-900/88 text-white/95";

        const Icon =
          toast.kind === "error"
            ? AlertCircle
            : toast.kind === "success"
              ? CheckCircle2
              : Info;

        const iconColor =
          toast.kind === "error"
            ? "text-rose-300"
            : toast.kind === "success"
              ? "text-emerald-300"
              : "text-teal-300";

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-xl transition-all ${tone}`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
            <span className="leading-snug">{toast.message}</span>
            <button
              onClick={() => dismissToast(toast.id)}
              className="ml-1 cursor-pointer rounded-md p-0.5 text-white/45 transition hover:bg-white/10 hover:text-white"
              aria-label="关闭提示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

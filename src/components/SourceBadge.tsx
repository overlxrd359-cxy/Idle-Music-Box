import type { TrackSource } from "@/types/player";

export function resolveTrackSource(
  source?: TrackSource,
  neteaseId?: number | null,
  qqMid?: string | null,
): TrackSource {
  if (source === "qq" || source === "netease" || source === "local") {
    return source;
  }
  if (qqMid) return "qq";
  if (neteaseId) return "netease";
  return "local";
}

export function SourceBadge({
  source,
  neteaseId,
  qqMid,
}: {
  source?: TrackSource;
  neteaseId?: number | null;
  qqMid?: string | null;
}) {
  const resolved = resolveTrackSource(source, neteaseId, qqMid);

  if (resolved === "qq") {
    return (
      <span className="shrink-0 rounded bg-emerald-500/18 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-emerald-300 ring-1 ring-emerald-400/25">
        QQ
      </span>
    );
  }
  if (resolved === "netease") {
    return (
      <span className="shrink-0 rounded bg-rose-500/16 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-rose-200 ring-1 ring-rose-400/20">
        网易
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded bg-sky-500/16 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-sky-200 ring-1 ring-sky-400/20">
      本地
    </span>
  );
}

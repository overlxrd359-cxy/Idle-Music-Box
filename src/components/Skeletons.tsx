/**
 * Lightweight optical-glass shimmer skeletons for async detail & search loading states.
 * Automatically pauses shimmer under `.visual-lite`, window blur, and `prefers-reduced-motion`.
 */
const SKELETON_SLOTS = [
  "s01",
  "s02",
  "s03",
  "s04",
  "s05",
  "s06",
  "s07",
  "s08",
  "s09",
  "s10",
  "s11",
  "s12",
] as const;

export function TrackRowsSkeleton({ rows = 8 }: { rows?: number }) {
  const keys = SKELETON_SLOTS.slice(0, Math.min(rows, SKELETON_SLOTS.length));
  return (
    <div role="status" className="space-y-2" aria-busy="true" aria-label="正在加载曲目列表">
      {keys.map((slotKey) => (
        <div
          key={`row-${slotKey}`}
          className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.03] px-3 py-2.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <div className="skeleton-shimmer h-3 w-5 rounded" />
            <div className="skeleton-shimmer h-11 w-11 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="skeleton-shimmer h-3.5 w-44 max-w-[60%] rounded" />
              <div className="skeleton-shimmer h-2.5 w-28 max-w-[40%] rounded" />
            </div>
          </div>
          <div className="skeleton-shimmer hidden h-3 w-32 rounded md:block" />
          <div className="skeleton-shimmer h-3 w-10 rounded" />
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 10 }: { count?: number }) {
  const keys = SKELETON_SLOTS.slice(0, Math.min(count, SKELETON_SLOTS.length));
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="正在加载列表"
      className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5"
    >
      {keys.map((slotKey) => (
        <div key={`card-${slotKey}`} className="space-y-2.5">
          <div className="skeleton-shimmer aspect-square w-full rounded-xl" />
          <div className="skeleton-shimmer h-3.5 w-4/5 rounded" />
          <div className="skeleton-shimmer h-2.5 w-1/2 rounded" />
        </div>
      ))}
    </div>
  );
}

export function DetailViewSkeleton() {
  return (
    <div
      role="status"
      className="mx-auto max-w-[1200px] space-y-10 pb-14"
      aria-busy="true"
      aria-label="正在加载"
    >
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
        <div className="skeleton-shimmer h-56 w-56 shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-3">
          <div className="skeleton-shimmer h-3 w-28 rounded" />
          <div className="skeleton-shimmer h-9 w-72 max-w-[85%] rounded-lg" />
          <div className="skeleton-shimmer h-3.5 w-96 max-w-full rounded" />
          <div className="skeleton-shimmer h-3 w-40 rounded" />
          <div className="mt-5 flex gap-3 pt-2">
            <div className="skeleton-shimmer h-10 w-28 rounded-xl" />
            <div className="skeleton-shimmer h-10 w-24 rounded-xl" />
          </div>
        </div>
      </div>
      <TrackRowsSkeleton rows={8} />
    </div>
  );
}

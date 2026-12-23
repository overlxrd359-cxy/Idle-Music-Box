interface ChristmasWelcomeHeaderProps {
  nickname?: string | null;
  holidayActive: boolean;
  providerBadge?: string;
}

/**
 * Home greeting header:
 * - Holiday mode: cinematic two-line metallic-gold cursive "Merry Christmas" + warm subtitle
 * - Standard mode: crisp "Welcome, {nickname}"
 */
export function ChristmasWelcomeHeader({
  nickname,
  holidayActive,
  providerBadge,
}: ChristmasWelcomeHeaderProps) {
  if (!holidayActive) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[30px] font-extrabold tracking-tight text-white">
          {nickname
            ? `Welcome, ${nickname}`
            : providerBadge
              ? `Welcome · ${providerBadge}`
              : "Welcome"}
        </h2>
        {providerBadge && (
          <span className="rounded-full bg-emerald-500/18 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            {providerBadge}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="xmas-merry-script pr-2 text-[40px] leading-[1.12] sm:text-[46px]">
          Merry Christmas
        </h2>
        <span aria-hidden="true" className="xmas-star-twinkle text-sm text-amber-200">
          ✦
        </span>
        {providerBadge && (
          <span className="rounded-full bg-emerald-500/18 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            {providerBadge}
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/14 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/30">
          🎄 圣诞极光限定
        </span>
      </div>
      <p className="text-xs font-medium tracking-wide text-white/65">
        {nickname
          ? `圣诞快乐，${nickname} · 愿极光与无损音乐陪你度过温暖冬夜`
          : "圣诞快乐 · 愿极光与无损音乐陪你度过温暖冬夜"}
      </p>
    </div>
  );
}

import { getTimeAwareGreeting } from "@/lib/uiHelpers";

interface ChristmasWelcomeHeaderProps {
  nickname?: string | null;
  holidayActive: boolean;
}

/**
 * Home greeting header:
 * - Holiday mode: warm metallic-gold "Merry Christmas" script
 * - Standard mode: time-of-day natural Chinese greeting (Rule 12)
 */
export function ChristmasWelcomeHeader({ nickname, holidayActive }: ChristmasWelcomeHeaderProps) {
  if (!holidayActive) {
    return (
      <h2 className="text-[28px] font-extrabold tracking-tight text-white">
        {getTimeAwareGreeting(nickname)}
      </h2>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="xmas-merry-script pr-2 text-[38px] leading-[1.12] sm:text-[44px]">
        Merry Christmas
      </h2>
      <p className="text-xs font-medium text-white/60">
        {nickname ? `圣诞快乐，${nickname}` : "圣诞快乐"}
      </p>
    </div>
  );
}

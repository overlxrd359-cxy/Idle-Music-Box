import { type CSSProperties, useRef, useState } from "react";
import { pickNextHolidayGreeting } from "@/lib/holiday";
import { useToastStore } from "@/stores/useToastStore";

/**
 * Silky semi-translucent frosted snowdrift contour resting gently above the PlayerBar top edge.
 * Strictly pointer-events-none so the full-width seekbar remains 100% responsive.
 */
export function PlayerBarSnowCap() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-[12px] z-10 h-[14px] overflow-hidden"
    >
      <svg viewBox="0 0 1200 20" preserveAspectRatio="none" className="h-full w-full" fill="none">
        <defs>
          <linearGradient id="xmasSnowFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(241, 249, 255, 0.42)" />
            <stop offset="55%" stopColor="rgba(224, 242, 254, 0.20)" />
            <stop offset="100%" stopColor="rgba(224, 242, 254, 0.02)" />
          </linearGradient>
          <linearGradient id="xmasSnowRim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(186, 230, 253, 0.25)" />
            <stop offset="30%" stopColor="rgba(255, 255, 255, 0.65)" />
            <stop offset="65%" stopColor="rgba(153, 246, 228, 0.55)" />
            <stop offset="100%" stopColor="rgba(224, 242, 254, 0.30)" />
          </linearGradient>
        </defs>
        <path
          d="M 0 15 C 65 4, 140 13, 220 9 C 310 5, 380 16, 470 8 C 560 2, 645 14, 740 8 C 825 3, 915 15, 1005 7 C 1080 2, 1145 11, 1200 13 L 1200 20 L 0 20 Z"
          fill="url(#xmasSnowFill)"
        />
        <path
          d="M 0 15 C 65 4, 140 13, 220 9 C 310 5, 380 16, 470 8 C 560 2, 645 14, 740 8 C 825 3, 915 15, 1005 7 C 1080 2, 1145 11, 1200 13"
          stroke="url(#xmasSnowRim)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

const SPARKLE_VECTORS = [
  { tx: "-18px", ty: "-22px", color: "#fde68a" },
  { tx: "-8px", ty: "-28px", color: "#5eead4" },
  { tx: "6px", ty: "-30px", color: "#fef3c7" },
  { tx: "18px", ty: "-22px", color: "#fb7185" },
  { tx: "-22px", ty: "-10px", color: "#7dd3fc" },
  { tx: "22px", ty: "-10px", color: "#fde68a" },
  { tx: "-12px", ty: "-16px", color: "#ffffff" },
  { tx: "12px", ty: "-16px", color: "#99f6e4" },
];

/**
 * Clickable miniature handcrafted Nordic Christmas tree perched on PlayerBar.
 * Clicking triggers a joyful bounce, starlight sparkle burst, and a festive music greeting Toast.
 */
export function InteractiveChristmasTree() {
  const showToast = useToastStore((s) => s.showToast);
  const [burstKey, setBurstKey] = useState(0);
  const [bouncing, setBouncing] = useState(false);
  const lastGreetingIdxRef = useRef(-1);

  const handleClick = () => {
    const picked = pickNextHolidayGreeting(lastGreetingIdxRef.current);
    lastGreetingIdxRef.current = picked.index;
    setBurstKey((k) => k + 1);
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 480);
    showToast(picked.message, "info", 3800);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title="点点北欧圣诞树 · 领取冬日音乐祝福彩蛋"
      aria-label="点亮圣诞树领取祝福彩蛋"
      className="group relative flex h-10 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition hover:bg-white/8 focus:outline-none"
    >
      {/* Subtle warm starlight aura behind the tree */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full bg-emerald-400/12 blur-md transition group-hover:bg-amber-300/20"
      />

      {/* Starlight sparkle burst particles on click */}
      {burstKey > 0 && (
        <span
          key={burstKey}
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2"
        >
          {SPARKLE_VECTORS.map((sp) => {
            const style = {
              "--tx": sp.tx,
              "--ty": sp.ty,
              backgroundColor: sp.color,
              boxShadow: `0 0 6px ${sp.color}`,
            } as CSSProperties;
            return (
              <span
                key={`${sp.tx}-${sp.ty}`}
                className="xmas-sparkle-dot absolute h-1.5 w-1.5 rounded-full"
                style={style}
              />
            );
          })}
        </span>
      )}

      <svg
        viewBox="0 0 36 42"
        className={`relative h-9 w-8 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-110 ${
          bouncing ? "xmas-tree-pop" : ""
        }`}
        fill="none"
      >
        <defs>
          <linearGradient
            id="xmasPineTop"
            x1="18"
            y1="7"
            x2="18"
            y2="21"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#34d399" />
            <stop offset="1" stopColor="#0f766e" />
          </linearGradient>
          <linearGradient
            id="xmasPineMid"
            x1="18"
            y1="15"
            x2="18"
            y2="29"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#14b8a6" />
            <stop offset="1" stopColor="#115e59" />
          </linearGradient>
          <linearGradient
            id="xmasPineBot"
            x1="18"
            y1="22"
            x2="18"
            y2="36"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#0d9488" />
            <stop offset="1" stopColor="#134e4a" />
          </linearGradient>
        </defs>

        {/* Ground snow shadow */}
        <ellipse cx="18" cy="39.2" rx="10.5" ry="2.2" fill="rgba(224, 242, 254, 0.32)" />
        {/* Trunk */}
        <rect x="15.6" y="34" width="4.8" height="5" rx="1.2" fill="#92400e" />

        {/* Layered Nordic Pine */}
        <path d="M18 21 L5 35.5 H31 Z" fill="url(#xmasPineBot)" />
        <path d="M18 14 L7.5 27.5 H28.5 Z" fill="url(#xmasPineMid)" />
        <path d="M18 7.5 L10.5 19.5 H25.5 Z" fill="url(#xmasPineTop)" />

        {/* Frosted snow highlights on branch tips */}
        <path
          d="M11 19 Q14.5 17.6 18 19.2 Q21.5 17.6 25 19"
          stroke="rgba(240, 249, 255, 0.72)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M8 27 Q13 25.2 18 27.2 Q23 25.2 28 27"
          stroke="rgba(240, 249, 255, 0.62)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />

        {/* Delicate ornaments */}
        <circle cx="15" cy="17" r="1.4" fill="#fde68a" />
        <circle cx="21.5" cy="23.5" r="1.5" fill="#fb7185" />
        <circle cx="13.5" cy="24.5" r="1.35" fill="#7dd3fc" />
        <circle cx="19" cy="31" r="1.5" fill="#fde68a" />
        <circle cx="11.5" cy="32.2" r="1.3" fill="#fb7185" />
        <circle cx="24.5" cy="31.8" r="1.3" fill="#5eead4" />

        {/* Glowing Nordic Star Topper */}
        <circle cx="18" cy="5.2" r="4.6" fill="rgba(253, 230, 138, 0.28)" />
        <path
          d="M18 1.5 L19.1 4.1 L22 4.3 L19.7 6.1 L20.4 8.9 L18 7.3 L15.6 8.9 L16.3 6.1 L14 4.3 L16.9 4.1 Z"
          fill="#fde68a"
        />
      </svg>
    </button>
  );
}

/**
 * Miniature handcrafted Snowman & Gingerbread Man charms peeking gently on PlayerBar edges.
 * Hidden below `xl` breakpoint so narrow windows stay completely uncluttered.
 */
export function PlayerBarHolidayCharms() {
  return (
    <>
      {/* Left edge: Little Nordic Snowman */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 hidden opacity-75 xl:block"
      >
        <svg
          viewBox="0 0 28 32"
          className="h-7 w-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
          fill="none"
        >
          {/* Body */}
          <circle cx="14" cy="22.5" r="7.2" fill="#f0f9ff" />
          <circle cx="14" cy="12.2" r="5" fill="#f8fafc" />
          {/* Cozy red-teal scarf */}
          <rect x="9.5" y="15.8" width="9" height="2.4" rx="1.2" fill="#f43f5e" />
          <path d="M16.2 17.5 L18.5 22 L16.1 22.3 L14.5 18 Z" fill="#fb7185" />
          {/* Eyes & rosy cheeks */}
          <circle cx="12.3" cy="11.3" r="0.8" fill="#0f172a" />
          <circle cx="15.7" cy="11.3" r="0.8" fill="#0f172a" />
          <circle cx="11.1" cy="12.8" r="0.9" fill="#fda4af" opacity="0.65" />
          <circle cx="16.9" cy="12.8" r="0.9" fill="#fda4af" opacity="0.65" />
          {/* Carrot nose */}
          <path d="M14 12.1 L17.4 13 L14 13.5 Z" fill="#fb923c" />
          {/* Buttons */}
          <circle cx="14" cy="21" r="0.8" fill="#334155" />
          <circle cx="14" cy="24.2" r="0.8" fill="#334155" />
          {/* Tiny winter beanie */}
          <path d="M9.6 8.8 C10.4 5.2, 17.6 5.2, 18.4 8.8 Z" fill="#0d9488" />
          <rect x="9" y="8.2" width="10" height="1.7" rx="0.85" fill="#e2e8f0" />
          <circle cx="14" cy="4.8" r="1.4" fill="#fde68a" />
        </svg>
      </div>

      {/* Right edge: Little Gingerbread Man */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1.5 bottom-1.5 hidden opacity-75 xl:block"
      >
        <svg
          viewBox="0 0 28 32"
          className="h-7 w-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
          fill="none"
        >
          {/* Head */}
          <circle cx="14" cy="9.5" r="5" fill="#b45309" />
          {/* Arms & Torso & Legs */}
          <rect x="6.2" y="14.2" width="15.6" height="4.2" rx="2.1" fill="#b45309" />
          <rect x="10.2" y="14" width="7.6" height="10" rx="3" fill="#b45309" />
          <rect x="9.6" y="21.5" width="3.8" height="7.5" rx="1.9" fill="#b45309" />
          <rect x="14.6" y="21.5" width="3.8" height="7.5" rx="1.9" fill="#b45309" />
          {/* Royal icing trim on wrists & ankles */}
          <path
            d="M7.6 15.2 V17.4 M20.4 15.2 V17.4 M10.4 26.8 H12.6 M15.4 26.8 H17.6"
            stroke="#fffbeb"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Eyes & icing smile */}
          <circle cx="12.2" cy="8.7" r="0.85" fill="#fffbeb" />
          <circle cx="15.8" cy="8.7" r="0.85" fill="#fffbeb" />
          <path
            d="M12.2 11.1 Q14 12.6 15.8 11.1"
            stroke="#fffbeb"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
          {/* Mint bow tie & candy buttons */}
          <path
            d="M11.6 14.3 L14 15.3 L16.4 14.3 L16.4 16.5 L14 15.5 L11.6 16.5 Z"
            fill="#34d399"
          />
          <circle cx="14" cy="19.1" r="1.05" fill="#fb7185" />
          <circle cx="14" cy="22.1" r="1.05" fill="#fde68a" />
        </svg>
      </div>
    </>
  );
}

/**
 * Cute tilted miniature Santa hat perched on the top-left corner of an album cover.
 */
export function CoverSantaHat({ size = "sm" }: { size?: "sm" | "lg" }) {
  const dims = size === "lg" ? "-top-5 -left-4 h-12 w-12" : "-top-2.5 -left-2 h-6 w-6";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 32"
      className={`pointer-events-none absolute z-20 -rotate-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.55)] ${dims}`}
      fill="none"
    >
      {/* Velvet crimson hat body */}
      <path d="M6 22 C8 10, 17 4, 27 7 C22 10, 22 15, 25 21 Z" fill="#e11d48" />
      <path
        d="M9 19 C11 11, 17 6.5, 25 7.5"
        stroke="rgba(255, 228, 230, 0.35)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Fluffy white fur brim */}
      <rect x="4" y="19.5" width="23" height="5.5" rx="2.75" fill="#f8fafc" />
      {/* Hanging pom-pom */}
      <circle cx="29" cy="8.5" r="3.4" fill="#ffffff" />
    </svg>
  );
}

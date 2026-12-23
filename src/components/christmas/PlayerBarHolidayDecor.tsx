import { type CSSProperties, useRef, useState } from "react";
import { CHRISTMAS_ASSETS } from "@/components/christmas/christmasAssets";
import { pickNextHolidayGreeting } from "@/lib/holiday";
import { useToastStore } from "@/stores/useToastStore";

const SPARKLE_VECTORS = [
  { tx: "-26px", ty: "-28px", color: "#fde68a" },
  { tx: "-12px", ty: "-38px", color: "#5eead4" },
  { tx: "10px", ty: "-40px", color: "#fef3c7" },
  { tx: "26px", ty: "-28px", color: "#fb7185" },
  { tx: "-32px", ty: "-12px", color: "#7dd3fc" },
  { tx: "32px", ty: "-12px", color: "#fde68a" },
  { tx: "-18px", ty: "-20px", color: "#ffffff" },
  { tx: "18px", ty: "-20px", color: "#99f6e4" },
  { tx: "0px", ty: "-44px", color: "#fde68a" },
  { tx: "-22px", ty: "-34px", color: "#fb7185" },
  { tx: "22px", ty: "-34px", color: "#7dd3fc" },
  { tx: "0px", ty: "-24px", color: "#ffffff" },
];

/**
 * 3D powdery alpine snowdrift ledge with translucent crystal icicles resting along the PlayerBar top rim.
 * Strictly pointer-events-none so full-width seekbar dragging stays 100% unobstructed.
 */
export function PlayerBarSnowCap() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-[23px] z-20 overflow-visible"
    >
      <img
        src={CHRISTMAS_ASSETS.snowbank}
        alt=""
        className="block h-[44px] w-full object-fill drop-shadow-[0_4px_12px_rgba(0,0,0,0.48)]"
      />
    </div>
  );
}

/**
 * 3D studio-rendered holiday diorama perched naturally on top of the PlayerBar snowbank:
 * - Bottom-right: tall glowing 3D Nordic Christmas tree (`108px`, clickable Easter egg!) + 3D gingerbread companion
 * - Bottom-left: 3D knitted-scarf snowman holding a warm glowing vintage brass lantern
 * Wrapper is strictly pointer-events-none; only the Christmas tree button accepts clicks.
 */
export function PlayerBarHolidayCharms() {
  const showToast = useToastStore((s) => s.showToast);
  const [burstKey, setBurstKey] = useState(0);
  const [bouncing, setBouncing] = useState(false);
  const lastGreetingIdxRef = useRef(-1);

  const handleTreeClick = () => {
    const picked = pickNextHolidayGreeting(lastGreetingIdxRef.current);
    lastGreetingIdxRef.current = picked.index;
    setBurstKey((k) => k + 1);
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 500);
    showToast(picked.message, "info", 3800);
  };

  return (
    <>
      {/* Bottom-Left: 3D Lantern Snowman */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[72px] left-4 z-30 hidden lg:block"
      >
        <div className="relative">
          <span className="xmas-warm-breath pointer-events-none absolute right-0 bottom-3 h-7 w-7 rounded-full bg-amber-400/45 blur-md" />
          <img
            src={CHRISTMAS_ASSETS.snowman}
            alt=""
            className="relative h-[68px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.58)]"
          />
        </div>
      </div>

      {/* Bottom-Right: 3D Gingerbread Man + Tall Clickable 3D Glowing Christmas Tree */}
      <div className="pointer-events-none absolute right-4 bottom-[72px] z-30 flex items-end gap-1">
        <img
          src={CHRISTMAS_ASSETS.gingerbread}
          alt=""
          aria-hidden="true"
          className="pointer-events-none hidden h-[50px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)] lg:block"
        />

        <button
          type="button"
          onClick={handleTreeClick}
          title="点点 3D 北欧圣诞树 · 撒星屑领冬日音乐祝福"
          aria-label="点亮圣诞树领取祝福彩蛋"
          className="pointer-events-auto group relative cursor-pointer border-0 bg-transparent p-0 transition-transform hover:scale-[1.04] focus:outline-none"
        >
          <span
            aria-hidden="true"
            className="xmas-warm-breath pointer-events-none absolute inset-2 rounded-full bg-amber-300/20 blur-xl transition group-hover:bg-amber-300/32"
          />

          {burstKey > 0 && (
            <span
              key={burstKey}
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2"
            >
              {SPARKLE_VECTORS.map((sp) => {
                const style = {
                  "--tx": sp.tx,
                  "--ty": sp.ty,
                  backgroundColor: sp.color,
                  boxShadow: `0 0 7px ${sp.color}`,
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

          <img
            src={CHRISTMAS_ASSETS.tree}
            alt="3D 北欧圣诞树"
            className={`relative h-[108px] w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.62)] ${
              bouncing ? "xmas-tree-pop" : ""
            }`}
          />
        </button>
      </div>
    </>
  );
}

/**
 * 3D crushed-velvet & fluffy white sherpa Santa hat tilted snugly (-28deg) on the album cover corner.
 */
export function CoverSantaHat({ size = "sm" }: { size?: "sm" | "lg" }) {
  const layoutClass = size === "lg" ? "-top-7 -left-6 w-20" : "-top-3.5 -left-3.5 w-9";

  return (
    <img
      src={CHRISTMAS_ASSETS.hat}
      alt=""
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 h-auto drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)] ${layoutClass}`}
      style={{ transform: "rotate(-28deg)", transformOrigin: "55% 75%" }}
    />
  );
}

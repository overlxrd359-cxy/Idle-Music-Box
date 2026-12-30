import { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface SegmentedOption<T extends string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
  dotClassName?: string;
  title?: string;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "xs" | "sm" | "md";
  fullWidth?: boolean;
  className?: string;
  indicatorClassName?: string;
  activeTextClassName?: string;
}

/**
 * Frosted gliding segmented control (inspired by xiaxia-motion-library #37-04 lens indicator).
 * Measures active button geometry and slides a single GPU-composited pill behind it.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "sm",
  fullWidth = false,
  className = "",
  indicatorClassName = "bg-white/14 shadow-xs",
  activeTextClassName = "text-white",
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const activeBtn = buttonRefs.current[value];
    if (!activeBtn) {
      setIndicator((prev) => (prev.ready ? { left: 0, width: 0, ready: false } : prev));
      return;
    }
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  const sizeClass =
    size === "xs"
      ? "px-2.5 py-1 text-[11px] font-semibold"
      : size === "md"
        ? "px-3.5 py-1.5 text-[14px] font-bold"
        : "px-3 py-1.5 text-xs font-semibold";

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center rounded-xl bg-white/[0.06] p-0.5 ${
        fullWidth ? "w-full" : ""
      } ${className}`}
    >
      {indicator.ready && indicator.width > 0 && (
        <span
          aria-hidden="true"
          className={`segmented-pill pointer-events-none absolute top-0.5 bottom-0.5 rounded-[10px] ${indicatorClassName}`}
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
          }}
        />
      )}

      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <button
            key={opt.key}
            ref={(el) => {
              buttonRefs.current[opt.key] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            title={opt.title}
            onClick={() => onChange(opt.key)}
            className={`relative z-10 flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] transition-colors duration-200 ${
              fullWidth ? "flex-1" : ""
            } ${sizeClass} ${active ? activeTextClassName : "text-white/55 hover:text-white/88"}`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.dotClassName && (
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${opt.dotClassName}`} />
            )}
          </button>
        );
      })}
    </div>
  );
}

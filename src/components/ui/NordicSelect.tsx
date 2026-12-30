import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface NordicSelectOption {
  value: string;
  label: string;
  meta?: string;
}

interface NordicSelectProps {
  value: string;
  options: ReadonlyArray<NordicSelectOption>;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}

/**
 * Optical-glass custom dropdown replacing raw native `<select>`.
 * Full keyboard navigation (ArrowUp/ArrowDown/Enter/Escape), click-outside dismiss,
 * and consistent dark/light theme rendering without OS white popups.
 */
export function NordicSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = "",
}: NordicSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selectedIdx = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const selected = options[selectedIdx] ?? options[0];

  useEffect(() => {
    if (!open) return;
    setHighlightedIdx(selectedIdx);
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onMouseDown);
    return () => window.removeEventListener("mousedown", onMouseDown);
  }, [open, selectedIdx]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((i) => (i + 1) % Math.max(1, options.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((i) => (i - 1 + options.length) % Math.max(1, options.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = options[highlightedIdx];
      if (chosen) {
        onChange(chosen.value);
      }
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-left text-xs text-white transition hover:bg-white/[0.1] focus-visible:border-white/30 focus-visible:outline-none"
      >
        <span className="truncate font-medium">
          {selected?.label ?? ""}
          {selected?.meta ? (
            <span className="ml-1.5 text-[11px] font-normal text-white/45">{selected.meta}</span>
          ) : null}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-white/50 transition-transform duration-200 ${
            open ? "rotate-180 text-white" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="glass-panel surface-enter absolute right-0 left-0 z-40 mt-1.5 max-h-52 overflow-y-auto rounded-xl p-1 shadow-2xl"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIdx;
            return (
              <button
                key={opt.value || "__default__"}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIdx(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  isHighlighted ? "bg-white/12 text-white" : "text-white/80 hover:bg-white/8"
                }`}
              >
                <span className="min-w-0 truncate">
                  <span className={isSelected ? "font-semibold text-white" : ""}>{opt.label}</span>
                  {opt.meta && <span className="ml-1.5 text-[11px] text-white/45">{opt.meta}</span>}
                </span>
                {isSelected && <Check className="theme-accent-text h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

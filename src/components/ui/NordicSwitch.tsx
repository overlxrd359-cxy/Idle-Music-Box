/**
 * Tactile Nordic porcelain toggle switch (inspired by xiaxia-motion-library #40-02).
 * Pure CSS transform/width micro-stretch on press, zero runtime dependencies,
 * automatically honors reduced-motion & light/dark theme tokens.
 */
interface NordicSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}

export function NordicSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
}: NordicSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`nordic-switch group relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full p-[2px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 disabled:cursor-not-allowed disabled:opacity-40 ${
        checked ? "nordic-switch-on" : "nordic-switch-off"
      }`}
    >
      <span
        aria-hidden="true"
        className={`nordic-switch-thumb block h-[18px] w-[18px] rounded-full shadow-sm ${
          checked ? "translate-x-[18px] group-active:translate-x-[14px]" : "translate-x-0"
        } group-active:w-[22px]`}
      />
    </button>
  );
}

import type { GlobalShortcutsDto } from "@/types/player";

export const DEFAULT_GLOBAL_SHORTCUTS: GlobalShortcutsDto = {
  playPause: "Alt+Shift+P",
  nextTrack: "Alt+Shift+ArrowRight",
  prevTrack: "Alt+Shift+ArrowLeft",
  toggleStealth: "Alt+Shift+H",
};

const MODIFIER_CODES = new Set([
  "AltLeft",
  "AltRight",
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "MetaLeft",
  "MetaRight",
]);

const ALLOWED_SINGLE_FN = /^F([1-9]|1[0-2])$/;

/**
 * Convert a DOM KeyboardEvent into a normalized shortcut string understood by Rust `parse_shortcut_str`.
 * Returns `null` when only modifier keys are held or when the key is unsupported.
 */
export function keyboardEventToShortcut(e: {
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}): string | null {
  if (MODIFIER_CODES.has(e.code)) return null;

  let keyPart: string | null = null;
  if (/^Key[A-Z]$/.test(e.code)) {
    keyPart = e.code.slice(3);
  } else if (/^Digit[0-9]$/.test(e.code)) {
    keyPart = e.code.slice(5);
  } else if (
    e.code === "ArrowUp" ||
    e.code === "ArrowDown" ||
    e.code === "ArrowLeft" ||
    e.code === "ArrowRight" ||
    e.code === "Space" ||
    e.code === "BracketLeft" ||
    e.code === "BracketRight" ||
    e.code === "Minus" ||
    e.code === "Equal" ||
    e.code === "Comma" ||
    e.code === "Period" ||
    e.code === "Slash" ||
    ALLOWED_SINGLE_FN.test(e.code)
  ) {
    keyPart = e.code;
  }

  if (!keyPart) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");

  if (parts.length === 0 && !ALLOWED_SINGLE_FN.test(keyPart)) {
    return null;
  }

  parts.push(keyPart);
  return parts.join("+");
}

/**
 * Render a stored shortcut string with friendlier arrow/key glyphs for display.
 */
export function formatShortcutLabel(raw: string): string {
  return raw
    .split("+")
    .map((part) => {
      switch (part) {
        case "ArrowRight":
          return "→";
        case "ArrowLeft":
          return "←";
        case "ArrowUp":
          return "↑";
        case "ArrowDown":
          return "↓";
        case "BracketLeft":
          return "[";
        case "BracketRight":
          return "]";
        default:
          return part;
      }
    })
    .join(" + ");
}

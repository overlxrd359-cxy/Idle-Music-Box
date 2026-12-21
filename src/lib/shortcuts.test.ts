import { describe, expect, it } from "vitest";
import {
  formatShortcutLabel,
  keyboardEventToShortcut,
} from "@/lib/shortcuts";

describe("shortcuts helpers", () => {
  it("converts valid keyboard combos and rejects bare letters or modifier-only events", () => {
    expect(
      keyboardEventToShortcut({
        code: "KeyP",
        altKey: true,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
      }),
    ).toBe("Alt+Shift+P");

    expect(
      keyboardEventToShortcut({
        code: "ArrowRight",
        altKey: true,
        shiftKey: false,
        ctrlKey: true,
        metaKey: false,
      }),
    ).toBe("Ctrl+Alt+ArrowRight");

    expect(
      keyboardEventToShortcut({
        code: "F8",
        altKey: false,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
      }),
    ).toBe("F8");

    // Bare letter without modifier is rejected
    expect(
      keyboardEventToShortcut({
        code: "KeyP",
        altKey: false,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
      }),
    ).toBeNull();

    // Modifier-only press returns null
    expect(
      keyboardEventToShortcut({
        code: "AltLeft",
        altKey: true,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
      }),
    ).toBeNull();
  });

  it("formats arrow and bracket keys into friendly display labels", () => {
    expect(formatShortcutLabel("Alt+Shift+ArrowRight")).toBe("Alt + Shift + →");
    expect(formatShortcutLabel("Ctrl+Alt+ArrowLeft")).toBe("Ctrl + Alt + ←");
    expect(formatShortcutLabel("Alt+Shift+P")).toBe("Alt + Shift + P");
  });
});

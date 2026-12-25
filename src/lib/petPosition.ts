export interface PetPosition {
  x: number;
  y: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export const PET_STORAGE_KEY = "imb:xiao-uu-pos:v1";
export const PET_MIN_TOP_PX = 66;
export const PET_BOTTOM_CLEARANCE_PX = 96;
export const PET_EDGE_MARGIN_PX = 14;

/**
 * Clamp 小uu's top-left coordinates strictly inside the usable area between Navbar and PlayerBar.
 */
export function clampPetPosition(
  pos: PetPosition,
  viewport: ViewportSize,
  petSize: number,
): PetPosition {
  const maxX = Math.max(PET_EDGE_MARGIN_PX, viewport.width - petSize - PET_EDGE_MARGIN_PX);
  const maxY = Math.max(PET_MIN_TOP_PX, viewport.height - PET_BOTTOM_CLEARANCE_PX - petSize);
  const safeX = Number.isFinite(pos.x) ? pos.x : maxX;
  const safeY = Number.isFinite(pos.y) ? pos.y : maxY;
  return {
    x: Math.round(Math.min(maxX, Math.max(PET_EDGE_MARGIN_PX, safeX))),
    y: Math.round(Math.min(maxY, Math.max(PET_MIN_TOP_PX, safeY))),
  };
}

export const PET_BUBBLE_GAP_PX = 10;

export type PetBubbleSide = "top" | "right" | "left" | "bottom";
export type PetBubbleAlign = "start" | "center" | "end";

export interface PetBubblePlacement {
  side: PetBubbleSide;
  /** Horizontal alignment for top/bottom bubbles (ignored for side bubbles). */
  align: PetBubbleAlign;
}

export interface BubbleSize {
  width: number;
  height: number;
}

/**
 * Decide where 小uu's speech bubble / quick menu should appear so it never slides under the
 * Navbar or out of the window: prefer above; if there is no room above, move to the right side,
 * then the left side, and finally below as the last resort.
 */
export function pickBubblePlacement(
  pos: PetPosition,
  viewport: ViewportSize,
  petSize: number,
  bubble: BubbleSize,
): PetBubblePlacement {
  const fitsAbove = pos.y - PET_BUBBLE_GAP_PX - bubble.height >= PET_MIN_TOP_PX;
  if (fitsAbove) {
    const half = (bubble.width - petSize) / 2;
    const align: PetBubbleAlign =
      pos.x - half < PET_EDGE_MARGIN_PX
        ? "start"
        : pos.x + petSize + half > viewport.width - PET_EDGE_MARGIN_PX
          ? "end"
          : "center";
    return { side: "top", align };
  }
  const fitsRight =
    pos.x + petSize + PET_BUBBLE_GAP_PX + bubble.width <= viewport.width - PET_EDGE_MARGIN_PX;
  if (fitsRight) return { side: "right", align: "start" };
  const fitsLeft = pos.x - PET_BUBBLE_GAP_PX - bubble.width >= PET_EDGE_MARGIN_PX;
  if (fitsLeft) return { side: "left", align: "start" };
  const align: PetBubbleAlign =
    pos.x + bubble.width > viewport.width - PET_EDGE_MARGIN_PX ? "end" : "start";
  return { side: "bottom", align };
}

/**
 * Default cozy perch for 小uu on the lower-right side, cleanly above the 3D Christmas tree.
 */
export function defaultPetPosition(viewport: ViewportSize, petSize: number): PetPosition {
  return clampPetPosition(
    {
      x: viewport.width - petSize - 28,
      y: viewport.height - PET_BOTTOM_CLEARANCE_PX - petSize - 118,
    },
    viewport,
    petSize,
  );
}

export function loadSavedPetPosition(viewport: ViewportSize, petSize: number): PetPosition {
  try {
    const raw = window.localStorage.getItem(PET_STORAGE_KEY);
    if (!raw) return defaultPetPosition(viewport, petSize);
    const parsed = JSON.parse(raw) as Partial<PetPosition>;
    if (typeof parsed.x === "number" && typeof parsed.y === "number") {
      return clampPetPosition({ x: parsed.x, y: parsed.y }, viewport, petSize);
    }
  } catch {
    // Ignore storage restrictions or malformed legacy entries
  }
  return defaultPetPosition(viewport, petSize);
}

export function savePetPosition(pos: PetPosition): void {
  try {
    window.localStorage.setItem(PET_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // Ignore storage restrictions
  }
}

export const PET_VOLUME_STEP = 0.05;

/**
 * Step playback volume smoothly when scrolling the mouse wheel over 小uu.
 * Scrolling up (`deltaY < 0`) increases volume; scrolling down (`deltaY > 0`) lowers volume.
 */
export function adjustPetVolume(currentVolume: number, deltaY: number): number {
  const safeCurrent = Number.isFinite(currentVolume)
    ? Math.min(1, Math.max(0, currentVolume))
    : 0.8;
  if (!Number.isFinite(deltaY) || deltaY === 0) {
    return Math.round(safeCurrent * 100) / 100;
  }
  const direction = deltaY < 0 ? 1 : -1;
  const next = Math.min(1, Math.max(0, safeCurrent + direction * PET_VOLUME_STEP));
  return Math.round(next * 100) / 100;
}

export function formatPetVolumeBubble(volume: number): string {
  const pct = Math.round((Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0) * 100);
  return pct <= 0 ? "🔇 已静音 (0%)" : `🔊 音量 ${pct}%`;
}

export const XIAO_UU_PLAYING_LINES: readonly string[] = [
  "♪ 呀呼！我是小uu，正在陪你听无损音乐～",
  "👻 放心开黑，进潜行后小uu只占 0% GPU！",
  "✨ 双击或右键小uu，可以切歌、点红心或一键潜行！",
  "🔊 鼠标悬停在我身上滚动滚轮，就能直接调音量哦～",
  "🎧 耳机里响着好歌，把小uu拖到最顺手的角落吧，我会记住位置哒～",
  "🌟 网易云、QQ 音乐和本地无损，小uu全都帮你连播好啦！",
];

export const XIAO_UU_HOLIDAY_PLAYING_LINES: readonly string[] = [
  ...XIAO_UU_PLAYING_LINES,
  "🎄 Merry Christmas！摸摸头会好运加倍哦～",
  "❄️ 窗外下着小雪，耳机里有好歌，这个冬天也很温柔呢！",
];

export const XIAO_UU_PAUSED_LINES: readonly string[] = [
  "💤 音乐暂停啦，小uu先打个盹～双击我可以随时继续播放！",
  "✨ 歇一会儿也很好，想听歌的时候戳戳小uu就行～",
  "🎧 随时等你回来继续放歌，小uu一直都在这里陪着你～",
];

export const XIAO_UU_HOLIDAY_PAUSED_LINES: readonly string[] = [
  ...XIAO_UU_PAUSED_LINES,
  "🎄 Merry Christmas！点我一下，立刻陪你接着听歌！",
];

export function pickNextXiaoUuLine(
  prevIndex: number,
  isPlaying: boolean,
  holidayActive = true,
  randomValue: number = Math.random(),
): { index: number; message: string } {
  const bank = isPlaying
    ? holidayActive
      ? XIAO_UU_HOLIDAY_PLAYING_LINES
      : XIAO_UU_PLAYING_LINES
    : holidayActive
      ? XIAO_UU_HOLIDAY_PAUSED_LINES
      : XIAO_UU_PAUSED_LINES;
  const count = bank.length;
  const clamped = Number.isFinite(randomValue) ? Math.min(0.999999, Math.max(0, randomValue)) : 0;
  let index = Math.floor(clamped * count);
  if (count > 1 && index === prevIndex) {
    index = (index + 1) % count;
  }
  return { index, message: bank[index] };
}

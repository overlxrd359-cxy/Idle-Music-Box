import type { HolidayDecorMode, VisualMode } from "@/types/music";

/**
 * Pure local calendar check for the Nordic Christmas season (Dec 20 – Jan 3 inclusive).
 * Strictly offline (zero network calls) and handles year-end rollover cleanly.
 */
export function isChristmasSeason(now: Date = new Date()): boolean {
  const month = now.getMonth() + 1; // 1..12
  const day = now.getDate(); // 1..31
  return (month === 12 && day >= 20) || (month === 1 && day <= 3);
}

/**
 * Whether festive Nordic Aurora Christmas decorations should be displayed.
 */
export function isHolidayDecorActive(mode: HolidayDecorMode, now: Date = new Date()): boolean {
  if (mode === "always") return true;
  if (mode === "off") return false;
  return isChristmasSeason(now);
}

/**
 * Whether the two-layer snow Canvas should animate.
 * Automatically disabled when decorations are off, snow toggle is off, or visualMode is `lite`.
 */
export function isHolidaySnowActive(
  mode: HolidayDecorMode,
  snowEnabled: boolean,
  visualMode: VisualMode,
  now: Date = new Date(),
): boolean {
  if (!snowEnabled || visualMode === "lite") return false;
  return isHolidayDecorActive(mode, now);
}

/**
 * Compute the next HolidayDecorMode when the user clicks the quick topbar tree toggle.
 * If currently visually active (either `always` or `auto` during season), turns `off`;
 * otherwise switches to `always` so users can enjoy the Christmas theme any day of the year.
 */
export function toggleHolidayDecorMode(
  current: HolidayDecorMode,
  now: Date = new Date(),
): HolidayDecorMode {
  return isHolidayDecorActive(current, now) ? "off" : "always";
}

export const CHRISTMAS_MUSIC_GREETINGS: readonly string[] = [
  "🎄 极光与雪夜已就位，祝你圣诞快乐，耳机里永远有好歌！",
  "❄️ 窗外飘雪、游戏不掉帧，今晚的 BGM 由北欧极光为你守护。",
  "🌟 愿这首旋律像壁炉火光一样温暖你的冬夜，Merry Christmas!",
  "⛄ 潜行 12 MB 也能装下整片北极雪景，祝你圣诞平安喜乐！",
  "🔔 叮当铃响，戴好耳机开启无损 FLAC，独享冬日私藏歌单吧～",
  "✨ 雪落无声，旋律有光。愿新年与好运都如期而至！",
  "🎁 圣诞树悄悄送你一颗彩蛋：今天也别忘了把喜欢的歌点亮红心哦。",
  "🌌 在北极光下听歌打游戏，就是这个冬天最浪漫的打开方式。",
  "👻 小uu 和小雪人正在陪你听歌，双击小uu 还能直接切歌哦！",
  "🎶 耳机一戴，冬夜温柔降临；愿每一帧极光都为你点亮好心情。",
  "🌲 圣诞快乐！过完节也可以随时在设置里点亮这棵极光圣诞树。",
  "💫 愿所有烦恼随雪花融化，只留下好听的副歌与温柔夜色。",
];

/**
 * Deterministic-friendly greeting picker that never repeats the immediately previous line.
 */
export function pickNextHolidayGreeting(
  prevIndex: number,
  randomValue: number = Math.random(),
): { index: number; message: string } {
  const count = CHRISTMAS_MUSIC_GREETINGS.length;
  const clampedRand = Number.isFinite(randomValue)
    ? Math.min(0.999999, Math.max(0, randomValue))
    : 0;
  let index = Math.floor(clampedRand * count);
  if (count > 1 && index === prevIndex) {
    index = (index + 1) % count;
  }
  return {
    index,
    message: CHRISTMAS_MUSIC_GREETINGS[index],
  };
}

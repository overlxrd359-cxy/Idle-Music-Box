import type { QqTrackDto, QqUser } from "@/lib/tauri";
import type { MusicTrack } from "@/types/music";

export const QQ_SESSION_EXPIRING_SOON_MS = 6 * 3600 * 1000;

export type QqSessionHealthStatus = "none" | "healthy" | "expiring_soon" | "expired";

export interface QqSessionHealth {
  status: QqSessionHealthStatus;
  remainingHours: number;
  summary: string;
}

/**
 * Pure local evaluation of QQ Music `musickey` validity without making any network requests.
 */
export function evaluateQqSessionHealth(
  user: QqUser | null,
  nowMs: number = Date.now(),
): QqSessionHealth {
  if (!user) {
    return { status: "none", remainingHours: 0, summary: "未登录 QQ 音乐" };
  }
  if (user.isExpired) {
    return {
      status: "expired",
      remainingHours: 0,
      summary: "QQ 音乐登录已过期，请重新扫码登录",
    };
  }
  if (!user.expiresAtMs) {
    return {
      status: "healthy",
      remainingHours: 72,
      summary: "约 72 小时有效，过期后重新扫码即可",
    };
  }
  const remainingMs = user.expiresAtMs - nowMs;
  if (remainingMs <= 0) {
    return {
      status: "expired",
      remainingHours: 0,
      summary: "QQ 音乐登录已过期，请重新扫码登录",
    };
  }
  const remainingHours = Math.max(1, Math.ceil(remainingMs / 3600000));
  if (remainingMs <= QQ_SESSION_EXPIRING_SOON_MS) {
    return {
      status: "expiring_soon",
      remainingHours,
      summary: `QQ 音乐登录态仅剩约 ${remainingHours} 小时，建议及时重新扫码`,
    };
  }
  return {
    status: "healthy",
    remainingHours,
    summary: `登录态剩余约 ${remainingHours} 小时`,
  };
}

export function qqLoginMethodLabel(loginType?: string): string {
  return loginType === "wechat" ? "微信授权登录" : "手机 QQ 授权登录";
}

const QQ_FALLBACK_GRAD = "linear-gradient(145deg, #0f2928 0%, #164e4a 55%, #0a1420 100%)";

export function qqTrackToMusicTrack(tr: QqTrackDto): MusicTrack {
  return {
    id: `qq-${tr.songMid}`,
    source: "qq",
    title: tr.title,
    artist: tr.artist,
    album: tr.album,
    coverUrl: tr.coverUrl,
    durationSecs: tr.durationSecs,
    coverGradient: QQ_FALLBACK_GRAD,
    coverAccent: "#34d399",
    palette: {
      primary: "#34d399",
      secondary: "#2dd4bf",
      accent: "#38bdf8",
    },
    qualityTag: (tr.qualityTag as MusicTrack["qualityTag"]) || "HQ",
    qqMid: tr.songMid,
    qqSongId: tr.songId,
    qqAlbumMid: tr.albumMid || undefined,
    qqSingers: tr.singers,
  };
}

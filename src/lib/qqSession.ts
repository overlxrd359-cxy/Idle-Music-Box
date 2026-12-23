import type { QqUser } from "@/lib/tauri";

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

import { describe, expect, it } from "vitest";
import {
  evaluateQqSessionHealth,
  QQ_SESSION_EXPIRING_SOON_MS,
  qqLoginMethodLabel,
} from "@/lib/qqSession";
import type { QqUser } from "@/lib/tauri";

const NOW = 1_750_000_000_000;

function makeUser(overrides: Partial<QqUser> = {}): QqUser {
  return {
    musicId: 1141979329,
    nickname: "Tester",
    avatarUrl: "",
    expiresAtMs: NOW + 48 * 3600 * 1000,
    loginType: "qq",
    isExpired: false,
    ...overrides,
  };
}

describe("evaluateQqSessionHealth", () => {
  it("classifies null, healthy, expiring_soon, and expired states accurately", () => {
    expect(evaluateQqSessionHealth(null, NOW).status).toBe("none");

    const healthy = evaluateQqSessionHealth(makeUser(), NOW);
    expect(healthy.status).toBe("healthy");
    expect(healthy.remainingHours).toBe(48);

    const soon = evaluateQqSessionHealth(
      makeUser({ expiresAtMs: NOW + QQ_SESSION_EXPIRING_SOON_MS - 1000 }),
      NOW,
    );
    expect(soon.status).toBe("expiring_soon");
    expect(soon.remainingHours).toBe(6);

    const expiredByClock = evaluateQqSessionHealth(makeUser({ expiresAtMs: NOW - 1000 }), NOW);
    expect(expiredByClock.status).toBe("expired");

    const expiredByFlag = evaluateQqSessionHealth(makeUser({ isExpired: true }), NOW);
    expect(expiredByFlag.status).toBe("expired");
  });

  it("formats login method labels for QQ and WeChat", () => {
    expect(qqLoginMethodLabel("wechat")).toBe("微信授权登录");
    expect(qqLoginMethodLabel("qq")).toBe("手机 QQ 授权登录");
    expect(qqLoginMethodLabel(undefined)).toBe("手机 QQ 授权登录");
  });
});

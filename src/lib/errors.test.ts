import { describe, expect, it } from "vitest";
import { parseAppError } from "@/lib/errors";

describe("parseAppError", () => {
  it("parses structured Rust tagged AppError objects", () => {
    expect(
      parseAppError({ kind: "authExpired", detail: "登录状态已过期" }),
    ).toEqual({
      kind: "authExpired",
      message: "登录状态已过期",
    });

    expect(
      parseAppError({ kind: "trackUnavailable", detail: "该曲目暂无版权" }),
    ).toEqual({
      kind: "trackUnavailable",
      message: "该曲目暂无版权",
    });
  });

  it("parses stringified JSON AppError forwarded through a string boundary", () => {
    const raw = JSON.stringify({ kind: "network", detail: "网络请求超时" });
    expect(parseAppError(raw)).toEqual({
      kind: "network",
      message: "网络请求超时",
    });
  });

  it("falls back cleanly for standard Error, raw string, and unknown objects", () => {
    expect(parseAppError(new Error("boom"))).toEqual({
      kind: "unknown",
      message: "boom",
    });
    expect(parseAppError("plain failure")).toEqual({
      kind: "unknown",
      message: "plain failure",
    });
    expect(parseAppError({ kind: "notARealKind", detail: "x" }).kind).toBe(
      "unknown",
    );
  });
});

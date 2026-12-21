export type AppErrorKind =
  | "network"
  | "authExpired"
  | "trackUnavailable"
  | "audio"
  | "io"
  | "invalidInput"
  | "internal"
  | "unknown";

export interface ParsedAppError {
  kind: AppErrorKind;
  message: string;
}

type KnownAppErrorKind = Exclude<AppErrorKind, "unknown">;

const DEFAULT_KIND_MESSAGES: Record<KnownAppErrorKind, string> = {
  network: "网络请求失败，请检查网络连接后重试",
  authExpired: "登录态已失效，请重新扫码登录",
  trackUnavailable: "该歌曲暂无可用版权音源",
  audio: "音频解码或播放失败",
  io: "本地文件读写失败",
  invalidInput: "输入参数无效",
  internal: "操作失败，请稍后重试",
};

const KNOWN_KINDS = new Set<KnownAppErrorKind>(
  Object.keys(DEFAULT_KIND_MESSAGES) as KnownAppErrorKind[],
);

/**
 * Parse a structured Rust `AppError` (`{ kind, detail }`) or legacy string/Error thrown by Tauri `invoke`.
 */
export function parseAppError(err: unknown): ParsedAppError {
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    if (typeof rec.kind === "string" && KNOWN_KINDS.has(rec.kind as KnownAppErrorKind)) {
      const kind = rec.kind as KnownAppErrorKind;
      const detail = typeof rec.detail === "string" ? rec.detail.trim() : "";
      return {
        kind,
        message: detail.length > 0 ? detail : DEFAULT_KIND_MESSAGES[kind],
      };
    }
    if (err instanceof Error) {
      return { kind: "unknown", message: err.message };
    }
  }

  if (typeof err === "string") {
    // Handle stringified JSON AppError if forwarded through a string boundary
    if (err.startsWith("{") && err.includes('"kind"')) {
      try {
        const parsed = JSON.parse(err) as unknown;
        if (parsed && typeof parsed === "object") {
          return parseAppError(parsed);
        }
      } catch {
        // Not valid JSON; fall through to raw string
      }
    }
    return { kind: "unknown", message: err };
  }

  return { kind: "unknown", message: String(err) };
}

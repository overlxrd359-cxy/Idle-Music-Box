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

const KNOWN_KINDS = new Set<AppErrorKind>([
  "network",
  "authExpired",
  "trackUnavailable",
  "audio",
  "io",
  "invalidInput",
  "internal",
]);

/**
 * Parse a structured Rust `AppError` (`{ kind, detail }`) or legacy string/Error thrown by Tauri `invoke`.
 */
export function parseAppError(err: unknown): ParsedAppError {
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    if (
      typeof rec.kind === "string" &&
      KNOWN_KINDS.has(rec.kind as AppErrorKind) &&
      typeof rec.detail === "string"
    ) {
      return {
        kind: rec.kind as AppErrorKind,
        message: rec.detail,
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

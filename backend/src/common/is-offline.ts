const CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENETDOWN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

/** Whether a request failed because there was no connection, for example just after a laptop woke up. */
export function isOffline(error: unknown): boolean {
  // The reason is wrapped in one or two other errors.
  for (let depth = 0; error instanceof Error && depth < 5; depth++) {
    if (CODES.has(String((error as { code?: unknown }).code))) return true;
    error = error.cause;
  }
  return false;
}

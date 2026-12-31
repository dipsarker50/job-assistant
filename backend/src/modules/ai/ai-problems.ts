import { UnprocessableEntityException } from "@nestjs/common";

/** A problem that affects every request until the user fixes it, such as an empty account. */
export class AiSetupError extends UnprocessableEntityException {}

/** A missing or wrong key. The backup AI is not used, so that the user notices and fixes it. */
export class AiKeyError extends AiSetupError {}

/** A limit that ends by itself. The provider does not always say when. */
export class AiLimitError extends UnprocessableEntityException {
  constructor(
    message: string,
    readonly retryAt: Date | undefined,
  ) {
    super(message);
  }
}

/** No connection to the provider. It usually comes back by itself, so this waits like a limit. */
export class AiOfflineError extends AiLimitError {
  constructor(name: string) {
    super(`${name} could not be reached. Check your internet connection and try again.`, undefined);
  }
}

type ReplyHeaders = Pick<Headers, "get">;

/** Turns a provider's error status into a message the user can act on. */
export function aiProblem(name: string, status: number, headers?: ReplyHeaders): UnprocessableEntityException {
  if (status === 429) {
    return new AiLimitError(`${name} says you have reached a limit. Try again later.`, headers && retryTime(headers));
  }
  if (status === 401 || status === 403) return new AiKeyError(`${name} did not accept your key`);
  if (status === 402) return new AiSetupError(`Your ${name} account has no credit left`);
  if (status === 404) return new AiSetupError(`${name} does not have the chosen model`);
  const Problem = status < 500 && status !== 400 ? AiSetupError : UnprocessableEntityException;
  return new Problem(`${name} had a problem. Please try again.`);
}

/** Reads "Retry-After" (seconds) or "X-RateLimit-Reset" (milliseconds since 1970). */
export function retryTime(headers: ReplyHeaders, now = Date.now()): Date | undefined {
  const seconds = Number(headers.get("retry-after") ?? NaN);
  if (seconds >= 0 && seconds < 1e8) return new Date(now + seconds * 1000);
  const reset = Number(headers.get("x-ratelimit-reset") ?? NaN);
  // Some providers send seconds or a duration here, which would be misread.
  return reset > 1e12 && reset < 1e14 ? new Date(reset) : undefined;
}

/** Chooses what to report when the main AI and the backup both failed. */
export function bothFailed(main: unknown, backup: unknown): unknown {
  // The user can fix this one.
  if (backup instanceof AiSetupError) return backup;
  if (!(main instanceof UnprocessableEntityException && backup instanceof UnprocessableEntityException)) return main;
  const limits = [main, backup].filter((problem) => problem instanceof AiLimitError);
  const both = `${firstSentence(main)} ${firstSentence(backup)} Try again later.`;
  if (limits.length === 0) return new UnprocessableEntityException(both);
  const times = limits.flatMap(({ retryAt }) => (retryAt ? [retryAt.getTime()] : []));
  const offline = limits.filter((problem) => problem instanceof AiOfflineError).length;
  if (offline === 2) return main;
  const bothLimited = limits.length === 2 && offline === 0;
  const message = bothLimited ? "Both of your AI providers have reached a limit. Try again later." : both;
  return new AiLimitError(message, times.length > 0 ? new Date(Math.min(...times)) : undefined);
}

/** What happened, without the advice after it. */
const firstSentence = ({ message }: Error) => `${message.split(". ")[0]!.replace(/\.$/, "")}.`;

import { UnprocessableEntityException } from "@nestjs/common";

/** A problem that affects every request until the user fixes it, such as a wrong key. */
export class AiSetupError extends UnprocessableEntityException {}

/** Turns a provider's error status into a message the user can act on. */
export function aiProblem(name: string, status: number): UnprocessableEntityException {
  const Problem = status < 500 && status !== 400 ? AiSetupError : UnprocessableEntityException;
  return new Problem(explain(name, status));
}

function explain(name: string, status: number): string {
  if (status === 401 || status === 403) return `${name} did not accept your key`;
  if (status === 402) return `Your ${name} account has no credit left`;
  if (status === 404) return `${name} does not have the chosen model`;
  if (status === 429) return `${name} says you have reached a limit. Try again later.`;
  return `${name} had a problem. Please try again.`;
}

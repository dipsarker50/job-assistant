import { useState } from "react";

/** Runs a form action while tracking its waiting, error and success states. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function run(action: () => Promise<string | void>) {
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      setSuccess((await action()) ?? null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return { pending, error, success, run };
}

/** Sends a change from the browser to the backend. Throws a message fit to show. */
export async function sendToBackend<T = void>(
  method: "PUT" | "POST" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401) window.location.assign("/login");
  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(
      response.status < 500 && problem?.message
        ? problem.message
        : "Something went wrong. Please try again.",
    );
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

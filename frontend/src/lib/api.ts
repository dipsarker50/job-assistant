/** Reads from the backend in the browser. */
export const getFromBackend = <T>(path: string) => request<T>("GET", path);

/** Sends a change from the browser to the backend. */
export const sendToBackend = <T = void>(
  method: "PUT" | "POST" | "DELETE",
  path: string,
  body?: unknown,
) => request<T>(method, path, body);

/** Throws an error whose message is fit to show. */
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isFile = body instanceof File;
  const response = await fetch(`/api${path}`, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": isFile ? "application/octet-stream" : "application/json" },
    body: body === undefined || isFile ? body : JSON.stringify(body),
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

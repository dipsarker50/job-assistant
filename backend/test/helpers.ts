import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

export const ORIGIN = process.env.TEST_ORIGIN!;
const MAIL = process.env.TEST_MAIL!;
export const PASSWORD = "correct-horse-battery-1";

const settings = Object.fromEntries(
  readFileSync(process.env.TEST_ENV_FILE!, "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const split = line.indexOf("=");
      return [line.slice(0, split), line.slice(split + 1)];
    }),
);

/** A visitor with their own cookies. */
export class Visitor {
  private readonly cookies = new Map<string, string>();

  /** Sends a file as it is. */
  upload(path: string, content: Buffer, method = "POST") {
    return this.request(method, path, content, { "content-type": "application/octet-stream" });
  }

  async request(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await fetch(`${ORIGIN}${path}`, {
      method,
      redirect: "manual",
      headers: {
        origin: ORIGIN,
        cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; "),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ""] = cookie.split(";");
      const split = pair.indexOf("=");
      const value = pair.slice(split + 1);
      if (value === "" || /max-age=0/i.test(cookie)) this.cookies.delete(pair.slice(0, split));
      else this.cookies.set(pair.slice(0, split), value);
    }
    return response;
  }
}

/** Waits for the newest email with this subject and returns the link in it. */
export async function linkFromEmail(to: string, subject: string): Promise<string> {
  const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const found = (await (await fetch(`${MAIL}/api/v1/search?query=${query}`)).json()) as {
      messages: { ID: string }[];
    };
    const newest = found.messages[0];
    if (newest) {
      const mail = (await (await fetch(`${MAIL}/api/v1/message/${newest.ID}`)).json()) as { Text: string };
      return mail.Text.match(/https?:\/\/\S+/)![0];
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No email "${subject}" for ${to}`);
}

/** The texts of all emails with these words in the subject. */
export async function emailsTo(to: string, subject: string): Promise<string[]> {
  const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
  const { messages } = (await (await fetch(`${MAIL}/api/v1/search?query=${query}`)).json()) as {
    messages: { ID: string }[];
  };
  return Promise.all(
    messages.map(async ({ ID }) => ((await (await fetch(`${MAIL}/api/v1/message/${ID}`)).json()) as { Text: string }).Text),
  );
}

export async function signUp(email: string): Promise<Visitor> {
  // Tests sign up more often than one address normally may.
  sql("portal_owner", 'DELETE FROM "rateLimit"');
  const visitor = new Visitor();
  await visitor.request("POST", "/api/auth/sign-up/email", { name: "Test", email, password: PASSWORD });
  await visitor.request("GET", (await linkFromEmail(email, "Confirm your email")).replace(ORIGIN, ""));
  const login = await visitor.request("POST", "/api/auth/sign-in/email", { email, password: PASSWORD });
  if (login.status !== 200) throw new Error(`Login failed: ${login.status} ${await login.text()}`);
  return visitor;
}

/** Runs SQL inside the test database container as the given role. */
export function sql(role: "portal_owner" | "portal_auth" | "portal_app", query: string): string {
  const password = {
    portal_owner: settings.OWNER_DB_PASSWORD,
    portal_auth: settings.AUTH_DB_PASSWORD,
    portal_app: settings.APP_DB_PASSWORD,
  }[role]!;
  return execFileSync(
    "docker",
    ["exec", "-e", `PGPASSWORD=${password}`, "job-portal-test-postgres-1", "psql", "-h", "127.0.0.1"]
      .concat(["-U", role, "-d", "portal", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", query]),
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ).trim();
}

export function backendLogs(): string {
  return ["backend", "worker"]
    .map((service) => execFileSync("docker", ["logs", `job-portal-test-${service}-1`], { encoding: "utf8" }))
    .join("\n");
}

/** Runs a command inside a test container and returns its output, even if it fails. */
export function inContainer(service: string, command: string): string {
  const args = ["exec", `job-portal-test-${service}-1`, "sh", "-c", `(${command}) 2>&1 || true`];
  return execFileSync("docker", args, { encoding: "utf8", timeout: 30_000 }).trim();
}

/** Stops a container at once, like a crash, and starts it again. */
export function crash(service: string): void {
  const container = `job-portal-test-${service}-1`;
  execFileSync("docker", ["kill", container], { stdio: "ignore" });
  execFileSync("docker", ["start", container], { stdio: "ignore" });
}

/** Takes a container off the network, as if the internet were gone, and brings it back. */
export function unplug(service: string): void {
  execFileSync("docker", ["network", "disconnect", "job-portal-test_web", `job-portal-test-${service}-1`]);
}
export function plugIn(service: string): void {
  execFileSync("docker", ["network", "connect", "--alias", service, "job-portal-test_web", `job-portal-test-${service}-1`]);
}

/** Sends a request, checks its status and returns the answer. */
export async function send<T>(visitor: Visitor, method: string, path: string, body?: unknown, status = 200) {
  const response = await visitor.request(method, `/api${path}`, body);
  const text = await response.text();
  if (response.status !== status) {
    throw new Error(`${method} ${path}: expected ${status}, got ${response.status} ${text.slice(0, 300)}`);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

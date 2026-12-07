import { body, type Env, HttpError, hash, limit } from "./shared";

const operatingSystems = new Map([
  ["windows", "Windows"],
  ["macos", "Macintosh"],
  ["linux", "Linux"],
]);

export async function recordAppOpen(req: Request, env: Env): Promise<Response> {
  if (!env.GA_MEASUREMENT_ID || !env.GA_API_SECRET) return new Response(null, { status: 204 });

  const { client_id, operating_system, app_version, timestamp_micros } = await body(req, 1024);
  const os = typeof operating_system === "string" && operatingSystems.get(operating_system);
  const versionPattern = /^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/;
  if (
    typeof client_id !== "string" ||
    !/^[\w-]{22}$/.test(client_id) ||
    !os ||
    typeof app_version !== "string" ||
    app_version.length > 64 ||
    !versionPattern.test(app_version) ||
    typeof timestamp_micros !== "number" ||
    !Number.isSafeInteger(timestamp_micros)
  )
    throw new HttpError(400, "Invalid app launch event");

  const received = Date.now() * 1000;
  const difference = received - timestamp_micros;
  if (difference > 24 * 60 * 60 * 1_000_000 || difference < -5 * 60 * 1_000_000)
    throw new HttpError(400, "Invalid app launch timestamp");

  const ip = req.headers.get("CF-Connecting-IP");
  if (ip) {
    const hour = Math.floor(received / (3600 * 1_000_000));
    await limit(env, "analytics:" + (await hash(`${env.GA_API_SECRET}:${hour}:${ip}`)), 120, 3600);
  }

  const url = new URL("https://www.google-analytics.com/mp/collect");
  url.searchParams.set("measurement_id", env.GA_MEASUREMENT_ID);
  url.searchParams.set("api_secret", env.GA_API_SECRET);
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(4000),
    body: JSON.stringify({
      client_id,
      timestamp_micros: Math.min(timestamp_micros, received),
      device: { operating_system: os },
      events: [{ name: "app_open", params: { app_version, os_family: operating_system } }],
    }),
  });
  if (!response.ok) throw new HttpError(502, "Analytics delivery failed");
  return new Response(null, { status: 204 });
}

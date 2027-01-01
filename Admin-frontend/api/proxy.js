const TARGET_BASE = (
  process.env.VITE_ADMIN_API_URL ||
  "https://ielets-website44.onrender.com/api/admin-bac"
)
  .trim()
  .replace(/\/+$/, "");

const UPSTREAM_BASE = TARGET_BASE.startsWith("https://")
  ? TARGET_BASE
  : "https://ielets-website44.onrender.com/api/admin-bac";

export default async function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  const rawPath = url.searchParams.get("path") || "";
  url.searchParams.delete("path");
  const qs = url.searchParams.toString();
  const targetUrl = `${UPSTREAM_BASE}/${rawPath}${qs ? `?${qs}` : ""}`;

  const headers = {};
  if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];
  if (req.headers["authorization"]) headers["authorization"] = req.headers["authorization"];

  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (typeof req.body === "string" || Buffer.isBuffer(req.body)) {
      body = req.body;
    } else if (req.body !== undefined) {
      body = JSON.stringify(req.body);
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(55_000),
    });

    const ct = upstream.headers.get("content-type");
    if (ct) res.setHeader("content-type", ct);
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.status(upstream.status).send(buf);
  } catch {
    res.status(503).json({
      detail: "Unable to reach the admin backend server.",
    });
  }
}

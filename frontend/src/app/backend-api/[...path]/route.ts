import { NextRequest, NextResponse } from "next/server";

const RAW_TARGET = (
  process.env.BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://ielets-website44.onrender.com/api"
)
  .trim()
  .replace(/\/+$/, "");

const API_BASE = RAW_TARGET.startsWith("https://")
  ? RAW_TARGET
  : "https://ielets-website44.onrender.com/api";

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const hadTrailingSlash = req.nextUrl.pathname.endsWith("/");
  const joinedPath = path.join("/") + (hadTrailingSlash ? "/" : "");
  const targetUrl = `${API_BASE}/${joinedPath}${req.nextUrl.search}`;

  const forwardHeaders = new Headers();
  const contentType = req.headers.get("content-type");
  const auth = req.headers.get("authorization");
  if (contentType) forwardHeaders.set("content-type", contentType);
  if (auth) forwardHeaders.set("authorization", auth);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(55_000),
    });

    const respHeaders = new Headers();
    const upstreamCt = upstream.headers.get("content-type");
    if (upstreamCt) respHeaders.set("content-type", upstreamCt);

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: respHeaders,
    });
  } catch {
    return NextResponse.json(
      { detail: "Upstream backend service is temporarily unavailable." },
      { status: 503 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;

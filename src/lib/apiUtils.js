import { NextResponse } from "next/server";
import { rateLimit } from "@/middleware/rateLimit/rateLimit";

const LIMITERS = {
  read: rateLimit(600, 60 * 1000),
  write: rateLimit(120, 60 * 1000),
  auth: rateLimit(12, 60 * 1000),
};

export function rateLimitGuard(req, bucket = "write") {
  const limiter = LIMITERS[bucket] || LIMITERS.write;
  if (limiter(req)) return null;

  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again shortly." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}

export function cachedJson(
  data,
  { status = 200, maxAge = 30, staleWhileRevalidate = 120 } = {},
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": `private, max-age=${maxAge}, stale-while-revalidate=${staleWhileRevalidate}`,
    },
  });
}

export function noStoreJson(data, { status = 200 } = {}) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

import { words } from "../../messages";
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
const env = process.env,
  headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
const reply = (status: number) => new NextResponse(null, { status, headers });
function expired() {
  return (
    !!env.SITE_EXPIRES_AT && !(Date.parse(env.SITE_EXPIRES_AT) > Date.now())
  );
}
function sign(n: string) {
  return createHmac("sha256", env.SESSION_SECRET!).update(n).digest("hex");
}
function valid(req: NextRequest) {
  const [n, s] = (req.cookies.get("garden")?.value || "").split(".");
  return !!env.SESSION_SECRET && Number(n) > Date.now() && s === sign(n);
}
let limit: Ratelimit | undefined,
  tries = 0,
  reset = 0;
export async function POST(req: NextRequest) {
  if (expired()) return reply(410);
  if (
    !req.nextUrl.pathname.endsWith("/unlock") ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply(400);
  if (!env.SITE_PIN?.match(/^\d{4}$/) || (env.SESSION_SECRET?.length || 0) < 32)
    return reply(503);
  if (env.UPSTASH_REDIS_REST_URL) {
    limit ??= new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(8, "10 m"),
    });
    const result = await limit.limit("garden-login").catch(() => null);
    if (!result || result.reason === "timeout") return reply(503);
    if (!result.success) return reply(429);
  } else {
    if (env.VERCEL || env.NODE_ENV === "production") return reply(503);
    if (Date.now() > reset) {
      tries = 0;
      reset = Date.now() + 600000;
    }
    if (++tries > 8) return reply(429);
  }
  const pin = (await req.json().catch(() => null))?.pin;
  if (
    typeof pin !== "string" ||
    !/^\d{4}$/.test(pin) ||
    !timingSafeEqual(Buffer.from(pin), Buffer.from(env.SITE_PIN))
  )
    return reply(401);
  const res = reply(204),
    n = String(Date.now() + 86400000);
  res.cookies.set("garden", n + "." + sign(n), {
    httpOnly: true,
    sameSite: "strict",
    secure: env.NODE_ENV === "production",
    maxAge: 86400,
    path: "/",
  });
  return res;
}
export async function GET(req: NextRequest) {
  if (expired()) return reply(410);
  if (env.PASSWORD_ENABLED === "true" && !valid(req)) return reply(401);
  const key = req.nextUrl.pathname.split("/").pop()!;
  if (key === "session") return reply(204);
  if (key === "messages") return NextResponse.json(words, { headers });
  const files = new Map([
    ["portrait", ["media/portrait.webp", "image/webp"]],
    ["audio", ["media/song.mp3", "audio/mpeg"]],
  ]);
  const item = files.get(key);
  if (!item) return reply(404);
  const data = await readFile(process.cwd() + "/private/" + item[0]).catch(
    () => null,
  );
  if (!data) return reply(404);
  const h = new Headers({
    ...headers,
    "Content-Type": item[1],
    "Accept-Ranges": "bytes",
  });
  let a = 0,
    b = data.length - 1;
  const range = req.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m || (!m[1] && !m[2])) return reply(416);
    a = m[1] ? +m[1] : Math.max(0, data.length - Number(m[2]));
    if (m[1] && m[2]) b = Math.min(+m[2], b);
    if (a > b) return reply(416);
    h.set("Content-Range", "bytes " + a + "-" + b + "/" + data.length);
  }
  h.set("Content-Length", String(b - a + 1));
  return new Response(new Uint8Array(data.subarray(a, b + 1)), {
    headers: h,
    status: range ? 206 : 200,
  });
}

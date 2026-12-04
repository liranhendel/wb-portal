import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_SECONDS,
  createAdminToken,
  getAdminSecret,
  isAdminRequest,
  safeEqual
} from "@/lib/adminAuth";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_ATTEMPTS = 5;
const WINDOW_SEC = 15 * 60;

export async function GET(req: NextRequest) {
  return NextResponse.json({ isAdmin: isAdminRequest(req) }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const secret = getAdminSecret();
  if (!secret) {
    console.error("[admin-auth] ADMIN_CODE חסר או קצר מ-16 תווים: כניסת מנהל חסומה");
    return NextResponse.json(
      { ok: false, error: "ניהול האתר אינו זמין כרגע" },
      { status: 503, headers: NO_STORE }
    );
  }

  const limit = await rateLimit(`admin-login:${clientIp(req)}`, MAX_ATTEMPTS, WINDOW_SEC);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "יותר מדי ניסיונות. נסה שוב בעוד כמה דקות" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const code = String(body?.code || "").trim();
    if (!code || !safeEqual(code, secret)) {
      return NextResponse.json(
        { ok: false, error: "קוד ניהול שגוי" },
        { status: 401, headers: NO_STORE }
      );
    }
    const res = NextResponse.json({ ok: true, isAdmin: true }, { headers: NO_STORE });
    res.cookies.set(ADMIN_COOKIE_NAME, createAdminToken(secret), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ADMIN_SESSION_SECONDS
    });
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "בקשה לא תקינה" },
      { status: 400, headers: NO_STORE }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, isAdmin: false }, { headers: NO_STORE });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });
  return res;
}

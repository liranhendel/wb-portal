import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "wb_admin_token";

function getAdminSecret(): string {
  return (process.env.ADMIN_CODE || "ADMIN26").trim();
}

function computeToken(secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update("wb_portal_admin_session_v1")
    .digest("hex");
}

export function isAdminRequest(req: NextRequest): boolean {
  const secret = getAdminSecret();
  if (!secret) return false;
  const expected = computeToken(secret);
  const cookieVal = req.cookies.get(COOKIE_NAME)?.value || "";
  if (cookieVal && cookieVal.length === expected.length) {
    try {
      if (crypto.timingSafeEqual(Buffer.from(cookieVal), Buffer.from(expected))) {
        return true;
      }
    } catch {}
  }
  const headerCode = (req.headers.get("x-admin-code") || "").trim();
  if (headerCode && headerCode === secret) return true;
  return false;
}

export async function GET(req: NextRequest) {
  return NextResponse.json({ isAdmin: isAdminRequest(req) });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.code || "").trim();
    const secret = getAdminSecret();
    if (!code || code !== secret) {
      return NextResponse.json({ ok: false, error: "קוד ניהול שגוי" }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true, isAdmin: true });
    res.cookies.set(COOKIE_NAME, computeToken(secret), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14 // 14 days
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, isAdmin: false });
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
  return res;
}

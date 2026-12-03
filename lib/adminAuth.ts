import crypto from "crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "wb_admin_token";

export function getAdminSecret(): string {
  return (process.env.ADMIN_CODE || "ADMIN26").trim();
}

export function computeAdminToken(secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update("wb_portal_admin_session_v1")
    .digest("hex");
}

export function isAdminRequest(req: NextRequest): boolean {
  const secret = getAdminSecret();
  if (!secret) return false;
  const expected = computeAdminToken(secret);
  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value || "";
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

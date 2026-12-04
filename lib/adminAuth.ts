import crypto from "crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "wb_admin_token";
/** משך ההתחברות. אחרי זה צריך להזין את הקוד שוב. */
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60;
const MIN_SECRET_LENGTH = 16;

/**
 * קוד המנהל מגיע רק ממשתנה הסביבה ADMIN_CODE.
 * אין ברירת מחדל: אם המשתנה חסר או קצר מ-16 תווים, כל פעולות הניהול חסומות (fail closed).
 */
export function getAdminSecret(): string | null {
  const s = (process.env.ADMIN_CODE || "").trim();
  return s.length >= MIN_SECRET_LENGTH ? s : null;
}

/** השוואה בזמן קבוע. ה-hash מבטיח אורך זהה ולכן אין דליפת אורך. */
export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function sign(secret: string, exp: number): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`wb_portal_admin_session_v2.${exp}`)
    .digest("hex");
}

/** טוקן בצורה `<תפוגה במילישניות>.<חתימה>`. התפוגה חתומה, ולכן אי אפשר להאריך אותה מצד הלקוח. */
export function createAdminToken(secret: string, now = Date.now()): string {
  const exp = now + ADMIN_SESSION_SECONDS * 1000;
  return `${exp}.${sign(secret, exp)}`;
}

export function verifyAdminToken(secret: string, token: string, now = Date.now()): boolean {
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const expStr = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d{10,16}$/.test(expStr)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < now) return false;
  return safeEqual(sig, sign(secret, exp));
}

export function isAdminRequest(req: NextRequest): boolean {
  const secret = getAdminSecret();
  if (!secret) return false;
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value || "";
  return token.length > 0 && verifyAdminToken(secret, token);
}

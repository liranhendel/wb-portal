import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  isDangerousKey,
  readCentralPortalData,
  writeCentralPortalItem,
  type CentralKind
} from "@/lib/centralStore";

export const dynamic = "force-dynamic";

const MAX_KEY_LENGTH = 200;
const MAX_VALUE_BYTES = 128 * 1024;
const MAX_ROSTER_PLAYERS = 80;

const bad = (error: string) => NextResponse.json({ ok: false, error }, { status: 400 });

/** קישור שידור: https בלבד. מחזיר את הכתובת אחרי נרמול של new URL, או null אם לא תקינה. */
function normalizeVideoUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > 500) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

export async function GET(req: NextRequest) {
  const data = await readCentralPortalData();
  // מנהל תמיד רואה מידע עדכני. לגולשים אפשר להגיש מה-CDN עד 30 שניות.
  const headers = isAdminRequest(req)
    ? { "Cache-Control": "no-store, max-age=0" }
    : { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" };
  return NextResponse.json(data, { headers });
}

export async function POST(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "נדרשת התחברות מנהל לשמירה מרכזית" },
      { status: 401 }
    );
  }
  try {
    const body = (await req.json()) as {
      kind?: CentralKind;
      key?: unknown;
      value?: unknown;
    };
    const kind = body?.kind;
    const key = typeof body?.key === "string" ? body.key.trim() : "";
    if (!key || (kind !== "scoresheet" && kind !== "video" && kind !== "roster")) {
      return bad("פרמטרים לא תקינים");
    }
    if (key.length > MAX_KEY_LENGTH || isDangerousKey(key) || /[\u0000-\u001f]/.test(key)) {
      return bad("מפתח לא תקין");
    }

    let value: unknown = body?.value ?? null;
    const isDelete = value === null || value === "";

    if (!isDelete) {
      if (kind === "video") {
        const url = normalizeVideoUrl(value);
        if (!url) return bad("קישור שידור חייב להיות כתובת https תקינה");
        value = url;
      } else if (kind === "roster") {
        if (!Array.isArray(value) || value.length > MAX_ROSTER_PLAYERS || !value.every(isPlainObject)) {
          return bad("מבנה סגל לא תקין");
        }
      } else if (!isPlainObject(value)) {
        return bad("מבנה טופס לא תקין");
      }
      if (JSON.stringify(value).length > MAX_VALUE_BYTES) {
        return bad("הנתון גדול מדי");
      }
    }

    const result = await writeCentralPortalItem(kind, key, isDelete ? null : value);
    if (!result.ok && result.configured) {
      return NextResponse.json(result, { status: 500 });
    }
    return NextResponse.json(result);
  } catch {
    return bad("שגיאה בפענוח הבקשה");
  }
}

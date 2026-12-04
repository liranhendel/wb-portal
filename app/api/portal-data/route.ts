import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  readCentralPortalData,
  writeCentralPortalItem,
  type CentralKind
} from "@/lib/centralStore";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await readCentralPortalData();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store, max-age=0" }
  });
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
      key?: string;
      value?: unknown;
    };
    const kind = body?.kind;
    const key = String(body?.key || "").trim();
    if (!key || (kind !== "scoresheet" && kind !== "video" && kind !== "roster")) {
      return NextResponse.json(
        { ok: false, error: "פרמטרים לא תקינים" },
        { status: 400 }
      );
    }
    const result = await writeCentralPortalItem(kind, key, body?.value ?? null);
    if (!result.ok && result.configured) {
      return NextResponse.json(result, { status: 500 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { ok: false, error: "שגיאה בפענוח הבקשה" },
      { status: 400 }
    );
  }
}

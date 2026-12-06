import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const database = getDatabase();
  if (!database) {
    return NextResponse.json({
      status: "degraded",
      service: "benin-data-hub",
      database: "not-configured",
      dataset: "synthetic-demo",
      checkedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await database.db.execute(sql`select 1`);
    return NextResponse.json({
      status: "ok",
      service: "benin-data-hub",
      database: "connected",
      dataset: "synthetic-demo",
      checkedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      status: "degraded",
      service: "benin-data-hub",
      database: "unavailable",
      dataset: "synthetic-demo",
      checkedAt: new Date().toISOString(),
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

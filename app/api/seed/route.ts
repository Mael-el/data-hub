import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { seedDatabase } from "@/lib/seed-database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: Request): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const expected = process.env.ETL_ADMIN_TOKEN;
  if (!expected) return false;
  const header = request.headers.get("authorization");
  const provided = header?.startsWith("Bearer ") ? header.slice(7).trim() : request.headers.get("x-etl-token");
  if (!provided) return false;
  const actualBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Initialisation réservée à l’administration." }, { status: 401 });
  }
  const database = getDatabase();
  if (!database) {
    return NextResponse.json({ error: "DATABASE_URL n’est pas configuré." }, { status: 503 });
  }

  try {
    const result = await seedDatabase(database);
    return NextResponse.json({ ...result, databaseStatus: "connected", synthetic: true }, {
      status: result.seeded ? 201 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "La base n’est pas prête. Exécutez les migrations Drizzle." }, { status: 503 });
  }
}

import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { departments, indicators, observations } from "@/lib/bi-schema";
import { INDICATOR_LIMITS } from "@/lib/demo-data";
import { getBIDashboardData } from "@/lib/bi-dashboard-data";
import { getDatabase } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function asInteger(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export async function GET(request: Request) {
  const data = await getBIDashboardData();
  const params = new URL(request.url).searchParams;
  const yearParameter = params.get("year");
  const year = asInteger(yearParameter);
  if (yearParameter && (year === null || year < 2015 || year > 2024)) {
    return NextResponse.json({ error: "L’année doit être comprise entre 2015 et 2024." }, { status: 400 });
  }
  const departmentParameter = params.get("departmentId");
  const departmentId = departmentParameter === "national" ? null : asInteger(departmentParameter);
  const hasDepartmentFilter = params.has("departmentId");
  if (hasDepartmentFilter && departmentParameter !== "national" && (departmentId === null || !data.departments.some((item) => item.id === departmentId))) {
    return NextResponse.json({ error: "Département invalide." }, { status: 400 });
  }
  const indicatorCode = params.get("indicator")?.trim();
  const indicatorId = indicatorCode ? data.indicators.find((item) => item.code === indicatorCode)?.id : null;
  if (indicatorCode && indicatorId === undefined) {
    return NextResponse.json({ error: "Indicateur inconnu." }, { status: 400 });
  }
  const includeManual = params.get("includeManual") !== "false";

  const filtered = data.observations.filter((row) => {
    if (year !== null && row.year !== year) return false;
    if (hasDepartmentFilter && row.departmentId !== departmentId) return false;
    if (indicatorCode && row.indicatorId !== indicatorId) return false;
    if (!includeManual && row.isManual) return false;
    return true;
  });

  return NextResponse.json({
    observations: filtered,
    departments: data.departments,
    indicators: data.indicators,
    total: filtered.length,
    sources: data.sources,
    etlRuns: data.etlRuns,
    isSynthetic: data.isSynthetic,
    databaseStatus: data.databaseStatus,
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    const expected = process.env.ETL_ADMIN_TOKEN;
    if (!expected) return NextResponse.json({ error: "ETL_ADMIN_TOKEN doit être configuré pour autoriser les saisies manuelles." }, { status: 503 });
    const authorization = request.headers.get("authorization");
    const provided = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : request.headers.get("x-etl-token");
    const actualBytes = Buffer.from(provided ?? "");
    const expectedBytes = Buffer.from(expected);
    if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
      return NextResponse.json({ error: "Jeton d’administration manquant ou invalide." }, { status: 401 });
    }
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ error: "Les champs de l’observation sont invalides." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const code = typeof body.indicatorCode === "string" ? body.indicatorCode : "";
  const year = Number(body.year);
  const value = Number(body.value);
  const departmentId = body.departmentId === null || body.departmentId === "national" || body.departmentId === ""
    ? null
    : Number(body.departmentId);

  if (!code || !Number.isInteger(year) || year < 2015 || year > 2024 || !Number.isFinite(value)) {
    return NextResponse.json({ error: "Indicateur, année (2015–2024) ou valeur invalide." }, { status: 400 });
  }
  if (departmentId !== null && !Number.isInteger(departmentId)) {
    return NextResponse.json({ error: "Département invalide." }, { status: 400 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json({ error: "PostgreSQL n’est pas configuré : la saisie n’a pas été enregistrée." }, { status: 503 });
  }

  try {
    const [indicator] = await database.db.select().from(indicators).where(eq(indicators.code, code)).limit(1);
    if (!indicator) return NextResponse.json({ error: "Indicateur inconnu." }, { status: 400 });
    if (departmentId !== null) {
      const [department] = await database.db.select({ id: departments.id }).from(departments).where(eq(departments.id, departmentId)).limit(1);
      if (!department) return NextResponse.json({ error: "Le département sélectionné n’existe pas." }, { status: 400 });
    }
    const limits = INDICATOR_LIMITS[code];
    if (limits && (value < limits.minimum || value > limits.maximum)) {
      return NextResponse.json({ error: `La valeur doit être comprise entre ${limits.minimum} et ${limits.maximum}.` }, { status: 400 });
    }

    const [saved] = await database.db.insert(observations).values({
      indicatorId: indicator.id,
      departmentId,
      year,
      value,
      isManual: true,
    }).onConflictDoUpdate({
      target: [observations.indicatorId, observations.departmentId, observations.year],
      set: { value, isManual: true, createdAt: new Date() },
    }).returning();

    return NextResponse.json({
      observation: saved,
      message: "Observation manuelle enregistrée dans PostgreSQL.",
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "La base de données n’est pas prête. Vérifiez les migrations Drizzle." }, { status: 503 });
  }
}

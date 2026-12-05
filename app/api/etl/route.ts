import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runWorldBankEtl } from "@/lib/etl";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function matchesSecret(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const actualBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function tokenFromRequest(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  return request.headers.get("x-etl-token");
}

async function executePipeline() {
  try {
    const result = await runWorldBankEtl();
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json(
      {
        error: "La synchronisation a échoué. Vérifiez la disponibilité de la source et la configuration Supabase.",
      },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}

export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json(
      { error: "CRON_SECRET n'est pas configuré." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!matchesSecret(tokenFromRequest(request), expected)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  }
  return executePipeline();
}

export async function POST(request: Request) {
  const expected = process.env.ETL_ADMIN_TOKEN || process.env.CRON_SECRET;
  const isDevelopment = process.env.NODE_ENV !== "production";

  if (!expected && !isDevelopment) {
    return NextResponse.json(
      { error: "Configurez ETL_ADMIN_TOKEN pour autoriser les imports manuels." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (expected && !matchesSecret(tokenFromRequest(request), expected)) {
    return NextResponse.json({ error: "Jeton ETL invalide." }, { status: 401 });
  }

  return executePipeline();
}

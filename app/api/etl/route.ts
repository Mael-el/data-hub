import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getBIDashboardData } from "@/lib/bi-dashboard-data";
import { getDatabase } from "@/lib/db";
import { runBIPipeline, type EtlLiveEvent } from "@/lib/etl-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function matchesSecret(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const actualBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function tokenFromRequest(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) return authorization.slice(7).trim();
  return request.headers.get("x-etl-token");
}

async function runCronPipeline(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ error: "CRON_SECRET n’est pas configuré." }, { status: 503 });
  if (!matchesSecret(tokenFromRequest(request), expected)) return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  const database = getDatabase();
  if (!database) return NextResponse.json({ error: "DATABASE_URL n’est pas configuré." }, { status: 503 });

  try {
    const run = await runBIPipeline(database, "cron", () => undefined);
    return NextResponse.json({ run }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Le pipeline planifié a échoué." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("trigger") === "cron") return runCronPipeline(request);

  const data = await getBIDashboardData();
  return NextResponse.json({
    runs: data.etlRuns,
    databaseStatus: data.databaseStatus,
    isSynthetic: data.isSynthetic,
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request) {
  const expected = process.env.ETL_ADMIN_TOKEN || process.env.CRON_SECRET;
  const isDevelopment = process.env.NODE_ENV !== "production";
  if (!expected && !isDevelopment) {
    return NextResponse.json({ error: "Configurez ETL_ADMIN_TOKEN pour autoriser les imports manuels." }, { status: 503 });
  }
  if (expected && !matchesSecret(tokenFromRequest(request), expected)) {
    return NextResponse.json({ error: "Jeton ETL invalide." }, { status: 401 });
  }

  const database = getDatabase();
  if (!database) {
    return NextResponse.json({ error: "PostgreSQL n’est pas configuré : le pipeline n’a pas été lancé." }, { status: 503 });
  }

  const encoder = new TextEncoder();
  let streamOpen = true;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: EtlLiveEvent) => {
        if (!streamOpen) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          streamOpen = false;
        }
      };

      void runBIPipeline(database, "manual", send)
        .catch(() => undefined)
        .finally(() => {
          if (!streamOpen) return;
          try {
            controller.close();
          } catch {
            streamOpen = false;
          }
        });
    },
    cancel() {
      streamOpen = false;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

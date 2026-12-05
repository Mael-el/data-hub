import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StorageStatus = "connected" | "not-configured" | "unavailable";

async function checkStorage(): Promise<StorageStatus> {
  const client = getSupabaseAdmin();
  if (!client) return "not-configured";

  try {
    const { error } = await client
      .from("datasets")
      .select("source_key")
      .eq("source_key", "world_bank_benin")
      .maybeSingle();
    return error ? "unavailable" : "connected";
  } catch {
    return "unavailable";
  }
}

export async function GET() {
  const storage = await checkStorage();
  return NextResponse.json(
    {
      status: storage === "unavailable" ? "degraded" : "ok",
      service: "benin-data-hub",
      storage,
      source: "world-bank-v2",
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/dashboard-data";

export const runtime = "nodejs";
export async function GET(request: Request) {
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const data = await getDashboardData({ force: refresh });

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

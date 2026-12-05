import "server-only";
import { INDICATORS, getIndicator, type IndicatorCode } from "@/lib/indicators";
import { createFallbackDashboardData } from "@/lib/fallback";
import type { DashboardData, EtlRunSummary, Observation } from "@/lib/types";
import { fetchWorldBankData } from "@/lib/world-bank";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

const SOURCE_NAME = "Banque mondiale";

interface StoredObservation {
  indicator_code: unknown;
  year: unknown;
  value: unknown;
  source_updated_at?: unknown;
  imported_at?: unknown;
}

function toStoredObservations(rows: unknown): {
  observations: Observation[];
  sourceUpdatedAt: string | null;
  fetchedAt: string | null;
} {
  if (!Array.isArray(rows)) return { observations: [], sourceUpdatedAt: null, fetchedAt: null };

  const observations: Observation[] = [];
  let sourceUpdatedAt: string | null = null;
  let fetchedAt: string | null = null;

  for (const candidate of rows) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const row = candidate as StoredObservation;
    if (typeof row.indicator_code !== "string" || !getIndicator(row.indicator_code)) continue;
    if (row.value === null || row.value === undefined) continue;

    const year = Number(row.year);
    const value = Number(row.value);
    if (!Number.isInteger(year) || !Number.isFinite(value)) continue;

    observations.push({
      code: row.indicator_code as IndicatorCode,
      year,
      value,
    });

    if (typeof row.source_updated_at === "string") {
      if (!sourceUpdatedAt || row.source_updated_at > sourceUpdatedAt) {
        sourceUpdatedAt = row.source_updated_at;
      }
    }
    if (typeof row.imported_at === "string") {
      if (!fetchedAt || row.imported_at > fetchedAt) fetchedAt = row.imported_at;
    }
  }

  const unique = new Map<string, Observation>();
  for (const observation of observations) {
    unique.set(`${observation.code}:${observation.year}`, observation);
  }

  return {
    observations: [...unique.values()].sort(
      (left, right) => left.year - right.year || left.code.localeCompare(right.code),
    ),
    sourceUpdatedAt,
    fetchedAt,
  };
}

async function readStoredObservations(client: SupabaseClient): Promise<{
  observations: Observation[];
  sourceUpdatedAt: string | null;
  fetchedAt: string | null;
}> {
  const { data, error } = await client
    .from("indicator_observations")
    .select("indicator_code, year, value, source_updated_at, imported_at")
    .in("indicator_code", INDICATORS.map((indicator) => indicator.code))
    .order("year", { ascending: true })
    .limit(2_000);

  if (error) throw error;
  return toStoredObservations(data);
}

async function readLatestEtlRun(client: SupabaseClient): Promise<EtlRunSummary | null> {
  try {
    const { data, error } = await client
      .from("etl_runs")
      .select("status, started_at, finished_at, records_processed, error_message, details")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;

    const details = typeof data.details === "object" && data.details !== null
      ? data.details as Record<string, unknown>
      : {};

    return {
      status: String(data.status ?? "unknown"),
      startedAt: typeof data.started_at === "string" ? data.started_at : null,
      finishedAt: typeof data.finished_at === "string" ? data.finished_at : null,
      recordsProcessed: Number(data.records_processed ?? 0),
      message: typeof data.error_message === "string" ? data.error_message : null,
      sourceUpdatedAt: typeof details.source_updated_at === "string"
        ? details.source_updated_at
        : null,
    };
  } catch {
    return null;
  }
}

async function readDatabaseSnapshot(client: SupabaseClient): Promise<{
  observations: Observation[];
  sourceUpdatedAt: string | null;
  fetchedAt: string | null;
}> {
  try {
    return await readStoredObservations(client);
  } catch {
    return { observations: [], sourceUpdatedAt: null, fetchedAt: null };
  }
}

export async function getDashboardData(options: { force?: boolean } = {}): Promise<DashboardData> {
  const client = getSupabaseAdmin();
  const latestRunPromise = client ? readLatestEtlRun(client) : Promise.resolve(null);

  try {
    const live = await fetchWorldBankData({ force: options.force });
    const latestEtlRun = await latestRunPromise;
    return {
      mode: "live",
      sourceName: SOURCE_NAME,
      sourceUpdatedAt: live.sourceUpdatedAt,
      fetchedAt: new Date().toISOString(),
      observations: live.observations,
      recordCount: live.observations.length,
      storageConfigured: Boolean(client),
      latestEtlRun,
    };
  } catch {
    const snapshot = client
      ? await readDatabaseSnapshot(client)
      : { observations: [], sourceUpdatedAt: null, fetchedAt: null };
    const latestEtlRun = await latestRunPromise;

    if (snapshot.observations.length) {
      return {
        mode: "database",
        sourceName: SOURCE_NAME,
        sourceUpdatedAt: snapshot.sourceUpdatedAt,
        fetchedAt: snapshot.fetchedAt ?? new Date().toISOString(),
        observations: snapshot.observations,
        recordCount: snapshot.observations.length,
        storageConfigured: true,
        latestEtlRun,
      };
    }

    const fallback = createFallbackDashboardData();
    return {
      ...fallback,
      storageConfigured: Boolean(client),
      latestEtlRun,
    };
  }
}

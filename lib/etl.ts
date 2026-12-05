import "server-only";
import { INDICATORS } from "@/lib/indicators";
import type { EtlResult } from "@/lib/types";
import { fetchWorldBankData } from "@/lib/world-bank";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

const SOURCE_KEY = "world_bank_benin";
const SOURCE_URL = "https://api.worldbank.org/v2/country/BEN/indicator";
const CHUNK_SIZE = 500;
const SAFE_ERROR_MESSAGE = "La collecte ou la persistance a échoué. Consultez les journaux serveur.";

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

async function insertRunFailure(
  client: SupabaseClient | null,
  startedAt: string,
  sourceUpdatedAt: string | null,
  recordsProcessed: number,
): Promise<void> {
  if (!client) return;
  const finishedAt = new Date().toISOString();
  try {
    await client.from("datasets").update({
      last_status: "failed",
      last_error: SAFE_ERROR_MESSAGE,
      updated_at: finishedAt,
    }).eq("source_key", SOURCE_KEY);
    await client.from("etl_runs").insert({
      source_key: SOURCE_KEY,
      status: "failed",
      started_at: startedAt,
      finished_at: finishedAt,
      records_processed: recordsProcessed,
      error_message: SAFE_ERROR_MESSAGE,
      details: { source_updated_at: sourceUpdatedAt },
    });
  } catch {
    // L'échec du journal ne doit jamais masquer l'erreur du pipeline.
  }
}

export async function runWorldBankEtl(): Promise<EtlResult> {
  const startedAt = new Date().toISOString();
  const client = getSupabaseAdmin();
  let sourceUpdatedAt: string | null = null;
  let recordsProcessed = 0;

  try {
    const source = await fetchWorldBankData({ force: true });
    sourceUpdatedAt = source.sourceUpdatedAt;
    const observations = source.observations;
    recordsProcessed = observations.length;
    const finishedAt = new Date().toISOString();

    if (!client) {
      return {
        status: "success",
        source: SOURCE_KEY,
        sourceUpdatedAt,
        rowsProcessed: observations.length,
        rowsPersisted: 0,
        persistence: "not-configured",
        startedAt,
        finishedAt,
        runId: null,
      };
    }

    const indicatorRows = INDICATORS.map((indicator) => ({
      code: indicator.code,
      label: indicator.label,
      category: indicator.category,
      unit: indicator.unit,
      source_name: "Banque mondiale",
      source_url: SOURCE_URL,
      updated_at: finishedAt,
    }));

    const indicatorUpsert = await client
      .from("indicators")
      .upsert(indicatorRows, { onConflict: "code" });
    throwIfError(indicatorUpsert.error);

    const rows = observations.map((observation) => ({
      country_code: "BEN",
      indicator_code: observation.code,
      year: observation.year,
      value: observation.value,
      source_updated_at: sourceUpdatedAt,
      imported_at: finishedAt,
    }));

    for (let offset = 0; offset < rows.length; offset += CHUNK_SIZE) {
      const chunk = rows.slice(offset, offset + CHUNK_SIZE);
      const result = await client
        .from("indicator_observations")
        .upsert(chunk, { onConflict: "country_code,indicator_code,year" });
      throwIfError(result.error);
    }

    const datasetUpsert = await client.from("datasets").upsert(
      {
        source_key: SOURCE_KEY,
        name: "Indicateurs nationaux du Bénin",
        source_url: SOURCE_URL,
        last_status: "success",
        last_success_at: finishedAt,
        last_error: null,
        records_count: rows.length,
        source_updated_at: sourceUpdatedAt,
        updated_at: finishedAt,
      },
      { onConflict: "source_key" },
    );
    throwIfError(datasetUpsert.error);

    const runInsert = await client
      .from("etl_runs")
      .insert({
        source_key: SOURCE_KEY,
        status: "success",
        started_at: startedAt,
        finished_at: finishedAt,
        records_processed: rows.length,
        error_message: null,
        details: {
          source_updated_at: sourceUpdatedAt,
          indicators: INDICATORS.length,
          validation: "finite, known indicator, BEN, unique indicator/year",
        },
      })
      .select("id")
      .single();
    throwIfError(runInsert.error);

    return {
      status: "success",
      source: SOURCE_KEY,
      sourceUpdatedAt,
      rowsProcessed: rows.length,
      rowsPersisted: rows.length,
      persistence: "supabase",
      startedAt,
      finishedAt,
      runId: typeof runInsert.data?.id === "string" ? runInsert.data.id : null,
    };
  } catch (error) {
    await insertRunFailure(client, startedAt, sourceUpdatedAt, recordsProcessed);
    throw error;
  }
}

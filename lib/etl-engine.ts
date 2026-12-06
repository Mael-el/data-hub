import "server-only";
import { eq, sql } from "drizzle-orm";
import { dataSources, etlRuns, observations, type EtlLogEntry } from "@/lib/bi-schema";
import { createDemoDataset, INDICATOR_LIMITS, SOURCE_INDICATOR_IDS } from "@/lib/demo-data";
import { resolveDepartmentName } from "@/lib/communes";
import type { DatabaseHandle } from "@/lib/seed-database";
import type { EtlRunRecord } from "@/lib/bi-types";

interface RawObservation {
  indicatorId: number;
  territory: string;
  year: number;
  value: number | null;
  unit: string;
}

interface PreparedObservation {
  indicatorId: number;
  departmentId: number | null;
  year: number;
  value: number | null;
  unit: string;
}

export interface EtlRunStats {
  rowsExtracted: number;
  rowsCleaned: number;
  rowsRejected: number;
  rowsLoaded: number;
  durationMs: number;
}

export type EtlLiveEvent =
  | { type: "log"; runId: number; currentStep: number; entry: EtlLogEntry; stats: EtlRunStats }
  | { type: "complete"; run: EtlRunRecord }
  | { type: "error"; runId: number; message: string; entry: EtlLogEntry; stats: EtlRunStats };

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function makeLog(stage: EtlLogEntry["stage"], level: EtlLogEntry["level"], message: string): EtlLogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    stage,
    level,
    message,
  };
}

function extractSyntheticRows(): RawObservation[] {
  const demo = createDemoDataset();
  const departmentNames = new Map(demo.departments.map((department) => [department.id, department.name]));
  const indicatorById = new Map(demo.indicators.map((indicator) => [indicator.id, indicator]));

  const rows: RawObservation[] = demo.observations.map((row) => {
    const indicator = indicatorById.get(row.indicatorId);
    let value: number | null = row.value;
    let unit = indicator?.unit ?? "";
    if (indicator?.format === "percent" && row.id % 31 === 0 && value !== null) {
      value /= 100;
      unit = "fraction";
    } else if (indicator?.code === "POP_TOT" && row.id % 47 === 0 && value !== null) {
      value /= 1_000;
      unit = "milliers";
    }
    if (row.id % 197 === 0) value = null;

    const departmentName = row.departmentId === null ? "Bénin" : departmentNames.get(row.departmentId) ?? "";
    const communeAliases: Record<string, string> = {
      Alibori: "Kandi",
      Atacora: "Natitingou",
      Atlantique: "Allada",
      Borgou: "Parakou",
      Collines: "Dassa-Zoumè",
      Couffo: "Aplahoué",
      Donga: "Djougou",
      Littoral: "Cotonou",
      Mono: "Lokossa",
      "Ouémé": "Porto-Novo",
      Plateau: "Pobè",
      Zou: "Abomey",
    };

    return {
      indicatorId: row.indicatorId,
      territory: row.id % 3 === 0 ? communeAliases[departmentName] ?? departmentName : departmentName,
      year: row.year,
      value,
      unit,
    };
  });

  for (let index = 0; index < 18; index += 1) {
    rows.push({ ...rows[index] });
  }
  rows.push(
    { indicatorId: 4, territory: "Alibori", year: 2024, value: 245, unit: "% de la population" },
    { indicatorId: 9, territory: "Cotonou", year: 2024, value: 138, unit: "% de la population" },
    { indicatorId: 999, territory: "Kandi", year: 2022, value: 4, unit: "inconnue" },
    { indicatorId: 3, territory: "Atlantide", year: 2022, value: 6, unit: "% annuel" },
  );
  return rows;
}

export async function runBIPipeline(
  database: DatabaseHandle,
  triggerType: "manual" | "cron",
  onEvent: (event: EtlLiveEvent) => void,
): Promise<EtlRunRecord> {
  const started = Date.now();
  const startedAt = new Date(started);
  const stats: EtlRunStats = { rowsExtracted: 0, rowsCleaned: 0, rowsRejected: 0, rowsLoaded: 0, durationMs: 0 };
  const log: EtlLogEntry[] = [];
  const [createdRun] = await database.db.insert(etlRuns).values({
    name: "Synchronisation des indicateurs du Bénin",
    status: "running",
    triggerType,
    startedAt,
    log,
  }).returning({ id: etlRuns.id });
  const runId = createdRun.id;

  const recordProgress = async (entry: EtlLogEntry, currentStep: number) => {
    log.push(entry);
    stats.durationMs = Date.now() - started;
    await database.db.update(etlRuns).set({
      log: [...log],
      rowsExtracted: stats.rowsExtracted,
      rowsCleaned: stats.rowsCleaned,
      rowsRejected: stats.rowsRejected,
      rowsLoaded: stats.rowsLoaded,
      durationMs: stats.durationMs,
    }).where(eq(etlRuns.id, runId));
    onEvent({ type: "log", runId, currentStep, entry, stats: { ...stats } });
    await wait(350);
  };

  try {
    await recordProgress(makeLog("extraction", "info", "Connexion aux 8 connecteurs de démonstration et lecture des séries 2015–2024."), 0);
    const rawRows = extractSyntheticRows();
    stats.rowsExtracted = rawRows.length;
    await recordProgress(makeLog("extraction", "success", `${stats.rowsExtracted.toLocaleString("fr-FR")} lignes extraites depuis les sources simulées.`), 0);

    await recordProgress(makeLog("nettoyage", "info", "Contrôle des codes, années et plages ; déduplication sur indicateur × département × année."), 1);
    const demo = createDemoDataset();
    const departmentIdByName = new Map(demo.departments.map((department) => [department.name, department.id]));
    const indicatorById = new Map(demo.indicators.map((indicator) => [indicator.id, indicator]));
    const seen = new Set<string>();
    const prepared: PreparedObservation[] = [];
    let outlierCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;

    for (const row of rawRows) {
      const indicator = indicatorById.get(row.indicatorId);
      const national = ["Bénin", "National", "Bénin (national)"].includes(row.territory);
      const departmentName = national ? null : resolveDepartmentName(row.territory);
      const departmentId = departmentName ? departmentIdByName.get(departmentName) : null;
      if (!indicator || (!national && (!departmentName || departmentId === undefined)) || row.year < 2015 || row.year > 2024) {
        invalidCount += 1;
        continue;
      }

      let value = row.value;
      let unit = row.unit;
      if (value !== null) {
        if (unit === "fraction") {
          value *= 100;
          unit = indicator.unit;
        } else if (unit === "milliers") {
          value *= 1_000;
          unit = indicator.unit;
        }
        const limits = INDICATOR_LIMITS[indicator.code];
        if (!Number.isFinite(value) || !limits || value < limits.minimum || value > limits.maximum) {
          outlierCount += 1;
          continue;
        }
      }

      const key = `${row.indicatorId}:${departmentId ?? "national"}:${row.year}`;
      if (seen.has(key)) {
        duplicateCount += 1;
        continue;
      }
      seen.add(key);
      prepared.push({
        indicatorId: row.indicatorId,
        departmentId: departmentId ?? null,
        year: row.year,
        value,
        unit,
      });
    }

    stats.rowsRejected = invalidCount + outlierCount + duplicateCount;
    stats.rowsCleaned = prepared.length;
    await recordProgress(makeLog(
      "nettoyage",
      outlierCount ? "warning" : "success",
      `${duplicateCount} doublons et ${outlierCount} valeurs aberrantes écartés ; ${invalidCount} lignes invalides rejetées. ${prepared.filter((row) => row.value === null).length} valeurs manquantes à imputer.`,
    ), 1);

    await recordProgress(makeLog("transformation", "info", "Harmonisation des communes, normalisation des unités et imputation par médiane départementale."), 2);
    const groupedValues = new Map<string, number[]>();
    for (const row of prepared) {
      if (row.value === null) continue;
      const group = `${row.indicatorId}:${row.departmentId ?? "national"}`;
      const values = groupedValues.get(group) ?? [];
      values.push(row.value);
      groupedValues.set(group, values);
    }
    const nationalValues = new Map<number, number[]>();
    for (const row of prepared) {
      if (row.value === null || row.departmentId !== null) continue;
      const values = nationalValues.get(row.indicatorId) ?? [];
      values.push(row.value);
      nationalValues.set(row.indicatorId, values);
    }

    let imputedCount = 0;
    const transformed = prepared.flatMap((row) => {
      let value = row.value;
      if (value === null) {
        value = median(groupedValues.get(`${row.indicatorId}:${row.departmentId ?? "national"}`) ?? [])
          ?? median(nationalValues.get(row.indicatorId) ?? []);
        if (value === null) {
          stats.rowsRejected += 1;
          return [];
        }
        imputedCount += 1;
      }
      return [{ ...row, value }];
    });
    stats.rowsCleaned = transformed.length;
    await recordProgress(makeLog(
      "transformation",
      "success",
      `${transformed.length.toLocaleString("fr-FR")} lignes harmonisées ; ${imputedCount} médianes départementales imputées ; fractions et milliers convertis dans l’unité du catalogue.`,
    ), 2);

    await recordProgress(makeLog("chargement", "info", "Écriture transactionnelle dans PostgreSQL ; les saisies manuelles sont protégées."), 3);
    let loaded = 0;
    const collectedAt = new Date();
    await database.db.transaction(async (transaction) => {
      for (let offset = 0; offset < transformed.length; offset += 300) {
        const batch = transformed.slice(offset, offset + 300).map((row) => ({
          indicatorId: row.indicatorId,
          departmentId: row.departmentId,
          year: row.year,
          value: row.value as number,
          isManual: false,
        }));
        const inserted = await transaction.insert(observations).values(batch).onConflictDoUpdate({
          target: [observations.indicatorId, observations.departmentId, observations.year],
          set: { value: sql`excluded.value`, isManual: false, createdAt: new Date() },
          setWhere: sql`${observations.isManual} = false`,
        }).returning({ id: observations.id });
        loaded += inserted.length;
      }

      const sourceRows = await transaction.select().from(dataSources);
      for (const source of sourceRows) {
        const indicatorIds = SOURCE_INDICATOR_IDS[source.name] ?? [];
        await transaction.update(dataSources).set({
          lastCollected: collectedAt,
          recordsCount: indicatorIds.length * 10 * 13,
        }).where(eq(dataSources.id, source.id));
      }
    });
    stats.rowsLoaded = loaded;

    const finishedAt = new Date();
    stats.durationMs = finishedAt.getTime() - started;
    const status = stats.rowsRejected > 0 ? "partial" : "success";
    const finishEntry = makeLog("chargement", "success", `${stats.rowsLoaded.toLocaleString("fr-FR")} observations écrites ou mises à jour dans PostgreSQL.`);
    log.push(finishEntry);
    await database.db.update(etlRuns).set({
      status,
      rowsExtracted: stats.rowsExtracted,
      rowsCleaned: stats.rowsCleaned,
      rowsRejected: stats.rowsRejected,
      rowsLoaded: stats.rowsLoaded,
      durationMs: stats.durationMs,
      log: [...log],
      finishedAt,
    }).where(eq(etlRuns.id, runId));

    onEvent({ type: "log", runId, currentStep: 3, entry: finishEntry, stats: { ...stats } });
    const run: EtlRunRecord = {
      id: runId,
      name: "Synchronisation des indicateurs du Bénin",
      status,
      triggerType,
      rowsExtracted: stats.rowsExtracted,
      rowsCleaned: stats.rowsCleaned,
      rowsRejected: stats.rowsRejected,
      rowsLoaded: stats.rowsLoaded,
      durationMs: stats.durationMs,
      log: [...log],
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
    };
    onEvent({ type: "complete", run });
    return run;
  } catch {
    const finishedAt = new Date();
    stats.durationMs = finishedAt.getTime() - started;
    const entry = makeLog("systeme", "error", "L’exécution a échoué pendant une étape du pipeline. Vérifiez PostgreSQL et les journaux du serveur.");
    log.push(entry);
    try {
      await database.db.update(etlRuns).set({
        status: "failed",
        rowsExtracted: stats.rowsExtracted,
        rowsCleaned: stats.rowsCleaned,
        rowsRejected: stats.rowsRejected,
        rowsLoaded: stats.rowsLoaded,
        durationMs: stats.durationMs,
        log: [...log],
        finishedAt,
      }).where(eq(etlRuns.id, runId));
    } catch {
      // Preserve the original pipeline failure without exposing database details.
    }
    onEvent({ type: "error", runId, message: entry.message, entry, stats: { ...stats } });
    throw new Error("Le pipeline ETL a échoué.");
  }
}

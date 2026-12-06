import "server-only";
import { asc, desc } from "drizzle-orm";
import { dataSources, departments, etlRuns, indicators, observations } from "@/lib/bi-schema";
import { createDemoDataset } from "@/lib/demo-data";
import type { BIDashboardData, DataSourceStatus, IndicatorFormat } from "@/lib/bi-types";
import { getDatabase } from "@/lib/db";
import { seedDatabase } from "@/lib/seed-database";

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function seedIfEmpty(database: NonNullable<ReturnType<typeof getDatabase>>) {
  const existing = await database.db.select({ id: departments.id }).from(departments).limit(1);
  if (!existing.length) await seedDatabase(database);
}

export async function getBIDashboardData(): Promise<BIDashboardData> {
  const database = getDatabase();
  if (!database) return createDemoDataset();

  try {
    await seedIfEmpty(database);
    const [departmentRows, indicatorRows, observationRows, sourceRows, runRows] = await Promise.all([
      database.db.select().from(departments).orderBy(asc(departments.id)),
      database.db.select().from(indicators).orderBy(asc(indicators.id)),
      database.db.select().from(observations).orderBy(asc(observations.year), asc(observations.indicatorId)),
      database.db.select().from(dataSources).orderBy(asc(dataSources.id)),
      database.db.select().from(etlRuns).orderBy(desc(etlRuns.startedAt)).limit(100),
    ]);

    const observationRecords = observationRows.map((row) => ({
      id: row.id,
      indicatorId: row.indicatorId,
      departmentId: row.departmentId,
      year: row.year,
      value: Number(row.value),
      isManual: row.isManual,
      createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
    }));
    const latestCollected = sourceRows
      .map((source) => toIso(source.lastCollected))
      .filter((value): value is string => value !== null)
      .sort((left, right) => right.localeCompare(left))[0] ?? null;

    return {
      departments: departmentRows.map((row) => ({ ...row, population: Number(row.population), areaKm2: Number(row.areaKm2), lat: Number(row.lat), lng: Number(row.lng) })),
      indicators: indicatorRows.map((row) => ({ ...row, format: row.format as IndicatorFormat })),
      observations: observationRecords,
      sources: sourceRows.map((row) => ({
        ...row,
        lastCollected: toIso(row.lastCollected),
        status: row.status as DataSourceStatus,
      })),
      etlRuns: runRows.map((row) => ({
        ...row,
        status: row.status as "success" | "partial" | "failed" | "running",
        triggerType: row.triggerType as "manual" | "cron" | "seed",
        log: Array.isArray(row.log) ? row.log : [],
        startedAt: toIso(row.startedAt) ?? new Date().toISOString(),
        finishedAt: toIso(row.finishedAt),
      })),
      databaseStatus: "connected",
      isSynthetic: true,
      updatedAt: latestCollected ?? new Date().toISOString(),
    };
  } catch {
    return { ...createDemoDataset(), databaseStatus: "unavailable" };
  }
}

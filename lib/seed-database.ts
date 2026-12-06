import "server-only";
import { sql } from "drizzle-orm";
import { dataSources, departments, etlRuns, indicators, observations } from "@/lib/bi-schema";
import { createDemoDataset } from "@/lib/demo-data";
import type { getDatabase } from "@/lib/db";

export type DatabaseHandle = NonNullable<ReturnType<typeof getDatabase>>;

export async function seedDatabase(database: DatabaseHandle): Promise<{ seeded: boolean; counts: Record<string, number> }> {
  const demo = createDemoDataset();
  let seeded = false;

  await database.db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(735420261205)`);
    const existing = await tx.select({ id: departments.id }).from(departments).limit(1);
    if (existing.length) return;

    const insertedDepartments = await tx.insert(departments).values(demo.departments.map((department) => ({
      name: department.name,
      capital: department.capital,
      population: department.population,
      areaKm2: department.areaKm2,
      lat: department.lat,
      lng: department.lng,
      region: department.region,
    }))).returning({ id: departments.id, name: departments.name });
    const departmentIds = new Map(insertedDepartments.map((department) => [department.name, department.id]));

    const insertedIndicators = await tx.insert(indicators).values(demo.indicators.map((indicator) => ({
      code: indicator.code,
      name: indicator.name,
      category: indicator.category,
      unit: indicator.unit,
      description: indicator.description,
      sourceName: indicator.sourceName,
      format: indicator.format,
    }))).returning({ id: indicators.id, code: indicators.code });
    const indicatorIds = new Map(insertedIndicators.map((indicator) => [indicator.code, indicator.id]));

    await tx.insert(dataSources).values(demo.sources.map((source) => ({
      name: source.name,
      organization: source.organization,
      url: source.url,
      format: source.format,
      category: source.category,
      reliability: source.reliability,
      frequency: source.frequency,
      lastCollected: source.lastCollected ? new Date(source.lastCollected) : null,
      status: source.status,
      recordsCount: source.recordsCount,
      description: source.description,
    })));

    const rows = demo.observations.map((observation) => {
      const indicator = demo.indicators.find((item) => item.id === observation.indicatorId);
      const department = observation.departmentId === null
        ? null
        : demo.departments.find((item) => item.id === observation.departmentId);
      const indicatorId = indicator ? indicatorIds.get(indicator.code) : undefined;
      const departmentId = department ? departmentIds.get(department.name) : null;
      if (!indicatorId || (observation.departmentId !== null && departmentId === undefined)) {
        throw new Error("Le jeu de démonstration contient une clé étrangère inconnue.");
      }
      return {
        indicatorId,
        departmentId: departmentId ?? null,
        year: observation.year,
        value: observation.value,
        isManual: observation.isManual,
        createdAt: new Date(observation.createdAt),
      };
    });

    for (let offset = 0; offset < rows.length; offset += 400) {
      await tx.insert(observations).values(rows.slice(offset, offset + 400));
    }

    await tx.insert(etlRuns).values(demo.etlRuns.map((run) => ({
      name: run.name,
      status: run.status,
      triggerType: run.triggerType,
      rowsExtracted: run.rowsExtracted,
      rowsCleaned: run.rowsCleaned,
      rowsRejected: run.rowsRejected,
      rowsLoaded: run.rowsLoaded,
      durationMs: run.durationMs,
      log: run.log,
      startedAt: new Date(run.startedAt),
      finishedAt: run.finishedAt ? new Date(run.finishedAt) : null,
    })));

    seeded = true;
  });

  return {
    seeded,
    counts: {
      departments: demo.departments.length,
      indicators: demo.indicators.length,
      observations: demo.observations.length,
      sources: demo.sources.length,
      etlRuns: demo.etlRuns.length,
    },
  };
}

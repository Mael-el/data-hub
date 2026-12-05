import type { IndicatorCode } from "@/lib/indicators";

export type DataMode = "live" | "database" | "snapshot";

export interface Observation {
  code: IndicatorCode;
  year: number;
  value: number;
}

export interface EtlRunSummary {
  status: "success" | "partial" | "failed" | string;
  startedAt: string | null;
  finishedAt: string | null;
  recordsProcessed: number;
  message: string | null;
  sourceUpdatedAt: string | null;
}

export interface DashboardData {
  mode: DataMode;
  sourceName: string;
  sourceUpdatedAt: string | null;
  fetchedAt: string;
  observations: Observation[];
  recordCount: number;
  storageConfigured: boolean;
  latestEtlRun: EtlRunSummary | null;
}

export interface EtlResult {
  status: "success";
  source: string;
  sourceUpdatedAt: string | null;
  rowsProcessed: number;
  rowsPersisted: number;
  persistence: "supabase" | "not-configured";
  startedAt: string;
  finishedAt: string;
  runId: string | null;
}

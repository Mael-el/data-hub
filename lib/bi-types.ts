import type { EtlLogEntry } from "@/lib/bi-schema";

export type IndicatorFormat = "number" | "currency" | "percent" | "years" | "rate";
export type DataSourceStatus = "demo" | "connected" | "attention" | "planned";

export interface DepartmentRecord {
  id: number;
  name: string;
  capital: string;
  population: number;
  areaKm2: number;
  lat: number;
  lng: number;
  region: string;
}

export interface IndicatorRecord {
  id: number;
  code: string;
  name: string;
  category: string;
  unit: string;
  description: string;
  sourceName: string;
  format: IndicatorFormat;
}

export interface ObservationRecord {
  id: number;
  indicatorId: number;
  departmentId: number | null;
  year: number;
  value: number;
  isManual: boolean;
  createdAt: string;
}

export interface DataSourceRecord {
  id: number;
  name: string;
  organization: string;
  url: string;
  format: string;
  category: string;
  reliability: number;
  frequency: string;
  lastCollected: string | null;
  status: DataSourceStatus;
  recordsCount: number;
  description: string;
}

export interface EtlRunRecord {
  id: number;
  name: string;
  status: "success" | "partial" | "failed" | "running";
  triggerType: "manual" | "cron" | "seed";
  rowsExtracted: number;
  rowsCleaned: number;
  rowsRejected: number;
  rowsLoaded: number;
  durationMs: number;
  log: EtlLogEntry[];
  startedAt: string;
  finishedAt: string | null;
}

export interface BIDashboardData {
  departments: DepartmentRecord[];
  indicators: IndicatorRecord[];
  observations: ObservationRecord[];
  sources: DataSourceRecord[];
  etlRuns: EtlRunRecord[];
  databaseStatus: "connected" | "not-configured" | "unavailable";
  isSynthetic: boolean;
  updatedAt: string;
}

export interface DashboardSettings {
  theme: "light" | "dark";
  accent: "benin" | "gold" | "navy" | "red";
  density: "compact" | "comfortable" | "large";
  animations: boolean;
  year: number;
  departmentId: number | null;
  indicatorCode: string;
  compareNational: boolean;
  sparklines: boolean;
  chartGrid: boolean;
  mapPalette: "green" | "warm" | "blue" | "gold" | "red";
  showMapValues: boolean;
  showManual: boolean;
  rowsPerPage: 14 | 25 | 50;
  favoriteIndicatorCodes: string[];
}

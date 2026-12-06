import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

export interface EtlLogEntry {
  id: string;
  at: string;
  stage: "extraction" | "nettoyage" | "transformation" | "chargement" | "systeme";
  level: "info" | "success" | "warning" | "error";
  message: string;
}

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 80 }).notNull().unique(),
  capital: varchar("capital", { length: 80 }).notNull(),
  population: integer("population").notNull(),
  areaKm2: doublePrecision("area_km2").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  region: varchar("region", { length: 40 }).notNull(),
});

export const indicators = pgTable("indicators", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  unit: varchar("unit", { length: 80 }).notNull(),
  description: text("description").notNull(),
  sourceName: varchar("source_name", { length: 120 }).notNull(),
  format: varchar("format", { length: 24 }).notNull(),
});

export const observations = pgTable("observations", {
  id: serial("id").primaryKey(),
  indicatorId: integer("indicator_id").notNull().references(() => indicators.id, { onDelete: "cascade" }),
  departmentId: integer("department_id").references(() => departments.id, { onDelete: "set null" }),
  year: integer("year").notNull(),
  value: doublePrecision("value").notNull(),
  isManual: boolean("is_manual").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("observations_natural_key").on(
    table.indicatorId,
    table.departmentId,
    table.year,
  ).nullsNotDistinct(),
  index("observations_department_year_idx").on(table.departmentId, table.year),
  index("observations_indicator_year_idx").on(table.indicatorId, table.year),
]);

export const dataSources = pgTable("data_sources", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 140 }).notNull().unique(),
  organization: varchar("organization", { length: 140 }).notNull(),
  url: text("url").notNull(),
  format: varchar("format", { length: 40 }).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  reliability: integer("reliability").notNull(),
  frequency: varchar("frequency", { length: 80 }).notNull(),
  lastCollected: timestamp("last_collected", { withTimezone: true }),
  status: varchar("status", { length: 24 }).notNull(),
  recordsCount: integer("records_count").notNull().default(0),
  description: text("description").notNull(),
});

export const etlRuns = pgTable("etl_runs", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  status: varchar("status", { length: 24 }).notNull(),
  triggerType: varchar("trigger_type", { length: 24 }).notNull(),
  rowsExtracted: integer("rows_extracted").notNull().default(0),
  rowsCleaned: integer("rows_cleaned").notNull().default(0),
  rowsRejected: integer("rows_rejected").notNull().default(0),
  rowsLoaded: integer("rows_loaded").notNull().default(0),
  durationMs: integer("duration_ms").notNull().default(0),
  log: jsonb("log").$type<EtlLogEntry[]>().notNull().default(sql`'[]'::jsonb`),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const databaseSchema = {
  departments,
  indicators,
  observations,
  dataSources,
  etlRuns,
};

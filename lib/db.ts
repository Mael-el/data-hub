import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseSchema } from "@/lib/bi-schema";

const globalForDatabase = globalThis as typeof globalThis & { beninDataHubPool?: Pool };

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  const pool = globalForDatabase.beninDataHubPool ?? new Pool({
    connectionString,
    max: 4,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
    application_name: "benin-data-hub",
  });
  globalForDatabase.beninDataHubPool = pool;

  return { db: drizzle(pool, { schema: databaseSchema }), pool };
}

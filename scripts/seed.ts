import { loadEnvConfig } from "@next/env";
import { getDatabase } from "@/lib/db";
import { seedDatabase } from "@/lib/seed-database";

loadEnvConfig(process.cwd());

async function main() {
  const database = getDatabase();
  if (!database) throw new Error("DATABASE_URL n’est pas configuré. Aucune base n’a été modifiée.");

  const result = await seedDatabase(database);
  console.info(result.seeded ? "Jeu de démonstration initialisé." : "La base contient déjà des départements ; aucune donnée n’a été ajoutée.");
  console.info(JSON.stringify(result.counts));
  await database.pool.end();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "L’initialisation de la base a échoué.");
  process.exitCode = 1;
});

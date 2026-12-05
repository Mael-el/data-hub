import assert from "node:assert/strict";
import test from "node:test";
import { createFallbackDashboardData } from "@/lib/fallback";

const snapshot = createFallbackDashboardData();

test("l'instantané de secours est sourcé et disponible pour les huit indicateurs", () => {
  assert.equal(snapshot.mode, "snapshot");
  assert.equal(snapshot.sourceUpdatedAt, "2026-11-11");
  assert.equal(new Set(snapshot.observations.map((item) => item.code)).size, 8);
  assert.equal(snapshot.recordCount, snapshot.observations.length);
});

test("conserve le dernier millésime disponible et n'invente pas les valeurs manquantes", () => {
  const population2025 = snapshot.observations.find(
    (item) => item.code === "SP.POP.TOTL" && item.year === 2025,
  );
  const lifeExpectancy2025 = snapshot.observations.find(
    (item) => item.code === "SP.DYN.LE00.IN" && item.year === 2025,
  );

  assert.equal(population2025?.value, 14_814_460);
  assert.equal(lifeExpectancy2025, undefined);
});

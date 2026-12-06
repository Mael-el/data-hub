import assert from "node:assert/strict";
import test from "node:test";
import { COMMUNE_TO_DEPARTMENT, resolveDepartmentName } from "@/lib/communes";
import { createDemoDataset } from "@/lib/demo-data";

test("génère le catalogue synthétique attendu et des observations à clé naturelle unique", () => {
  const dataset = createDemoDataset();
  const naturalKeys = new Set(dataset.observations.map((row) => `${row.indicatorId}:${row.departmentId ?? "national"}:${row.year}`));

  assert.equal(dataset.departments.length, 12);
  assert.equal(dataset.indicators.length, 15);
  assert.equal(dataset.observations.length, 1_950);
  assert.equal(naturalKeys.size, dataset.observations.length);
  assert.equal(dataset.sources.length, 8);
  assert.equal(dataset.etlRuns.length, 3);
  assert.ok(dataset.observations.every((row) => row.year >= 2015 && row.year <= 2024 && Number.isFinite(row.value)));
  assert.equal(dataset.isSynthetic, true);
});

test("résout noms de départements et communes malgré les accents ou la ponctuation", () => {
  assert.equal(Object.keys(COMMUNE_TO_DEPARTMENT).length, 77);
  assert.equal(resolveDepartmentName("Abomey-Calavi"), "Atlantique");
  assert.equal(resolveDepartmentName("abomey calavi"), "Atlantique");
  assert.equal(resolveDepartmentName("Oueme"), "Ouémé");
  assert.equal(resolveDepartmentName("Atakora"), "Atacora");
  assert.equal(resolveDepartmentName("Alibori"), "Alibori");
  assert.equal(resolveDepartmentName("Commune inconnue"), null);
});

test("le jeu de démonstration reste déterministe", () => {
  const first = createDemoDataset();
  const second = createDemoDataset();

  assert.deepEqual(first.observations.slice(0, 26), second.observations.slice(0, 26));
  assert.deepEqual(first.departments, second.departments);
});

import assert from "node:assert/strict";
import test from "node:test";
import { buildIndexedComparison, getIndexableIndicatorCodes } from "@/lib/series";
import type { Observation } from "@/lib/types";

const population = "SP.POP.TOTL" as const;
const gdp = "NY.GDP.MKTP.CD" as const;
const inflation = "FP.CPI.TOTL.ZG" as const;

const observations: Observation[] = [
  { code: population, year: 2020, value: 100 },
  { code: population, year: 2021, value: 110 },
  { code: population, year: 2022, value: 121 },
  { code: gdp, year: 2020, value: 200 },
  { code: gdp, year: 2022, value: 180 },
  { code: inflation, year: 2020, value: 1 },
  { code: inflation, year: 2021, value: -0.5 },
];

test("rebase les valeurs à 100 et conserve uniquement les millésimes communs publiés", () => {
  const comparison = buildIndexedComparison(observations, [population, gdp]);

  assert.equal(comparison.baseYear, 2020);
  assert.deepEqual(comparison.years, [2020, 2022]);
  assert.equal(comparison.points[0].series0, 100);
  assert.equal(comparison.points[0].series1, 100);
  assert.equal(comparison.points[1].series0, 121);
  assert.equal(comparison.points[1].series1, 90);
  assert.equal(comparison.points.some((point) => point.year === 2021), false);
});

test("n'indexe pas une série qui contient une valeur nulle ou négative", () => {
  const indexableCodes = getIndexableIndicatorCodes(observations);

  assert.ok(indexableCodes.includes(population));
  assert.ok(indexableCodes.includes(gdp));
  assert.ok(!indexableCodes.includes(inflation));
});

test("renvoie un état vide lorsqu'aucune année n'est commune", () => {
  const comparison = buildIndexedComparison([
    { code: population, year: 2020, value: 10 },
    { code: population, year: 2021, value: 11 },
    { code: gdp, year: 2022, value: 20 },
    { code: gdp, year: 2023, value: 21 },
  ], [population, gdp]);

  assert.equal(comparison.baseYear, null);
  assert.deepEqual(comparison.years, []);
  assert.deepEqual(comparison.points, []);
});

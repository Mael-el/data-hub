import assert from "node:assert/strict";
import test from "node:test";
import { normalizeWorldBankPayload } from "@/lib/world-bank";

const metadata = { lastupdated: "2026-11-11" };

test("normalise les données World Bank, exclut les nulls et les pays inattendus", () => {
  const result = normalizeWorldBankPayload([
    metadata,
    [
      {
        indicator: { id: "SP.POP.TOTL" },
        countryiso3code: "BEN",
        date: "2024",
        value: 14_462_724,
      },
      {
        indicator: { id: "SP.POP.TOTL" },
        countryiso3code: "BEN",
        date: "2025",
        value: null,
      },
      {
        indicator: { id: "SP.POP.TOTL" },
        countryiso3code: "TGO",
        date: "2024",
        value: 9_000_000,
      },
      {
        indicator: { id: "UNKNOWN" },
        countryiso3code: "BEN",
        date: "2024",
        value: 10,
      },
      {
        indicator: { id: "SP.POP.TOTL" },
        countryiso3code: "BEN",
        date: "2009",
        value: 8_000_000,
      },
    ],
  ]);

  assert.deepEqual(result.observations, [
    { code: "SP.POP.TOTL", year: 2024, value: 14_462_724 },
  ]);
  assert.equal(result.sourceUpdatedAt, "2026-11-11");
});

test("déduplique les couples indicateur/année et trie les observations", () => {
  const result = normalizeWorldBankPayload([
    metadata,
    [
      {
        indicator: { id: "NY.GDP.MKTP.KD.ZG" },
        countryiso3code: "BEN",
        date: "2023",
        value: 6.35,
      },
      {
        indicator: { id: "SP.POP.TOTL" },
        countryiso3code: "BEN",
        date: "2022",
        value: 13_759_501,
      },
      {
        indicator: { id: "SP.POP.TOTL" },
        countryiso3code: "BEN",
        date: "2022",
        value: 13_759_501,
      },
    ],
  ]);

  assert.equal(result.observations.length, 2);
  assert.equal(result.observations[0].year, 2022);
  assert.equal(result.observations[1].code, "NY.GDP.MKTP.KD.ZG");
});

test("refuse les réponses qui ne suivent pas le contrat V2", () => {
  assert.throws(() => normalizeWorldBankPayload({ data: [] }), /invalide/);
  assert.throws(() => normalizeWorldBankPayload([metadata, null]), /absent/);
  assert.throws(() => normalizeWorldBankPayload([metadata, []]), /Aucune observation/);
});

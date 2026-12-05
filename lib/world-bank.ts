import { INDICATORS, getIndicator, type IndicatorCode } from "@/lib/indicators";
import type { Observation } from "@/lib/types";

const WORLD_BANK_API = "https://api.worldbank.org/v2/country/BEN/indicator";
const SOURCE_ID = "2";
const FIRST_YEAR = 2010;

interface WorldBankRecord {
  indicator?: { id?: unknown };
  countryiso3code?: unknown;
  date?: unknown;
  value?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeWorldBankPayload(payload: unknown): {
  observations: Observation[];
  sourceUpdatedAt: string | null;
} {
  if (!Array.isArray(payload) || payload.length < 2) {
    throw new Error("Réponse World Bank invalide");
  }

  const [metadata, rawRows] = payload;
  if (!Array.isArray(rawRows)) throw new Error("Jeu de données World Bank absent");

  const knownCodes = new Set<string>(INDICATORS.map((item) => item.code));
  const unique = new Map<string, Observation>();

  for (const candidate of rawRows) {
    if (!isRecord(candidate)) continue;
    const row = candidate as WorldBankRecord;
    const code = isRecord(row.indicator) ? row.indicator.id : undefined;
    if (typeof code !== "string" || !knownCodes.has(code)) continue;
    if (row.countryiso3code !== "BEN") continue;

    const year = Number(row.date);
    const value = row.value;
    if (!Number.isInteger(year) || year < FIRST_YEAR || year > 2100) continue;
    if (typeof value !== "number" || !Number.isFinite(value)) continue;

    const observation: Observation = {
      code: code as IndicatorCode,
      year,
      value,
    };
    unique.set(`${code}:${year}`, observation);
  }

  const observations = [...unique.values()].sort(
    (left, right) => left.year - right.year || left.code.localeCompare(right.code),
  );

  if (!observations.length) throw new Error("Aucune observation exploitable dans la réponse World Bank");

  const sourceUpdatedAt =
    isRecord(metadata) && typeof metadata.lastupdated === "string"
      ? metadata.lastupdated
      : null;

  return { observations, sourceUpdatedAt };
}

export async function fetchWorldBankData(options: { force?: boolean } = {}): Promise<{
  observations: Observation[];
  sourceUpdatedAt: string | null;
}> {
  const currentYear = new Date().getUTCFullYear();
  const codes = INDICATORS.map((indicator) => indicator.code).join(";");
  const url = new URL(`${WORLD_BANK_API}/${codes}`);
  url.searchParams.set("source", SOURCE_ID);
  url.searchParams.set("format", "json");
  url.searchParams.set("per_page", "1000");
  url.searchParams.set("date", `${FIRST_YEAR}:${currentYear}`);

  const init: RequestInit & { next?: { revalidate: number } } = {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
    ...(options.force
      ? { cache: "no-store" as const }
      : { next: { revalidate: 60 * 60 } }),
  };

  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Source World Bank indisponible (${response.status})`);

  const payload: unknown = await response.json();
  const result = normalizeWorldBankPayload(payload);

  // Défense supplémentaire contre une réponse inattendue ou mal formée.
  if (result.observations.some((item) => !getIndicator(item.code))) {
    throw new Error("Indicateur non reconnu après normalisation");
  }

  return result;
}

import { getIndicator, INDICATORS, type IndicatorCode } from "@/lib/indicators";
import type { Observation } from "@/lib/types";

export interface IndexedComparisonSeries {
  code: IndicatorCode;
  key: string;
  label: string;
  color: string;
}

export interface IndexedComparisonPoint {
  year: number;
  [seriesKey: string]: number;
}

export interface IndexedComparison {
  baseYear: number | null;
  years: number[];
  series: IndexedComparisonSeries[];
  points: IndexedComparisonPoint[];
}

/**
 * Base-100 comparisons are only meaningful for strictly positive series.
 * Keep indicators with zero/negative observations out of the picker rather
 * than presenting a misleading ratio.
 */
export function getIndexableIndicatorCodes(observations: Observation[]): IndicatorCode[] {
  return INDICATORS.filter((indicator) => {
    const values = observations
      .filter((observation) => observation.code === indicator.code)
      .map((observation) => observation.value);
    return values.length >= 2 && values.every((value) => Number.isFinite(value) && value > 0);
  }).map((indicator) => indicator.code);
}

/** Build an index using only years actually published for every selected series. */
export function buildIndexedComparison(
  observations: Observation[],
  codes: IndicatorCode[],
  rangeYears = 0,
): IndexedComparison {
  const uniqueCodes = [...new Set(codes)].filter((code) => getIndicator(code));
  const valuesByCode = new Map<IndicatorCode, Map<number, number>>();

  for (const code of uniqueCodes) {
    const values = new Map<number, number>();
    for (const observation of observations) {
      if (observation.code === code && Number.isFinite(observation.value)) {
        values.set(observation.year, observation.value);
      }
    }
    valuesByCode.set(code, values);
  }

  const firstSeries = valuesByCode.get(uniqueCodes[0]);
  const commonYears = firstSeries
    ? [...firstSeries.keys()]
      .filter((year) => uniqueCodes.every((code) => {
        const value = valuesByCode.get(code)?.get(year);
        return value !== undefined && value > 0;
      }))
      .sort((left, right) => left - right)
    : [];

  const latestYear = commonYears.at(-1);
  const firstVisibleYear = rangeYears > 0 && latestYear !== undefined
    ? latestYear - rangeYears + 1
    : Number.NEGATIVE_INFINITY;
  const years = commonYears.filter((year) => year >= firstVisibleYear);
  const baseYear = years[0] ?? null;
  const series = baseYear === null
    ? []
    : uniqueCodes.flatMap((code, index) => {
      const indicator = getIndicator(code);
      const baseValue = valuesByCode.get(code)?.get(baseYear);
      if (!indicator || baseValue === undefined || baseValue <= 0) return [];
      return [{ code, key: `series${index}`, label: indicator.shortLabel, color: indicator.color }];
    });

  const points = baseYear === null
    ? []
    : years.map((year) => {
      const point: IndexedComparisonPoint = { year };
      for (const item of series) {
        const baseline = valuesByCode.get(item.code)?.get(baseYear);
        const value = valuesByCode.get(item.code)?.get(year);
        if (baseline !== undefined && baseline > 0 && value !== undefined && value > 0) {
          point[item.key] = (value / baseline) * 100;
        }
      }
      return point;
    });

  return { baseYear, years, series, points };
}

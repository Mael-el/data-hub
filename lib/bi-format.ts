import type { DepartmentRecord, IndicatorRecord, ObservationRecord } from "@/lib/bi-types";

export function getDepartment(departments: DepartmentRecord[], departmentId: number | null): DepartmentRecord | undefined {
  return departmentId === null ? undefined : departments.find((department) => department.id === departmentId);
}

export function formatValue(value: number, indicator: IndicatorRecord | undefined): string {
  if (!indicator) return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value);
  const maximumFractionDigits = indicator.format === "currency" ? 0 : indicator.format === "percent" ? 1 : 2;
  const numeric = new Intl.NumberFormat("fr-FR", { maximumFractionDigits, minimumFractionDigits: 0 }).format(value);
  if (indicator.format === "percent") return `${numeric} %`;
  if (indicator.format === "currency") return `${numeric} ${indicator.unit}`;
  return indicator.unit === "indice" ? numeric : `${numeric} ${indicator.unit}`;
}

export function formatCompactValue(value: number, indicator: IndicatorRecord | undefined): string {
  if (!indicator) return new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }).format(value);
  if (indicator.format === "percent") return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value)} %`;
  const formatted = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }).format(value);
  return indicator.format === "currency" ? `${formatted} ${indicator.unit}` : formatted;
}

export function getObservation(
  observations: ObservationRecord[],
  indicatorId: number,
  year: number,
  departmentId: number | null,
): ObservationRecord | undefined {
  return observations.find((row) => row.indicatorId === indicatorId && row.year === year && row.departmentId === departmentId);
}

export function getSeries(
  observations: ObservationRecord[],
  indicatorId: number,
  departmentId: number | null,
  years: number[],
): Array<{ year: number; value: number; isManual: boolean }> {
  return years.flatMap((year) => {
    const observation = getObservation(observations, indicatorId, year, departmentId);
    return observation ? [{ year, value: observation.value, isManual: observation.isManual }] : [];
  });
}

export function getStartEndChange(series: Array<{ value: number }>): number | null {
  if (series.length < 2 || series[0].value === 0) return null;
  return ((series.at(-1)!.value - series[0].value) / Math.abs(series[0].value)) * 100;
}

export function getDepartmentIndicatorValue(
  observations: ObservationRecord[],
  indicatorId: number,
  year: number,
  departmentId: number,
): number | null {
  return getObservation(observations, indicatorId, year, departmentId)?.value ?? null;
}

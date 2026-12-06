"use client";

import { useMemo, useState } from "react";
import type { DepartmentRecord, IndicatorRecord, ObservationRecord } from "@/lib/bi-types";
import { formatCompactValue, formatValue, getObservation, getSeries } from "@/lib/bi-format";

interface ChartPoint {
  year: number;
  value: number;
  x: number;
  y: number;
  manual: boolean;
}

interface TrendSeries {
  label: string;
  values: Array<{ year: number; value: number; isManual: boolean }>;
  color: string;
  dashed?: boolean;
}

const CHART = { width: 860, height: 286, left: 62, right: 22, top: 20, bottom: 37 };
const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function chartPath(points: ChartPoint[]): string {
  if (!points.length) return "";
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
}

export function TrendChart({
  observations,
  indicator,
  departmentId,
  year,
  compareNational,
  chartGrid,
  departmentName,
}: {
  observations: ObservationRecord[];
  indicator: IndicatorRecord;
  departmentId: number | null;
  year: number;
  compareNational: boolean;
  chartGrid: boolean;
  departmentName: string;
}) {
  const years = useMemo(() => Array.from({ length: Math.max(1, year - 2014) }, (_, index) => 2015 + index), [year]);
  const series = useMemo<TrendSeries[]>(() => {
    const output: TrendSeries[] = [{
      label: departmentId === null ? "Bénin · national" : departmentName,
      values: getSeries(observations, indicator.id, departmentId, years),
      color: "var(--bi-accent)",
    }];
    if (departmentId !== null && compareNational) {
      output.push({
        label: "Moyenne nationale",
        values: getSeries(observations, indicator.id, null, years),
        color: "#c59a43",
        dashed: true,
      });
    }
    return output;
  }, [compareNational, departmentId, departmentName, indicator.id, observations, years]);

  const [hovered, setHovered] = useState<{ year: number; value: number; x: number; y: number; seriesLabel: string; color: string; manual: boolean } | null>(null);
  const allValues = series.flatMap((item) => item.values.map((point) => point.value));
  const hasValues = allValues.length > 0;
  if (!hasValues) return <div className="bi-chart-empty">Aucune observation disponible pour cette sélection.</div>;

  let minimum = Math.min(...allValues);
  let maximum = Math.max(...allValues);
  if (minimum === maximum) {
    const padding = Math.abs(minimum) * 0.08 || 1;
    minimum -= padding;
    maximum += padding;
  } else {
    const padding = (maximum - minimum) * 0.13;
    minimum -= padding;
    maximum += padding;
  }

  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const xFor = (index: number) => CHART.left + (years.length <= 1 ? plotWidth / 2 : (index / (years.length - 1)) * plotWidth);
  const yFor = (value: number) => CHART.top + ((maximum - value) / (maximum - minimum)) * plotHeight;
  const plotted = series.map((item) => {
    const points = item.values.map((value) => {
      const yearIndex = years.indexOf(value.year);
      return { year: value.year, value: value.value, x: xFor(yearIndex), y: yFor(value.value), manual: value.isManual };
    });
    return { ...item, points };
  });
  const tickYears = [...new Set([years[0] ?? 2015, ...years.filter((_, index) => index % 2 === 0), years.at(-1) ?? 2015])];
  const ticks = Array.from({ length: 5 }, (_, index) => maximum - ((maximum - minimum) * index) / 4);
  const latest = plotted[0].points.at(-1);

  return (
    <div className="bi-trend-chart-wrap">
      <div className="bi-chart-legend" aria-label="Séries affichées">
        {plotted.map((item) => <span key={item.label}><i className={item.dashed ? "dashed" : ""} style={{ backgroundColor: item.dashed ? "transparent" : item.color, borderColor: item.color }} />{item.label}</span>)}
        {latest && <strong className="bi-chart-latest">{formatValue(latest.value, indicator)} · {latest.year}</strong>}
      </div>
      <div className="bi-chart-svg-frame">
        <svg className="bi-trend-svg" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-label={`${indicator.name} de 2015 à ${year}`}>
          <title>{indicator.name} · évolution annuelle</title>
          {ticks.map((tick, index) => {
            const y = CHART.top + (plotHeight * index) / 4;
            return (
              <g key={index}>
                {chartGrid && <line x1={CHART.left} x2={CHART.width - CHART.right} y1={y} y2={y} className="bi-chart-gridline" />}
                <text x={CHART.left - 11} y={y + 3} textAnchor="end" className="bi-chart-axis-label">{formatCompactValue(tick, indicator)}</text>
              </g>
            );
          })}
          {tickYears.map((tickYear) => {
            const index = years.indexOf(tickYear);
            return <text key={tickYear} x={xFor(index)} y={CHART.height - 9} textAnchor="middle" className="bi-chart-axis-label">{tickYear}</text>;
          })}
          {plotted.map((item) => {
            const d = chartPath(item.points);
            const first = item.points[0];
            const last = item.points.at(-1);
            if (!first || !last) return null;
            const areaPath = `${d} L${last.x.toFixed(1)},${(CHART.height - CHART.bottom).toFixed(1)} L${first.x.toFixed(1)},${(CHART.height - CHART.bottom).toFixed(1)} Z`;
            return (
              <g key={item.label}>
                {!item.dashed && <path d={areaPath} fill="var(--bi-accent-soft)" opacity="0.64" />}
                <path d={d} fill="none" stroke={item.color} strokeWidth={item.dashed ? 2 : 2.8} strokeDasharray={item.dashed ? "6 6" : undefined} strokeLinecap="round" strokeLinejoin="round" />
                {item.points.map((point) => (
                  <circle
                    key={`${item.label}-${point.year}`}
                    cx={point.x}
                    cy={point.y}
                    r={hovered?.year === point.year && hovered.seriesLabel === item.label ? 5.5 : 3.2}
                    fill="var(--bi-paper)"
                    stroke={item.color}
                    strokeWidth="2"
                    tabIndex={0}
                    aria-label={`${item.label}, ${point.year} : ${formatValue(point.value, indicator)}${point.manual ? ", saisie manuelle" : ""}`}
                    onMouseEnter={() => setHovered({ ...point, seriesLabel: item.label, color: item.color })}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered({ ...point, seriesLabel: item.label, color: item.color })}
                    onBlur={() => setHovered(null)}
                  />
                ))}
              </g>
            );
          })}
          {hovered && (
            <g className="bi-chart-tooltip" pointerEvents="none" transform={`translate(${Math.min(CHART.width - 188, Math.max(7, hovered.x - 82))},${Math.max(4, hovered.y - 67)})`}>
              <rect width="180" height="49" rx="9" />
              <text x="11" y="17" className="bi-tooltip-label">{hovered.seriesLabel} · {hovered.year}</text>
              <text x="11" y="37" className="bi-tooltip-value">{formatValue(hovered.value, indicator)}{hovered.manual ? " · Manuel" : ""}</text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

function polarToCartesian(cx: number, cy: number, radius: number, angle: number) {
  const adjusted = ((angle - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(adjusted), y: cy + radius * Math.sin(adjusted) };
}

function donutSegment(cx: number, cy: number, radius: number, innerRadius: number, start: number, end: number) {
  const startOuter = polarToCartesian(cx, cy, radius, end);
  const endOuter = polarToCartesian(cx, cy, radius, start);
  const startInner = polarToCartesian(cx, cy, innerRadius, end);
  const endInner = polarToCartesian(cx, cy, innerRadius, start);
  const largeArc = end - start > 180 ? 1 : 0;
  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${radius} ${radius} 0 ${largeArc} 0 ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 1 ${startInner.x} ${startInner.y}`,
    "Z",
  ].join(" ");
}

const REGION_COLORS: Record<string, string> = {
  Nord: "#17794f",
  Centre: "#d1a247",
  Sud: "#6e9ca0",
};

export function RegionDonut({ departments, observations, populationIndicator, year, selectedDepartmentId }: {
  departments: DepartmentRecord[];
  observations: ObservationRecord[];
  populationIndicator: IndicatorRecord | undefined;
  year: number;
  selectedDepartmentId: number | null;
}) {
  const regions = useMemo(() => {
    const populationFor = (department: DepartmentRecord) => populationIndicator
      ? getObservation(observations, populationIndicator.id, year, department.id)?.value ?? department.population
      : department.population;
    const selected = departments.find((department) => department.id === selectedDepartmentId);
    const values = new Map<string, number>();
    if (selected) {
      const inRegion = departments.filter((department) => department.region === selected.region && department.id !== selected.id);
      const elsewhere = departments.filter((department) => department.region !== selected.region);
      values.set(selected.name, populationFor(selected));
      if (inRegion.length) values.set(`Autres · ${selected.region}`, inRegion.reduce((sum, department) => sum + populationFor(department), 0));
      if (elsewhere.length) values.set("Autres régions", elsewhere.reduce((sum, department) => sum + populationFor(department), 0));
    } else {
      for (const department of departments) values.set(department.region, (values.get(department.region) ?? 0) + populationFor(department));
    }
    const total = [...values.values()].reduce((sum, value) => sum + value, 0);
    return [...values.entries()].map(([name, value], index) => ({
      name,
      value,
      percent: total ? value / total : 0,
      color: selected ? index === 0 ? "#c69536" : index === 1 ? REGION_COLORS[selected.region] ?? "#6e9ca0" : "#6e9ca0" : REGION_COLORS[name] ?? "#78918a",
    }));
  }, [departments, observations, populationIndicator, selectedDepartmentId, year]);
  let angle = 0;
  const segments = regions.map((region) => {
    const start = angle;
    angle += region.percent * 360;
    return { ...region, start, end: angle };
  });
  const totalPopulation = regions.reduce((sum, region) => sum + region.value, 0);

  return (
    <div className="bi-donut-layout">
      <svg className="bi-donut-svg" viewBox="0 0 170 170" role="img" aria-label="Répartition synthétique de la population par grande zone">
        {segments.map((segment) => <path key={segment.name} d={donutSegment(85, 85, 70, 50, segment.start, segment.end)} fill={segment.color} stroke="var(--bi-paper)" strokeWidth="3"><title>{segment.name} · {numberFormat.format(segment.percent * 100)} %</title></path>)}
        <text x="85" y="81" textAnchor="middle" className="bi-donut-center-value">{new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }).format(totalPopulation)}</text>
        <text x="85" y="99" textAnchor="middle" className="bi-donut-center-label">habitants</text>
      </svg>
      <div className="bi-donut-legend">
        {regions.map((region) => <div key={region.name}><span><i style={{ background: region.color }} />{region.name}</span><strong>{numberFormat.format(region.percent * 100)} %</strong></div>)}
        <p>Répartition synthétique basée sur les ordres de grandeur du jeu de démonstration.</p>
      </div>
    </div>
  );
}

export function Sparkline({ values, color = "var(--bi-accent)" }: { values: number[]; color?: string }) {
  if (!values.length) return <svg className="bi-sparkline" viewBox="0 0 90 28" aria-hidden="true" />;
  const width = 90;
  const height = 28;
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const spread = maximum - minimum || 1;
  const points = values.map((value, index) => ({
    x: values.length === 1 ? width / 2 : (index / (values.length - 1)) * width,
    y: height - 3 - ((value - minimum) / spread) * (height - 7),
  }));
  return <svg className="bi-sparkline" viewBox={`0 0 ${width} ${height}`} aria-hidden="true"><path d={chartPath(points.map((point, index) => ({ ...point, year: index, value: values[index], manual: false })))} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function RankingBars({
  rows,
  indicator,
  maxRows = 8,
  onSelect,
}: {
  rows: Array<{ department: DepartmentRecord; value: number }>;
  indicator: IndicatorRecord;
  maxRows?: number;
  onSelect?: (department: DepartmentRecord) => void;
}) {
  const ranked = [...rows].sort((left, right) => right.value - left.value).slice(0, maxRows);
  const maximum = Math.max(1, ...ranked.map((row) => row.value));
  return (
    <div className="bi-ranking-list">
      {ranked.map(({ department, value }, index) => (
        <button key={department.id} className="bi-ranking-row" type="button" onClick={() => onSelect?.(department)} disabled={!onSelect}>
          <span className="bi-ranking-position">{String(index + 1).padStart(2, "0")}</span>
          <span className="bi-ranking-copy"><span><strong>{department.name}</strong><small>{department.capital}</small></span><b>{formatCompactValue(value, indicator)}</b></span>
          <span className="bi-ranking-track"><i style={{ width: `${Math.max(4, (value / maximum) * 100)}%` }} /></span>
        </button>
      ))}
      {!ranked.length && <p className="bi-empty-note">Aucune valeur disponible pour cette année.</p>}
    </div>
  );
}

export function MiniLegend({ label, color }: { label: string; color: string }) {
  return <span className="bi-mini-legend"><i style={{ background: color }} />{label}</span>;
}

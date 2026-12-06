"use client";

import { useState } from "react";
import { Activity, ArrowRightLeft, Info, Sigma } from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import { formatCompactValue, formatValue, getObservation, getSeries } from "@/lib/bi-format";
import type { IndicatorRecord, ObservationRecord } from "@/lib/bi-types";

const MATRIX_CODES = ["GDP_PC", "GDP_GROWTH", "POVERTY", "SCHOOL_PRIMARY_NET", "LIFE_EXPECTANCY", "ELECTRICITY_ACCESS", "DRINKING_WATER", "INTERNET_ACCESS"];
const NATIONAL_TRENDS = [
  { code: "GDP_PC", label: "PIB par habitant", color: "#13784c" },
  { code: "POVERTY", label: "Pauvreté", color: "#d19d35" },
  { code: "ELECTRICITY_ACCESS", label: "Accès à l’électricité", color: "#5c91a4" },
];

function summarize(values: number[]) {
  if (!values.length) return { count: 0, mean: null, median: null, deviation: null, min: null, max: null };
  const sorted = [...values].sort((left, right) => left - right);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const middle = Math.floor(values.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  const deviation = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
  return { count: values.length, mean, median, deviation, min: sorted[0], max: sorted.at(-1)! };
}

function pearson(points: Array<{ x: number; y: number }>): number | null {
  if (points.length < 2) return null;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const covariance = points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0);
  const denominatorX = Math.sqrt(points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0));
  const denominatorY = Math.sqrt(points.reduce((sum, point) => sum + (point.y - meanY) ** 2, 0));
  if (!denominatorX || !denominatorY) return null;
  return covariance / (denominatorX * denominatorY);
}

function correlationDescription(value: number | null): string {
  if (value === null) return "Corrélation non calculable avec ces séries.";
  const strength = Math.abs(value) < 0.2 ? "très faible" : Math.abs(value) < 0.4 ? "faible" : Math.abs(value) < 0.7 ? "modérée" : "forte";
  return `Corrélation ${strength} ${value >= 0 ? "positive" : "négative"} dans le jeu synthétique.`;
}

function RegressionScatter({ points, xIndicator, yIndicator, selectedDepartmentId }: {
  points: Array<{ x: number; y: number; name: string; id: number }>;
  xIndicator: IndicatorRecord;
  yIndicator: IndicatorRecord;
  selectedDepartmentId: number | null;
}) {
  const width = 780;
  const height = 294;
  const left = 70;
  const right = 28;
  const top = 20;
  const bottom = 47;
  const xValues = points.map((point) => point.x);
  const yValues = points.map((point) => point.y);
  if (!points.length) return <div className="bi-chart-empty">Pas assez d’observations pour ce nuage de points.</div>;
  const xMin = Math.min(...xValues);
  const xMax = Math.max(...xValues);
  const yMin = Math.min(...yValues);
  const yMax = Math.max(...yValues);
  const xSpread = xMax - xMin || 1;
  const ySpread = yMax - yMin || 1;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const position = (x: number, y: number) => ({ x: left + ((x - xMin) / xSpread) * plotWidth, y: top + ((yMax - y) / ySpread) * plotHeight });
  const meanX = xValues.reduce((sum, value) => sum + value, 0) / xValues.length;
  const meanY = yValues.reduce((sum, value) => sum + value, 0) / yValues.length;
  const slopeDenominator = xValues.reduce((sum, value) => sum + (value - meanX) ** 2, 0);
  const slope = slopeDenominator ? points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0) / slopeDenominator : 0;
  const intercept = meanY - slope * meanX;
  const lineStart = position(xMin, slope * xMin + intercept);
  const lineEnd = position(xMax, slope * xMax + intercept);
  const corr = pearson(points);

  return (
    <div className="bi-scatter-wrap">
      <div className="bi-correlation-pill"><span>r</span><strong>{corr === null ? "—" : corr.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}</strong><small>Pearson</small></div>
      <svg className="bi-scatter-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Nuage de points de ${xIndicator.name} et ${yIndicator.name}`}>
        {[0, 1, 2, 3].map((index) => {
          const y = top + (plotHeight * index) / 3;
          const labelValue = yMax - ((yMax - yMin) * index) / 3;
          return <g key={index}><line x1={left} x2={width - right} y1={y} y2={y} className="bi-chart-gridline" /><text x={left - 9} y={y + 3} textAnchor="end" className="bi-chart-axis-label">{formatCompactValue(labelValue, yIndicator)}</text></g>;
        })}
        <line x1={lineStart.x} y1={lineStart.y} x2={lineEnd.x} y2={lineEnd.y} stroke="var(--bi-accent)" strokeDasharray="6 5" strokeWidth="2" opacity="0.78" />
        {points.map((point) => {
          const plotted = position(point.x, point.y);
          const selected = point.id === selectedDepartmentId;
          return <circle key={point.id} cx={plotted.x} cy={plotted.y} r={selected ? 6.4 : 4.5} fill={selected ? "#d5a53b" : "var(--bi-accent)"} stroke="var(--bi-paper)" strokeWidth="2"><title>{point.name} · {formatValue(point.x, xIndicator)} / {formatValue(point.y, yIndicator)}</title></circle>;
        })}
        <text x={width / 2} y={height - 10} textAnchor="middle" className="bi-chart-axis-label">{xIndicator.name} · {xIndicator.unit}</text>
      </svg>
      <div className="bi-scatter-note"><span><i /> Département</span><span><i className="regression" /> Régression linéaire · OLS</span><p>{correlationDescription(corr)}</p></div>
    </div>
  );
}

function IndexTrends({ data, year, observations }: { data: ReturnType<typeof useBIData>["data"]; year: number; observations: ObservationRecord[] }) {
  const years = Array.from({ length: Math.max(1, year - 2014) }, (_, index) => 2015 + index);
  const width = 850;
  const height = 254;
  const left = 48;
  const right = 18;
  const top = 17;
  const bottom = 35;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const series = NATIONAL_TRENDS.flatMap((item) => {
    const indicator = data.indicators.find((entry) => entry.code === item.code);
    if (!indicator) return [];
    const seriesObservations = years.flatMap((year) => {
      const row = getObservation(observations, indicator.id, year, null);
      return row ? [{ year, value: row.value }] : [];
    });
    const base = seriesObservations[0]?.value;
    if (!base) return [];
    return [{ ...item, indicator, values: seriesObservations.map((observation) => ({ ...observation, value: (observation.value / base) * 100 })) }];
  });
  const allValues = series.flatMap((item) => item.values.map((point) => point.value));
  if (!allValues.length) return <div className="bi-chart-empty">Aucune série nationale disponible.</div>;
  const minimum = Math.min(0, Math.floor(Math.min(...allValues) / 10) * 10 - 5);
  const maximum = Math.ceil(Math.max(...allValues) / 10) * 10 + 5;
  const y = (value: number) => top + ((maximum - value) / (maximum - minimum)) * plotHeight;
  const x = (index: number) => left + (years.length <= 1 ? plotWidth / 2 : (index / (years.length - 1)) * plotWidth);

  return <div className="bi-index-trend-chart"><div className="bi-chart-legend">{series.map((item) => <span key={item.code}><i style={{ background: item.color }} />{item.label} · base 2015 = 100</span>)}</div><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Indices nationaux comparés de 2015 à ${year}`}>
    {[0, 1, 2, 3, 4].map((tick) => { const value = maximum - ((maximum - minimum) * tick) / 4; return <g key={tick}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="bi-chart-gridline" /><text x={left - 8} y={y(value) + 3} textAnchor="end" className="bi-chart-axis-label">{Math.round(value)}</text></g>; })}
    {series.map((item) => { const path = item.values.map((point, index) => `${index === 0 ? "M" : "L"}${x(years.indexOf(point.year)).toFixed(1)},${y(point.value).toFixed(1)}`).join(" "); return <g key={item.code}><path d={path} fill="none" stroke={item.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />{item.values.map((point) => <circle key={point.year} cx={x(years.indexOf(point.year))} cy={y(point.value)} r="3.2" fill={item.color}><title>{item.label} · {point.year} : {point.value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</title></circle>)}</g>; })}
    {[...new Set([years[0] ?? 2015, ...years.filter((_, index) => index % 2 === 0), years.at(-1) ?? 2015])].map((label) => <text key={label} x={x(years.indexOf(label))} y={height - 10} textAnchor="middle" className="bi-chart-axis-label">{label}</text>)}
  </svg></div>;
}

function MatrixTable({ data, year, selectedDepartmentId, observations }: { data: ReturnType<typeof useBIData>["data"]; year: number; selectedDepartmentId: number | null; observations: ObservationRecord[] }) {
  const indicators = MATRIX_CODES.flatMap((code) => data.indicators.find((indicator) => indicator.code === code) ?? []);
  const valuesByIndicator = indicators.map((indicator) => data.departments.flatMap((department) => {
    const value = getObservation(observations, indicator.id, year, department.id)?.value;
    return value === undefined ? [] : [value];
  }));
  return <div className="bi-matrix-scroll"><table className="bi-heatmap-table"><thead><tr><th>DÉPARTEMENT</th>{indicators.map((indicator) => <th key={indicator.code} title={`${indicator.name} · ${indicator.unit}`}><span>{indicator.code.replaceAll("_", " ")}</span></th>)}</tr></thead><tbody>
    {data.departments.map((department) => <tr key={department.id} className={selectedDepartmentId === department.id ? "selected" : ""}><th>{department.name}</th>{indicators.map((indicator, index) => {
      const value = getObservation(observations, indicator.id, year, department.id)?.value;
      const columnValues = valuesByIndicator[index];
      const min = Math.min(...columnValues);
      const max = Math.max(...columnValues);
      const ratio = value === undefined || max === min ? 0.5 : (value - min) / (max - min);
      const alpha = 0.13 + ratio * 0.75;
      return <td key={indicator.code} title={`${department.name} · ${indicator.name}: ${value === undefined ? "—" : formatValue(value, indicator)}`}><span style={{ backgroundColor: `rgba(24, 125, 78, ${alpha})` }}>{value === undefined ? "—" : formatCompactValue(value, indicator)}</span></td>;
    })}</tr>)}
  </tbody></table></div>;
}

export function StatisticalAnalysis() {
  const { data, settings } = useBIData();
  const observations = settings.showManual ? data.observations : data.observations.filter((row) => !row.isManual);
  const xOptions = data.indicators.filter((indicator) => indicator.code !== settings.indicatorCode);
  const [xCode, setXCode] = useState("ELECTRICITY_ACCESS");
  const xIndicator = xOptions.find((indicator) => indicator.code === xCode) ?? xOptions[0] ?? data.indicators[0];
  const yIndicator = data.indicators.find((indicator) => indicator.code === settings.indicatorCode) ?? data.indicators[1];

  const scatterPoints = !xIndicator || !yIndicator ? [] : data.departments.flatMap((department) => {
    const x = getObservation(observations, xIndicator.id, settings.year, department.id)?.value;
    const y = getObservation(observations, yIndicator.id, settings.year, department.id)?.value;
    return x === undefined || y === undefined ? [] : [{ id: department.id, name: department.name, x, y }];
  });

  const activeDepartment = data.departments.find((department) => department.id === settings.departmentId);
  const activeSeriesValues = yIndicator
    ? settings.departmentId !== null
      ? getSeries(observations, yIndicator.id, settings.departmentId, Array.from({ length: Math.max(1, settings.year - 2014) }, (_, index) => 2015 + index)).map((point) => point.value)
      : data.departments.flatMap((department) => { const value = getObservation(observations, yIndicator.id, settings.year, department.id)?.value; return value === undefined ? [] : [value]; })
    : [];
  const descriptive = summarize(activeSeriesValues);
  const scopeLabel = activeDepartment ? `${activeDepartment.name} · série annuelle jusqu’à ${settings.year}` : `12 départements · année ${settings.year}`;

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro"><div><div className="bi-eyebrow"><i /> OUTILS D’ANALYSE <span className="bi-demo-chip">MODE EXPLORATOIRE</span></div><h1>Comprendre les <em>relations.</em></h1><p>Statistiques descriptives, corrélations, matrice territoriale et tendances nationales calculées dans le navigateur à partir du jeu de démonstration.</p></div><span className="bi-analysis-scope"><Activity size={14} /> {scopeLabel}</span></section>

      <div className="bi-synthetic-notice compact" role="note"><span className="bi-notice-mark">i</span><span>Les résultats statistiques décrivent uniquement des données synthétiques et ne doivent pas être interprétés comme une analyse officielle.</span></div>

      <section className="bi-descriptive-section">
        <div className="bi-panel bi-descriptive-intro"><span className="bi-descriptive-icon"><Sigma size={19} /></span><div className="bi-eyebrow"><i /> STATISTIQUES DESCRIPTIVES</div><h2>{yIndicator?.name}</h2><p>{activeDepartment ? "Distribution des millésimes disponibles pour le département actif." : "Distribution interdépartementale pour l’année globale active."}</p><span className="bi-stat-sample">n = {descriptive.count} observations</span></div>
        <div className="bi-descriptive-grid">
          {[{ label: "Moyenne", value: descriptive.mean }, { label: "Médiane", value: descriptive.median }, { label: "Écart-type", value: descriptive.deviation }, { label: "Minimum", value: descriptive.min }, { label: "Maximum", value: descriptive.max }].map((statistic) => <div className="bi-panel bi-descriptive-stat" key={statistic.label}><span>{statistic.label}</span><strong>{statistic.value === null || !yIndicator ? "—" : formatValue(statistic.value, yIndicator)}</strong><small>{yIndicator?.unit}</small></div>)}
        </div>
      </section>

      <section className="bi-content-grid bi-analysis-grid">
        <article className="bi-panel bi-scatter-panel">
          <header className="bi-panel-heading"><div><div className="bi-eyebrow"><i /> RELATIONS ENTRE INDICATEURS</div><h2>Nuage de points & régression</h2><p>Un point représente un département pour l’année sélectionnée.</p></div><div className="bi-scatter-controls"><label><span>Facteur x</span><select value={xIndicator?.code} onChange={(event) => setXCode(event.target.value)}>{xOptions.map((indicator) => <option key={indicator.code} value={indicator.code}>{indicator.name}</option>)}</select></label><label><span>Facteur y</span><select value={settings.indicatorCode} disabled aria-label="Facteur y, défini par le filtre global"><option>{yIndicator?.name}</option></select></label></div></header>
          {xIndicator && yIndicator && <RegressionScatter points={scatterPoints} xIndicator={xIndicator} yIndicator={yIndicator} selectedDepartmentId={settings.departmentId} />}
          <div className="bi-chart-explainer"><Info size={13} /> La droite des moindres carrés et le coefficient de Pearson sont calculés côté client. Le département actif est marqué en or.</div>
        </article>
        <article className="bi-panel bi-index-panel"><header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="gold" /> TENDANCES NATIONALES</div><h2>Indices base 100</h2><p>2015 = 100 · séries normalisées.</p></div><span className="bi-heading-icon"><ArrowRightLeft size={16} /></span></header><IndexTrends data={data} year={settings.year} observations={observations} /><div className="bi-chart-explainer"><Info size={13} /> Chaque courbe suit son évolution relative, sans comparer les unités entre elles.</div></article>
      </section>

      <section className="bi-panel bi-matrix-panel"><header className="bi-panel-heading"><div><div className="bi-eyebrow"><i /> MATRICE TERRITORIALE</div><h2>Écarts relatifs par département</h2><p>Intensité colorée calculée au sein de chaque colonne · {settings.year}.</p></div><div className="bi-matrix-legend"><i /> Valeur faible <i className="high" /> Valeur élevée</div></header><MatrixTable data={data} year={settings.year} selectedDepartmentId={settings.departmentId} observations={observations} /><footer className="bi-matrix-footer"><span><i className="selected-key" /> Département actif mis en évidence · une cellule reflète une observation disponible.</span><a href="/territories">Ouvrir la carte <span>→</span></a></footer></section>
    </div>
  );
}

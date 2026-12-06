"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, Info, SlidersHorizontal } from "lucide-react";
import { INDICATORS, formatAxisValue, formatIndicatorValue, type IndicatorCode } from "@/lib/indicators";
import { buildIndexedComparison, getIndexableIndicatorCodes } from "@/lib/series";
import { useDashboardData } from "@/components/data-provider";

const RANGE_OPTIONS = [
  { label: "5 ans", value: 5 },
  { label: "10 ans", value: 10 },
  { label: "Tout", value: 0 },
] as const;

const DEFAULT_COMPARE_CODES: IndicatorCode[] = [
  "SP.POP.TOTL",
  "NY.GDP.MKTP.CD",
  "EG.ELC.ACCS.ZS",
];

function formatIndexValue(value: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value);
}

export function IndicatorChart() {
  const { data } = useDashboardData();
  const [selectedCode, setSelectedCode] = useState<IndicatorCode>("NY.GDP.MKTP.KD.ZG");
  const [range, setRange] = useState<number>(10);
  const [mode, setMode] = useState<"trend" | "compare">("trend");
  const [compareCodes, setCompareCodes] = useState<IndicatorCode[]>(DEFAULT_COMPARE_CODES);

  const indicator = INDICATORS.find((item) => item.code === selectedCode) ?? INDICATORS[2];
  const points = useMemo(() => {
    const allPoints = data.observations
      .filter((item) => item.code === selectedCode)
      .sort((left, right) => left.year - right.year);
    if (!allPoints.length || range === 0) return allPoints;
    const latestYear = allPoints[allPoints.length - 1].year;
    return allPoints.filter((item) => item.year >= latestYear - range + 1);
  }, [data.observations, range, selectedCode]);

  const indexableCodes = useMemo(
    () => getIndexableIndicatorCodes(data.observations),
    [data.observations],
  );
  const indexableIndicators = useMemo(
    () => INDICATORS.filter((item) => indexableCodes.includes(item.code)),
    [indexableCodes],
  );
  const activeCompareCodes = useMemo(
    () => compareCodes.filter((code) => indexableCodes.includes(code)),
    [compareCodes, indexableCodes],
  );
  const comparison = useMemo(
    () => activeCompareCodes.length >= 2
      ? buildIndexedComparison(data.observations, activeCompareCodes, range)
      : { baseYear: null, years: [], series: [], points: [] },
    [activeCompareCodes, data.observations, range],
  );

  const latestPoint = points[points.length - 1];
  const previousPoint = points[points.length - 2];
  const change = latestPoint && previousPoint ? latestPoint.value - previousPoint.value : null;
  const changeLabel = change === null
    ? ""
    : `${change > 0 ? "+" : ""}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(change)} ${indicator.format === "percent" ? "pt" : indicator.unit}`;

  const toggleCompareCode = (code: IndicatorCode) => {
    setCompareCodes((current) => {
      const available = current.filter((item) => indexableCodes.includes(item));
      if (available.includes(code)) return available.filter((item) => item !== code);
      return available.length < 3 ? [...available, code] : available;
    });
  };

  const hasComparison = activeCompareCodes.length >= 2
    && comparison.baseYear !== null
    && comparison.points.length > 1;

  return (
    <section className="panel chart-panel" aria-labelledby="trend-title">
      <div className="panel-heading chart-heading">
        <div>
          <div className="eyebrow-row"><span className="eyebrow-dot" /> SÉRIES TEMPORELLES</div>
          <h2 id="trend-title">Évolution annuelle</h2>
          <p className="panel-subtitle">Une lecture dans le temps, sourcée et comparable.</p>
        </div>
        <div className="chart-controls">
          <div className="chart-mode-control" role="group" aria-label="Mode du graphique">
            <button
              type="button"
              className={mode === "trend" ? "chart-mode-button selected" : "chart-mode-button"}
              onClick={() => setMode("trend")}
              aria-pressed={mode === "trend"}
            >
              Tendance
            </button>
            <button
              type="button"
              className={mode === "compare" ? "chart-mode-button selected" : "chart-mode-button"}
              onClick={() => setMode("compare")}
              aria-pressed={mode === "compare"}
            >
              Comparer
            </button>
          </div>

          {mode === "trend" ? (
            <label className="select-wrap" aria-label="Choisir un indicateur à afficher">
              <select
                value={selectedCode}
                onChange={(event) => setSelectedCode(event.target.value as IndicatorCode)}
              >
                {INDICATORS.map((item) => (
                  <option key={item.code} value={item.code}>{item.shortLabel}</option>
                ))}
              </select>
            </label>
          ) : (
            <details className="compare-picker">
              <summary className="compare-picker-button">
                <SlidersHorizontal size={13} />
                <span>Séries <strong>{activeCompareCodes.length}/3</strong></span>
                <ChevronDown className="compare-picker-chevron" size={13} />
              </summary>
              <div className="compare-picker-menu">
                <strong>Choisissez jusqu’à 3 séries</strong>
                <p>Un indice 120 signifie +20 % par rapport à la valeur de base, pas +20 points. Les séries nulles ou négatives sont exclues.</p>
                <div className="compare-options">
                  {indexableIndicators.map((item) => {
                    const checked = activeCompareCodes.includes(item.code);
                    const disabled = !checked && activeCompareCodes.length >= 3;
                    return (
                      <label className={`compare-option${checked ? " selected" : ""}`} key={item.code}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleCompareCode(item.code)}
                        />
                        <span className="compare-option-dot" style={{ backgroundColor: item.color }} />
                        <span>{item.shortLabel}</span>
                      </label>
                    );
                  })}
                  {!indexableIndicators.length && (
                    <span className="compare-options-empty">Pas de série positive disponible à comparer.</span>
                  )}
                </div>
              </div>
            </details>
          )}

          <div className="range-control" role="group" aria-label="Période du graphique">
            {RANGE_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.label}
                className={range === option.value ? "range-option selected" : "range-option"}
                onClick={() => setRange(option.value)}
                aria-pressed={range === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === "trend" ? (
        <div className="chart-summary-row">
          <div className="chart-current">
            <strong>{formatIndicatorValue(latestPoint?.value, indicator)}</strong>
            <span>en {latestPoint?.year ?? "—"}</span>
          </div>
          {change !== null && (
            <div className={`chart-change ${change >= 0 ? "positive" : "negative"}`}>
              <span className="chart-change-mark" aria-hidden="true">{change >= 0 ? "↗" : "↘"}</span>
              {changeLabel} <span>vs {previousPoint?.year}</span>
            </div>
          )}
          <div className="chart-unit-note">Unité : {indicator.unit}</div>
        </div>
      ) : (
        <div className="chart-summary-row">
          <div className="chart-current">
            <strong>{comparison.baseYear === null ? "—" : "100"}</strong>
            <span>{comparison.baseYear === null ? "base indisponible" : `base ${comparison.baseYear}`}</span>
          </div>
          <div className="chart-change compare-range">
            {comparison.years.length > 1
              ? `${comparison.years[0]}–${comparison.years[comparison.years.length - 1]} · ${comparison.years.length} millésimes communs`
              : "Millésimes communs insuffisants"}
          </div>
          <div className="chart-unit-note">Indice relatif · base 100</div>
        </div>
      )}

      <div className="chart-plot">
        {mode === "trend" ? (
          points.length > 1 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="dataHubArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={indicator.color} stopOpacity={0.18} />
                    <stop offset="92%" stopColor={indicator.color} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#e9efed" strokeDasharray="3 5" />
                <XAxis
                  dataKey="year"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#81918f", fontSize: 11 }}
                  tickMargin={12}
                  minTickGap={24}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#81918f", fontSize: 11 }}
                  tickMargin={8}
                  width={58}
                  tickFormatter={(value: number) => formatAxisValue(value, indicator)}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  cursor={{ stroke: "#aabbb6", strokeDasharray: "4 4" }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e7eeeb",
                    boxShadow: "0 12px 28px rgba(17, 48, 54, .11)",
                    padding: "10px 13px",
                    fontSize: 12,
                  }}
                  labelFormatter={(label) => `Année ${label}`}
                  formatter={(value) => [formatIndicatorValue(Number(value), indicator), indicator.shortLabel]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={indicator.color}
                  strokeWidth={2.5}
                  fill="url(#dataHubArea)"
                  activeDot={{ r: 5, strokeWidth: 3, stroke: "#ffffff" }}
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty">
              <span className="chart-empty-icon">↗</span>
              <strong>Pas encore de série historique</strong>
              <span>La source ne publie qu’un point exploitable pour cet indicateur.</span>
            </div>
          )
        ) : hasComparison ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={comparison.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e9efed" strokeDasharray="3 5" />
              <XAxis
                dataKey="year"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#81918f", fontSize: 11 }}
                tickMargin={12}
                minTickGap={24}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#81918f", fontSize: 11 }}
                tickMargin={8}
                width={48}
                tickFormatter={(value: number) => formatIndexValue(value)}
                domain={["auto", "auto"]}
              />
              <Tooltip
                cursor={{ stroke: "#aabbb6", strokeDasharray: "4 4" }}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e7eeeb",
                  boxShadow: "0 12px 28px rgba(17, 48, 54, .11)",
                  padding: "10px 13px",
                  fontSize: 12,
                }}
                labelFormatter={(label) => `Année ${label}`}
                formatter={(value, name) => [`${formatIndexValue(Number(value))} · indice`, String(name)]}
              />
              {comparison.series.map((series) => (
                <Line
                  key={series.code}
                  type="monotone"
                  dataKey={series.key}
                  name={series.label}
                  stroke={series.color}
                  strokeWidth={2.4}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 3, stroke: "#ffffff" }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-empty compare-empty">
            <span className="chart-empty-icon">↗</span>
            <strong>{activeCompareCodes.length < 2 ? "Ajoutez au moins deux séries" : "Pas assez de millésimes communs"}</strong>
            <span>
              {activeCompareCodes.length < 2
                ? "Choisissez deux indicateurs ou plus pour comparer leur évolution."
                : "Aucune valeur n’est créée : il faut au moins deux années publiées pour toutes les séries."}
            </span>
          </div>
        )}
      </div>

      {mode === "trend" ? (
        <div className="chart-footer">
          <span><span className="legend-line" style={{ backgroundColor: indicator.color }} /> {indicator.label}</span>
          <span>Source : Banque mondiale · API V2</span>
        </div>
      ) : (
        <div className="chart-footer compare-chart-footer">
          <div className="compare-legend">
            {comparison.series.map((series) => (
              <span key={series.code}><span className="legend-line" style={{ backgroundColor: series.color }} />{series.label}</span>
            ))}
          </div>
          <span className="compare-method"><Info size={12} /> Base 100 = valeur de départ · 120 = +20 % vs base · millésimes communs uniquement, sans interpolation.</span>
        </div>
      )}
    </section>
  );
}

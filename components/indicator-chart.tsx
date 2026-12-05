"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { INDICATORS, formatAxisValue, formatIndicatorValue, type IndicatorCode } from "@/lib/indicators";
import { useDashboardData } from "@/components/data-provider";

const RANGE_OPTIONS = [
  { label: "5 ans", value: 5 },
  { label: "10 ans", value: 10 },
  { label: "Tout", value: 0 },
] as const;

export function IndicatorChart() {
  const { data } = useDashboardData();
  const [selectedCode, setSelectedCode] = useState<IndicatorCode>("NY.GDP.MKTP.KD.ZG");
  const [range, setRange] = useState<number>(10);

  const indicator = INDICATORS.find((item) => item.code === selectedCode) ?? INDICATORS[2];
  const points = useMemo(() => {
    const allPoints = data.observations
      .filter((item) => item.code === selectedCode)
      .sort((left, right) => left.year - right.year);
    if (!allPoints.length || range === 0) return allPoints;
    const latestYear = allPoints[allPoints.length - 1].year;
    return allPoints.filter((item) => item.year >= latestYear - range + 1);
  }, [data.observations, range, selectedCode]);

  const latestPoint = points[points.length - 1];
  const previousPoint = points[points.length - 2];
  const change = latestPoint && previousPoint ? latestPoint.value - previousPoint.value : null;
  const changeLabel = change === null
    ? ""
    : `${change > 0 ? "+" : ""}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(change)} ${indicator.format === "percent" ? "pt" : indicator.unit}`;

  return (
    <section className="panel chart-panel" aria-labelledby="trend-title">
      <div className="panel-heading chart-heading">
        <div>
          <div className="eyebrow-row"><span className="eyebrow-dot" /> SÉRIE TEMPORELLE</div>
          <h2 id="trend-title">Évolution annuelle</h2>
          <p className="panel-subtitle">Une lecture dans le temps, sourcée et comparable.</p>
        </div>
        <div className="chart-controls">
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

      <div className="chart-plot">
        {points.length > 1 ? (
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
        )}
      </div>

      <div className="chart-footer">
        <span><span className="legend-line" style={{ backgroundColor: indicator.color }} /> {indicator.label}</span>
        <span>Source : Banque mondiale · API V2</span>
      </div>
    </section>
  );
}

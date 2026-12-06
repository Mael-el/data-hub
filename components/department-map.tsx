"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, MapPinned, Search } from "lucide-react";
import type { DepartmentRecord, IndicatorRecord, ObservationRecord } from "@/lib/bi-types";
import { formatCompactValue, getDepartmentIndicatorValue } from "@/lib/bi-format";

interface MapFeature {
  type: "Feature";
  properties?: { shapeName?: string };
  geometry: {
    type: "Polygon" | "MultiPolygon";
    coordinates: number[][][] | number[][][][];
  };
}

interface MapFeatureCollection {
  type: "FeatureCollection";
  features: MapFeature[];
}

interface ProjectedFeature {
  id: number;
  name: string;
  path: string;
  center: { x: number; y: number };
}

const PALETTES: Record<string, string[]> = {
  green: ["#e9f2e9", "#c3ddc5", "#91c19a", "#5b9d70", "#286f4c"],
  warm: ["#f8eee1", "#f1d3ae", "#e6ad72", "#d47f52", "#a84a37"],
  blue: ["#e8f1f4", "#c4dde6", "#91bfd0", "#5d98ae", "#2e657f"],
  gold: ["#f7f1d9", "#ece0a9", "#dbc96e", "#c5a73e", "#927719"],
  red: ["#f7e9e4", "#edc9bf", "#dd9b8d", "#c86b61", "#9d3b37"],
};

const BOUNDS = { minLng: 0.65, maxLng: 3.95, minLat: 6.18, maxLat: 12.55 };
const SVG_SIZE = { width: 430, height: 650 };

function normalizeName(name: string): string {
  const normalized = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").replace(/[^a-z0-9]/g, "");
  if (normalized === "atlanique" || normalized === "atlanntique") return "atlantique";
  if (normalized === "atakora") return "atacora";
  if (normalized === "kouffo") return "couffo";
  if (normalized === "oueme") return "oueme";
  return normalized;
}

function getRings(feature: MapFeature): number[][][][] {
  if (feature.geometry.type === "Polygon") return [feature.geometry.coordinates as number[][][]];
  return feature.geometry.coordinates as number[][][][];
}

function projectPoint(longitude: number, latitude: number) {
  return {
    x: 18 + ((longitude - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * (SVG_SIZE.width - 36),
    y: 15 + ((BOUNDS.maxLat - latitude) / (BOUNDS.maxLat - BOUNDS.minLat)) * (SVG_SIZE.height - 30),
  };
}

function featureToPath(feature: MapFeature): { path: string; center: { x: number; y: number } } {
  const rings = getRings(feature);
  const paths: string[] = [];
  const allPoints: Array<{ x: number; y: number }> = [];

  for (const polygon of rings) {
    for (const ring of polygon) {
      const projected = ring.map(([longitude, latitude]) => projectPoint(longitude, latitude));
      allPoints.push(...projected);
      paths.push(projected.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ") + " Z");
    }
  }

  const center = allPoints.length
    ? allPoints.reduce((sum, point) => ({ x: sum.x + point.x / allPoints.length, y: sum.y + point.y / allPoints.length }), { x: 0, y: 0 })
    : { x: 0, y: 0 };
  return { path: paths.join(" "), center };
}

function valueColor(value: number | null, values: number[], colors: string[]): string {
  if (value === null || !values.length) return "#e9eeeb";
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  if (minimum === maximum) return colors[2];
  const index = Math.max(0, Math.min(colors.length - 1, Math.floor(((value - minimum) / (maximum - minimum)) * colors.length)));
  return colors[index];
}

export function DepartmentMap({
  departments,
  observations,
  indicator,
  year,
  selectedDepartmentId,
  palette,
  showValues,
  onSelect,
}: {
  departments: DepartmentRecord[];
  observations: ObservationRecord[];
  indicator: IndicatorRecord;
  year: number;
  selectedDepartmentId: number | null;
  palette: string;
  showValues: boolean;
  onSelect: (departmentId: number | null) => void;
}) {
  const [features, setFeatures] = useState<ProjectedFeature[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [search, setSearch] = useState("");
  const colors = PALETTES[palette] ?? PALETTES.green;

  useEffect(() => {
    let isActive = true;
    void fetch("/data/benin-departments.geojson")
      .then((response) => {
        if (!response.ok) throw new Error("La carte ne peut pas être chargée.");
        return response.json() as Promise<MapFeatureCollection>;
      })
      .then((collection) => {
        if (!isActive) return;
        const departmentByName = new Map(departments.map((department) => [normalizeName(department.name), department]));
        const projected = collection.features.flatMap((feature) => {
          const name = feature.properties?.shapeName ?? "";
          const department = departmentByName.get(normalizeName(name));
          if (!department) return [];
          const shape = featureToPath(feature);
          return [{ id: department.id, name: department.name, ...shape }];
        });
        setFeatures(projected);
        setLoadFailed(projected.length === 0);
      })
      .catch(() => { if (isActive) setLoadFailed(true); });
    return () => { isActive = false; };
  }, [departments]);

  const values = useMemo(() => new Map(departments.map((department) => [
    department.id,
    getDepartmentIndicatorValue(observations, indicator.id, year, department.id),
  ])), [departments, indicator.id, observations, year]);
  const numericValues = [...values.values()].filter((value): value is number => value !== null);
  const filteredDepartments = departments.filter((department) => department.name.toLocaleLowerCase("fr").includes(search.trim().toLocaleLowerCase("fr")));
  const selected = departments.find((department) => department.id === selectedDepartmentId);

  return (
    <div className="bi-map-layout">
      <div className="bi-map-canvas">
        {!features.length && !loadFailed && <div className="bi-map-loading"><span /><span /><span /><small>Chargement des limites administratives…</small></div>}
        {loadFailed ? (
          <div className="bi-map-fallback"><AlertTriangle size={19} /><strong>Carte indisponible</strong><span>Le fond administratif local n’a pas pu être chargé. La liste des départements reste disponible.</span></div>
        ) : (
          <svg className="bi-department-map" viewBox={`0 0 ${SVG_SIZE.width} ${SVG_SIZE.height}`} role="img" aria-label={`Carte choroplèthe du Bénin, ${indicator.name}, ${year}`}>
            <title>{indicator.name} par département · valeurs synthétiques</title>
            {features.map((feature) => {
              const value = values.get(feature.id) ?? null;
              const isSelected = selectedDepartmentId === feature.id;
              const color = valueColor(value, numericValues, colors);
              return (
                <g key={feature.id}>
                  <path
                    d={feature.path}
                    fill={color}
                    className={`bi-department-shape${isSelected ? " selected" : ""}`}
                    onClick={() => onSelect(isSelected ? null : feature.id)}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(isSelected ? null : feature.id); } }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${feature.name} : ${value === null ? "aucune donnée" : formatCompactValue(value, indicator)}${isSelected ? ", sélectionné" : ""}`}
                    aria-pressed={isSelected}
                  >
                    <title>{feature.name} · {value === null ? "Aucune valeur" : formatCompactValue(value, indicator)} · {year}</title>
                  </path>
                  {(showValues || isSelected) && value !== null && (
                    <g className="bi-map-label" pointerEvents="none">
                      <rect x={feature.center.x - 31} y={feature.center.y - 9} width="62" height="18" rx="7" />
                      <text x={feature.center.x} y={feature.center.y + 3} textAnchor="middle">{formatCompactValue(value, indicator)}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {features.length > 0 && <div className="bi-map-credit">Fond administratif · geoBoundaries ADM1 · attribution en Sources</div>}
      </div>

      <aside className="bi-map-side">
        <div className="bi-map-selected-card">
          <span className="bi-map-card-icon"><MapPinned size={16} /></span>
          <div><small>TERRITOIRE SÉLECTIONNÉ</small><strong>{selected?.name ?? "Bénin · national"}</strong><span>{selected ? `Chef-lieu · ${selected.capital}` : "12 départements · 77 communes"}</span></div>
        </div>
        <div className="bi-map-focus-value">
          <span>{indicator.name} · {year}</span>
          <strong>{selected ? formatCompactValue(values.get(selected.id) ?? 0, indicator) : "12"}</strong>
          <small>{selected ? "valeur départementale synthétique" : "départements cartographiés"}</small>
        </div>
        <div className="bi-map-legend-block">
          <div className="bi-map-legend-title"><span>VALEURS · {indicator.unit.toLocaleUpperCase("fr")}</span><small>Synthèse</small></div>
          <div className="bi-map-legend-swatches">{colors.map((color, index) => <i key={color} style={{ background: color }} title={`Classe ${index + 1}`} />)}</div>
          <div className="bi-map-legend-labels"><span>{numericValues.length ? formatCompactValue(Math.min(...numericValues), indicator) : "—"}</span><span>{numericValues.length ? formatCompactValue(Math.max(...numericValues), indicator) : "—"}</span></div>
          <p>Les valeurs cartographiées sont synthétiques, générées pour la démonstration.</p>
        </div>
        <div className="bi-map-list-heading"><strong>Départements</strong><span>{departments.length}</span></div>
        <label className="bi-map-search"><Search size={14} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher…" aria-label="Rechercher un département" /></label>
        <div className="bi-map-department-list">
          {filteredDepartments.map((department) => {
            const value = values.get(department.id) ?? null;
            return (
              <button key={department.id} type="button" className={selectedDepartmentId === department.id ? "active" : ""} onClick={() => onSelect(selectedDepartmentId === department.id ? null : department.id)}>
                <i style={{ background: valueColor(value, numericValues, colors) }} />
                <span><strong>{department.name}</strong><small>{department.capital}</small></span>
                {value === null ? <small className="no-value">—</small> : <b>{formatCompactValue(value, indicator)}</b>}
              </button>
            );
          })}
          {!filteredDepartments.length && <p className="bi-empty-note">Aucun département trouvé.</p>}
        </div>
      </aside>
    </div>
  );
}

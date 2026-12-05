"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, MousePointer2 } from "lucide-react";

type Coordinate = [number, number];

interface GeoFeature {
  properties?: {
    shapeName?: string;
    shapeISO?: string;
  };
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

interface GeoCollection {
  features?: GeoFeature[];
}

interface Department {
  id: string;
  name: string;
  shortName: string;
  rings: Coordinate[][];
  center: Coordinate;
}

const WIDTH = 360;
const HEIGHT = 520;
const PADDING = 22;

const DISPLAY_NAMES: Record<string, string> = {
  Alibori: "Alibori",
  Atakora: "Atakora",
  Atlanique: "Atlantique",
  Atlantique: "Atlantique",
  Borgou: "Borgou",
  Collines: "Collines",
  Donga: "Donga",
  Kouffo: "Couffo",
  Couffo: "Couffo",
  Littoral: "Littoral",
  Mono: "Mono",
  Oueme: "Ouémé",
  "Ouémé": "Ouémé",
  Plateau: "Plateau",
  Zou: "Zou",
};

const SHORT_NAMES: Record<string, string> = {
  Alibori: "ALI",
  Atakora: "ATA",
  Atlantique: "ATL",
  Borgou: "BOR",
  Collines: "COL",
  Couffo: "COU",
  Donga: "DON",
  Littoral: "LIT",
  Mono: "MON",
  "Ouémé": "OUE",
  Plateau: "PLA",
  Zou: "ZOU",
};

function isCoordinate(value: unknown): value is Coordinate {
  return Array.isArray(value) && value.length >= 2 &&
    typeof value[0] === "number" && typeof value[1] === "number";
}

function collectPositions(value: unknown, output: Coordinate[] = []): Coordinate[] {
  if (!Array.isArray(value)) return output;
  if (isCoordinate(value)) {
    output.push([value[0], value[1]]);
    return output;
  }
  for (const child of value) collectPositions(child, output);
  return output;
}

function collectRings(geometry: GeoFeature["geometry"]): Coordinate[][] {
  if (!geometry?.coordinates) return [];
  const polygons = geometry.type === "Polygon"
    ? [geometry.coordinates]
    : geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)
      ? geometry.coordinates
      : [];
  const rings: Coordinate[][] = [];

  for (const polygon of polygons) {
    if (!Array.isArray(polygon)) continue;
    for (const ring of polygon) {
      const positions = collectPositions(ring);
      if (positions.length >= 3) rings.push(positions);
    }
  }
  return rings;
}

function displayName(name: string): string {
  return DISPLAY_NAMES[name] ?? name;
}

function toDepartments(collection: GeoCollection): Department[] {
  return (collection.features ?? []).flatMap((feature) => {
    const sourceName = feature.properties?.shapeName;
    if (!sourceName) return [];
    const rings = collectRings(feature.geometry);
    if (!rings.length) return [];
    const outerRing = rings[0];
    const center: Coordinate = [
      outerRing.reduce((sum, coordinate) => sum + coordinate[0], 0) / outerRing.length,
      outerRing.reduce((sum, coordinate) => sum + coordinate[1], 0) / outerRing.length,
    ];
    const name = displayName(sourceName);
    return [{
      id: feature.properties?.shapeISO ?? sourceName.toLowerCase(),
      name,
      shortName: SHORT_NAMES[name] ?? name.slice(0, 3).toUpperCase(),
      rings,
      center,
    }];
  }).sort((left, right) => left.name.localeCompare(right.name, "fr"));
}

function createProjector(departments: Department[]) {
  const positions = departments.flatMap((department) => department.rings.flat());
  const longitudes = positions.map((coordinate) => coordinate[0]);
  const latitudes = positions.map((coordinate) => coordinate[1]);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const averageLatitude = (minLatitude + maxLatitude) / 2;
  const longitudeScale = Math.cos((averageLatitude * Math.PI) / 180);
  const longitudeSpan = (maxLongitude - minLongitude) * longitudeScale;
  const latitudeSpan = maxLatitude - minLatitude;
  const scale = Math.min(
    (WIDTH - PADDING * 2) / longitudeSpan,
    (HEIGHT - PADDING * 2) / latitudeSpan,
  );
  const mapWidth = longitudeSpan * scale;
  const mapHeight = latitudeSpan * scale;
  const offsetX = (WIDTH - mapWidth) / 2;
  const offsetY = (HEIGHT - mapHeight) / 2;

  return (coordinate: Coordinate): Coordinate => [
    offsetX + (coordinate[0] - minLongitude) * longitudeScale * scale,
    offsetY + (maxLatitude - coordinate[1]) * scale,
  ];
}

function shapePath(department: Department, project: (coordinate: Coordinate) => Coordinate): string {
  return department.rings.map((ring) => {
    return ring.map((coordinate, index) => {
      const [x, y] = project(coordinate);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    }).join(" ") + " Z";
  }).join(" ");
}

export function BeninMap({ compact = false }: { compact?: boolean }) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/data/benin-departments.geojson", { cache: "force-cache" })
      .then((response) => {
        if (!response.ok) throw new Error("Carte indisponible");
        return response.json() as Promise<GeoCollection>;
      })
      .then((collection) => {
        if (active) setDepartments(toDepartments(collection));
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => { active = false; };
  }, []);

  const project = useMemo(() => departments.length ? createProjector(departments) : null, [departments]);
  const selectedDepartment = departments.find((item) => item.id === selected) ?? null;

  const selectRegion = (department: Department) => setSelected(department.id);

  return (
    <div className={`benin-map-layout${compact ? " compact" : ""}`}>
      <div className="map-canvas-wrap">
        {loadError ? (
          <div className="map-loading map-error">
            <MapPin size={22} />
            <span>Le fond de carte n’a pas pu être chargé.</span>
          </div>
        ) : !project ? (
          <div className="map-loading"><span className="mini-spinner" /> Chargement du fond de carte…</div>
        ) : (
          <svg
            className="benin-svg"
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role="img"
            aria-label="Carte interactive des douze départements du Bénin"
          >
            <defs>
              <filter id="regionShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#124b43" floodOpacity="0.12" />
              </filter>
            </defs>
            <g className="map-halo">
              {departments.map((department) => {
                const active = selected === department.id;
                const path = shapePath(department, project);
                const [labelX, labelY] = project(department.center);
                return (
                  <g
                    key={department.id}
                    className={active ? "department-shape selected" : "department-shape"}
                    role="button"
                    tabIndex={0}
                    aria-label={`Sélectionner ${department.name}`}
                    aria-pressed={active}
                    onClick={() => selectRegion(department)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        selectRegion(department);
                      }
                    }}
                  >
                    <path d={path} fillRule="evenodd" className="department-path" filter={active ? "url(#regionShadow)" : undefined} />
                    <text x={labelX} y={labelY} className="department-abbr" textAnchor="middle" dominantBaseline="central">
                      {department.shortName}
                    </text>
                  </g>
                );
              })}
            </g>
            <g className="map-compass" aria-hidden="true">
              <text x="327" y="37">N</text>
              <path d="M327 43v18" />
              <path d="m323 48 4-6 4 6" />
            </g>
          </svg>
        )}
        <div className="map-scale-label"><span className="map-scale-line" /> Bénin · ADM1</div>
      </div>

      <div className="department-panel">
        <div className="department-panel-heading">
          <span className="department-panel-count">12</span>
          <div>
            <strong>Départements</strong>
            <span>Choisir une zone</span>
          </div>
        </div>
        {selectedDepartment ? (
          <div className="selected-region-card">
            <span className="selected-region-eyebrow">SÉLECTION</span>
            <strong>{selectedDepartment.name}</strong>
            <p>Les séries socio-économiques reliées sont nationales. Aucune valeur départementale n’est extrapolée.</p>
          </div>
        ) : (
          <div className="map-hint"><MousePointer2 size={13} /> Cliquez sur un département pour le sélectionner.</div>
        )}
        <div className="department-list" role="group" aria-label="Liste des départements">
          {departments.map((department) => (
            <button
              key={department.id}
              type="button"
              className={selected === department.id ? "department-list-item selected" : "department-list-item"}
              onClick={() => selectRegion(department)}
            >
              <span className="department-list-dot" />
              <span>{department.name}</span>
              <span className="department-list-code">{department.id.replace("BJ-", "")}</span>
            </button>
          ))}
        </div>
        <a className="department-source" href="/data/ATTRIBUTION.md" target="_blank" rel="noreferrer">Attribution et licence des limites geoBoundaries</a>
      </div>
    </div>
  );
}

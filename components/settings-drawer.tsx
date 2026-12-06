"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowUpRight,
  Check,
  Database,
  MapPinned,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import type { DashboardSettings } from "@/lib/bi-types";

const SETTINGS_KEY = "benin-data-hub-settings-v2";

const ACCENTS: Array<{ value: DashboardSettings["accent"]; label: string; color: string }> = [
  { value: "benin", label: "Vert Bénin", color: "#007a3d" },
  { value: "gold", label: "Or royal", color: "#d5a51d" },
  { value: "navy", label: "Bleu nuit", color: "#315d82" },
  { value: "red", label: "Rouge vif", color: "#e8112d" },
];

const MAP_PALETTES: Array<{ value: DashboardSettings["mapPalette"]; label: string; colors: string[] }> = [
  { value: "green", label: "Vert", colors: ["#e4f0e2", "#6cae78", "#166440"] },
  { value: "warm", label: "Chaud", colors: ["#f8e8d3", "#e7a14c", "#a7422f"] },
  { value: "blue", label: "Bleu", colors: ["#e2eef5", "#69a6c0", "#275977"] },
  { value: "gold", label: "Or", colors: ["#f8f1cf", "#d8bb51", "#8a6d17"] },
  { value: "red", label: "Rouge", colors: ["#f7e3df", "#df806e", "#a3342c"] },
];

function formatDate(value: string | null | undefined): string {
  if (!value) return "Aucun run enregistré";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="setting-toggle-row">
      <span className="setting-toggle-copy">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="setting-switch" aria-hidden="true"><span /></span>
    </label>
  );
}

export function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, settings, updateSettings, resetSettings } = useBIData();
  const latestRun = useMemo(
    () => [...data.etlRuns].sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0],
    [data.etlRuns],
  );

  if (!open) return null;

  const update = <K extends keyof DashboardSettings>(key: K, value: DashboardSettings[K]) => {
    updateSettings({ [key]: value } as Pick<DashboardSettings, K>);
  };

  return (
    <div className="settings-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="settings-drawer" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-header">
          <div className="settings-header-icon"><Settings2 size={18} /></div>
          <div><span>PERSONNALISATION</span><h2 id="settings-title">Paramètres</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Fermer les paramètres"><X size={17} /></button>
        </header>

        <div className="settings-body">
          <section className="settings-section">
            <div className="settings-section-heading"><span className="settings-section-icon">Aa</span><div><h3>Apparence</h3><p>Adaptez l’interface à votre confort.</p></div></div>
            <div className="settings-field">
              <span className="settings-label">Thème</span>
              <div className="settings-segmented" role="group" aria-label="Thème de l’application">
                <button type="button" className={settings.theme === "light" ? "selected" : ""} onClick={() => update("theme", "light")}>Clair</button>
                <button type="button" className={settings.theme === "dark" ? "selected" : ""} onClick={() => update("theme", "dark")}>Sombre</button>
              </div>
            </div>
            <div className="settings-field">
              <span className="settings-label">Couleur d’accent</span>
              <div className="accent-options">
                {ACCENTS.map((accent) => (
                  <button key={accent.value} type="button" className={settings.accent === accent.value ? "accent-option selected" : "accent-option"} onClick={() => update("accent", accent.value)} aria-label={accent.label} aria-pressed={settings.accent === accent.value}>
                    <span style={{ backgroundColor: accent.color }} />
                    {settings.accent === accent.value && <Check size={12} />}
                  </button>
                ))}
              </div>
              <div className="settings-hint">{ACCENTS.find((accent) => accent.value === settings.accent)?.label}</div>
            </div>
            <div className="settings-field">
              <span className="settings-label">Densité d’affichage</span>
              <div className="settings-segmented three" role="group" aria-label="Densité d’affichage">
                {(["compact", "comfortable", "large"] as const).map((density) => (
                  <button key={density} type="button" className={settings.density === density ? "selected" : ""} onClick={() => update("density", density)}>
                    {density === "compact" ? "Compact" : density === "comfortable" ? "Confort" : "Grand"}
                  </button>
                ))}
              </div>
            </div>
            <SettingToggle label="Animations & transitions" description="Respecte également la préférence système." checked={settings.animations} onChange={(value) => update("animations", value)} />
          </section>

          <section className="settings-section">
            <div className="settings-section-heading"><span className="settings-section-icon"><SlidersHorizontal size={15} /></span><div><h3>Filtres globaux</h3><p>Les pages utilisent ces mêmes sélections.</p></div></div>
            <label className="settings-field"><span className="settings-label">Année d’analyse</span>
              <select value={settings.year} onChange={(event) => update("year", Number(event.target.value))}>
                {Array.from({ length: 10 }, (_, index) => 2024 - index).map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </label>
            <label className="settings-field"><span className="settings-label">Territoire</span>
              <select value={settings.departmentId ?? "national"} onChange={(event) => update("departmentId", event.target.value === "national" ? null : Number(event.target.value))}>
                <option value="national">National · Bénin</option>
                {data.departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
              </select>
            </label>
            <label className="settings-field"><span className="settings-label">Indicateur mis en avant</span>
              <select value={settings.indicatorCode} onChange={(event) => update("indicatorCode", event.target.value)}>
                {data.indicators.map((indicator) => <option key={indicator.code} value={indicator.code}>{indicator.name}</option>)}
              </select>
            </label>
            <button className="settings-text-action" type="button" onClick={() => updateSettings({ year: 2024, departmentId: null, indicatorCode: "GDP_PC" })}><RotateCcw size={13} /> Réinitialiser les filtres</button>
          </section>

          <section className="settings-section">
            <div className="settings-section-heading"><span className="settings-section-icon"><SlidersHorizontal size={15} /></span><div><h3>Graphiques</h3><p>Réglez la lecture des séries.</p></div></div>
            <SettingToggle label="Comparer au national" checked={settings.compareNational} onChange={(value) => update("compareNational", value)} />
            <SettingToggle label="Afficher les mini-courbes" checked={settings.sparklines} onChange={(value) => update("sparklines", value)} />
            <SettingToggle label="Grille des graphiques" checked={settings.chartGrid} onChange={(value) => update("chartGrid", value)} />
          </section>

          <section className="settings-section">
            <div className="settings-section-heading"><span className="settings-section-icon"><MapPinned size={15} /></span><div><h3>Cartographie</h3><p>Palette appliquée à la choroplèthe.</p></div></div>
            <div className="map-palette-list">
              {MAP_PALETTES.map((palette) => (
                <button key={palette.value} type="button" className={settings.mapPalette === palette.value ? "map-palette-option selected" : "map-palette-option"} onClick={() => update("mapPalette", palette.value)} aria-pressed={settings.mapPalette === palette.value}>
                  <span className="map-palette-swatches">{palette.colors.map((color) => <span key={color} style={{ backgroundColor: color }} />)}</span>
                  <span>{palette.label}</span>
                  {settings.mapPalette === palette.value && <Check size={13} />}
                </button>
              ))}
            </div>
            <SettingToggle label="Afficher les valeurs sur la carte" checked={settings.showMapValues} onChange={(value) => update("showMapValues", value)} />
          </section>

          <section className="settings-section">
            <div className="settings-section-heading"><span className="settings-section-icon"><Database size={15} /></span><div><h3>Données</h3><p>Affichage de la table et des observations.</p></div></div>
            <SettingToggle label="Afficher les saisies manuelles" checked={settings.showManual} onChange={(value) => update("showManual", value)} />
            <div className="settings-field">
              <span className="settings-label">Lignes par page</span>
              <div className="settings-segmented three" role="group" aria-label="Nombre de lignes par page">
                {([14, 25, 50] as const).map((rows) => <button key={rows} type="button" className={settings.rowsPerPage === rows ? "selected" : ""} onClick={() => update("rowsPerPage", rows)}>{rows}</button>)}
              </div>
            </div>
          </section>

          <section className="settings-section etl-settings-section">
            <div className="settings-section-heading"><span className="settings-section-icon"><Database size={15} /></span><div><h3>Pipeline ETL</h3><p>État de la dernière exécution.</p></div></div>
            <div className="settings-run-summary">
              <span className={`status-pip ${latestRun?.status === "success" ? "good" : latestRun?.status === "failed" ? "bad" : "warn"}`} />
              <div><strong>{latestRun?.name ?? "Aucune exécution"}</strong><small>{formatDate(latestRun?.finishedAt ?? latestRun?.startedAt)}</small></div>
            </div>
            <Link className="settings-open-etl" href="/pipeline" onClick={onClose}>Ouvrir le centre ETL <ArrowUpRight size={14} /></Link>
          </section>
        </div>

        <footer className="settings-footer">
          <button className="settings-reset-all" type="button" onClick={resetSettings}><RotateCcw size={14} /> Réinitialiser tous les paramètres</button>
          <span>Enregistré dans ce navigateur · {SETTINGS_KEY}</span>
        </footer>
      </aside>
    </div>
  );
}

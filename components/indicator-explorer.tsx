"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, ChevronLeft, ChevronRight, Search, Star } from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import { TrendChart } from "@/components/bi-charts";
import { formatValue } from "@/lib/bi-format";
import type { ObservationRecord } from "@/lib/bi-types";

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function IndicatorExplorer() {
  const { data, settings, updateSettings, toggleFavorite } = useBIData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Toutes les catégories");
  const [period, setPeriod] = useState<"selected" | "all">("selected");
  const [territoryScope, setTerritoryScope] = useState<"selected" | "all">("selected");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const selectedIndicator = data.indicators.find((indicator) => indicator.code === settings.indicatorCode) ?? data.indicators[0];
  const selectedDepartment = data.departments.find((department) => department.id === settings.departmentId);
  const observations = useMemo(() => settings.showManual ? data.observations : data.observations.filter((row) => !row.isManual), [data.observations, settings.showManual]);
  const categories = [...new Set(data.indicators.map((indicator) => indicator.category))].sort((left, right) => left.localeCompare(right, "fr"));

  const rows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    return observations.flatMap((row) => {
      const indicator = data.indicators.find((item) => item.id === row.indicatorId);
      if (!indicator) return [];
      if (period === "selected" && row.year !== settings.year) return [];
      if (territoryScope === "selected" && row.departmentId !== settings.departmentId) return [];
      if (category !== "Toutes les catégories" && indicator.category !== category) return [];
      if (favoritesOnly && !settings.favoriteIndicatorCodes.includes(indicator.code)) return [];
      const department = data.departments.find((item) => item.id === row.departmentId);
      const haystack = `${indicator.name} ${indicator.code} ${indicator.category} ${department?.name ?? "National"} ${row.year}`.toLocaleLowerCase("fr");
      if (normalizedQuery && !haystack.includes(normalizedQuery)) return [];
      return [{ row, indicator, department }];
    }).sort((left, right) => right.row.year - left.row.year || left.indicator.name.localeCompare(right.indicator.name, "fr") || (left.department?.name ?? "").localeCompare(right.department?.name ?? "", "fr"));
  }, [category, data.departments, data.indicators, favoritesOnly, observations, period, query, settings.departmentId, settings.favoriteIndicatorCodes, settings.year, territoryScope]);

  const pageCount = Math.max(1, Math.ceil(rows.length / settings.rowsPerPage));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = rows.slice((currentPage - 1) * settings.rowsPerPage, currentPage * settings.rowsPerPage);

  const exportCsv = () => {
    const output = [
      ["indicateur", "code", "categorie", "annee", "territoire", "valeur", "unite", "saisie_manuelle", "nature_des_donnees"].map(csvCell).join(";"),
      ...rows.map(({ row, indicator, department }) => [indicator.name, indicator.code, indicator.category, row.year, department?.name ?? "National · Bénin", row.value, indicator.unit, row.isManual ? "oui" : "non", "synthetique"].map(csvCell).join(";")),
    ];
    const blob = new Blob([`\uFEFF${output.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `benin-data-hub-observations-${period === "all" ? "2015-2024" : settings.year}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const hasSelectedIndicator = Boolean(selectedIndicator);
  const selectedFavorite = selectedIndicator ? settings.favoriteIndicatorCodes.includes(selectedIndicator.code) : false;
  const rangeYears = Array.from({ length: Math.max(1, settings.year - 2014) }, (_, index) => 2015 + index);
  const selectedSeries = selectedIndicator
    ? rangeYears.flatMap((year) => {
      const observation = observations.find((row) => row.indicatorId === selectedIndicator.id && row.year === year && row.departmentId === settings.departmentId);
      return observation ? [observation.value] : [];
    })
    : [];
  const firstValue = selectedSeries[0];
  const lastValue = selectedSeries.at(-1);
  const percentChange = firstValue && lastValue !== undefined ? ((lastValue - firstValue) / Math.abs(firstValue)) * 100 : null;

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro">
        <div><div className="bi-eyebrow"><i /> CATALOGUE STATISTIQUE <span className="bi-demo-chip">15 INDICATEURS</span></div><h1>Explorer les <em>indicateurs.</em></h1><p>Comparez les séries, consultez leur évolution et exportez les observations au format CSV compatible avec Excel.</p></div>
        <button className="bi-primary-button" type="button" onClick={exportCsv} disabled={!rows.length}><ArrowDownToLine size={15} /> Exporter le CSV</button>
      </section>

      <div className="bi-synthetic-notice compact" role="note"><span className="bi-notice-mark">i</span><span>Observations synthétiques déterministes · 2015–2024. Elles ne représentent pas des statistiques officielles.</span><Link href="/sources">Provenance <span>→</span></Link></div>

      <section className="bi-content-grid bi-indicator-focus-grid">
        <article className="bi-panel bi-indicator-feature">
          <header className="bi-panel-heading">
            <div><div className="bi-eyebrow"><i /> INDICATEUR MIS EN AVANT</div><h2>{selectedIndicator?.name ?? "Choisissez un indicateur"}</h2><p>{selectedIndicator?.description}</p></div>
            {selectedIndicator && <button className={`bi-favorite-button${selectedFavorite ? " active" : ""}`} type="button" onClick={() => toggleFavorite(selectedIndicator.code)} aria-pressed={selectedFavorite} aria-label={selectedFavorite ? "Retirer du suivi" : "Ajouter au suivi"}><Star size={15} fill={selectedFavorite ? "currentColor" : "none"} />{selectedFavorite ? "Suivi" : "Ajouter au suivi"}</button>}
          </header>
          {selectedIndicator && <TrendChart observations={observations} indicator={selectedIndicator} departmentId={settings.departmentId} departmentName={selectedDepartment?.name ?? "Bénin"} year={settings.year} compareNational={settings.compareNational} chartGrid={settings.chartGrid} />}
          <div className="bi-feature-stats"><span><small>UNITÉ</small><strong>{selectedIndicator?.unit}</strong></span><span><small>CATÉGORIE</small><strong>{selectedIndicator?.category}</strong></span><span><small>VARIATION · 2015 → {settings.year}</small><strong className={percentChange === null ? "" : percentChange >= 0 ? "positive-text" : "negative-text"}>{percentChange === null ? "—" : `${percentChange >= 0 ? "+" : "−"}${Math.abs(percentChange).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`}</strong></span></div>
        </article>
        <aside className="bi-panel bi-category-list-panel">
          <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="gold" /> CATALOGUE</div><h2>Par domaine</h2><p>Choisissez une série à analyser.</p></div></header>
          <div className="bi-category-list">{data.indicators.map((indicator) => <button key={indicator.id} type="button" className={indicator.code === settings.indicatorCode ? "active" : ""} onClick={() => updateSettings({ indicatorCode: indicator.code })}><span className="bi-indicator-dot" /><span><strong>{indicator.name}</strong><small>{indicator.category} · {indicator.code}</small></span><b>{indicator.unit === "% annuel" ? "%" : indicator.format === "currency" ? "$" : "↗"}</b></button>)}</div>
          <p className="bi-category-footnote">{data.indicators.length} séries · 10 millésimes · 12 départements + niveau national</p>
        </aside>
      </section>

      <section className="bi-panel bi-observations-panel">
        <header className="bi-panel-heading bi-table-heading"><div><div className="bi-eyebrow"><i /> OBSERVATIONS BRUTES</div><h2>Données et filtres</h2><p>{rows.length.toLocaleString("fr-FR")} observations correspondent aux filtres actifs.</p></div><div className="bi-table-heading-actions"><span className="bi-data-synthetic-badge">Jeu synthétique</span><button className="bi-secondary-button small" type="button" onClick={exportCsv} disabled={!rows.length}><ArrowDownToLine size={14} /> CSV / Excel</button></div></header>
        <div className="bi-table-filters">
          <label className="bi-search-input"><Search size={14} /><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Indicateur, code, territoire…" aria-label="Rechercher dans les observations" /></label>
          <label><span>Catégorie</span><select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option>Toutes les catégories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label><span>Période</span><select value={period} onChange={(event) => { setPeriod(event.target.value as "selected" | "all"); setPage(1); }}><option value="selected">Année globale · {settings.year}</option><option value="all">Toute la période · 2015–2024</option></select></label>
          <label><span>Territoire</span><select value={territoryScope} onChange={(event) => { setTerritoryScope(event.target.value as "selected" | "all"); setPage(1); }}><option value="selected">Sélection globale · {selectedDepartment?.name ?? "National"}</option><option value="all">Tous les territoires</option></select></label>
          <button type="button" className={`bi-filter-chip${favoritesOnly ? " active" : ""}`} onClick={() => { setFavoritesOnly((current) => !current); setPage(1); }} aria-pressed={favoritesOnly}><Star size={13} fill={favoritesOnly ? "currentColor" : "none"} /> Suivis <b>{settings.favoriteIndicatorCodes.length}</b></button>
        </div>
        <div className="bi-data-table-scroll"><table className="bi-data-table"><thead><tr><th>INDICATEUR</th><th>CATÉGORIE</th><th>ANNÉE</th><th>TERRITOIRE</th><th>VALEUR</th><th>UNITÉ</th><th>TYPE</th></tr></thead><tbody>
          {visibleRows.map(({ row, indicator, department }) => <ObservationTableRow key={row.id} row={row} indicator={indicator} territory={department?.name ?? "National"} isFavorite={settings.favoriteIndicatorCodes.includes(indicator.code)} onFavorite={() => toggleFavorite(indicator.code)} />)}
        </tbody></table>{!visibleRows.length && <div className="bi-table-empty">{favoritesOnly && !settings.favoriteIndicatorCodes.length ? "Aucun indicateur suivi. Ajoutez une série avec l’étoile, puis réessayez." : "Aucune observation ne correspond à cette combinaison de filtres."}</div>}</div>
        <footer className="bi-table-footer"><span>Affichage <strong>{rows.length ? (currentPage - 1) * settings.rowsPerPage + 1 : 0}–{Math.min(currentPage * settings.rowsPerPage, rows.length)}</strong> sur <strong>{rows.length.toLocaleString("fr-FR")}</strong> observations</span><div className="bi-pagination"><button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Page précédente"><ChevronLeft size={15} /></button><span>Page <strong>{currentPage}</strong> / {pageCount}</span><button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="Page suivante"><ChevronRight size={15} /></button></div></footer>
      </section>
      {!hasSelectedIndicator && <span className="sr-only">Aucun indicateur disponible</span>}
    </div>
  );
}

function ObservationTableRow({ row, indicator, territory, isFavorite, onFavorite }: {
  row: ObservationRecord;
  indicator: ReturnType<typeof useBIData>["data"]["indicators"][number];
  territory: string;
  isFavorite: boolean;
  onFavorite: () => void;
}) {
  return (
    <tr>
      <td><div className="bi-table-indicator"><button type="button" className={`bi-row-star${isFavorite ? " active" : ""}`} onClick={onFavorite} aria-label={isFavorite ? `Retirer ${indicator.name} des favoris` : `Suivre ${indicator.name}`}><Star size={12} fill={isFavorite ? "currentColor" : "none"} /></button><span><strong>{indicator.name}</strong><small>{indicator.code}</small></span></div></td>
      <td><span className="bi-table-category">{indicator.category}</span></td><td>{row.year}</td><td>{territory}</td><td className="numeric"><strong>{formatValue(row.value, indicator)}</strong></td><td>{indicator.unit}</td><td>{row.isManual ? <span className="bi-manual-badge">Manuel</span> : <span className="bi-synthetic-badge-small">Synthétique</span>}</td>
    </tr>
  );
}

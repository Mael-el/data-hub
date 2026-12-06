"use client";

import { useMemo, useState } from "react";
import { ArrowDownToLine, ChevronLeft, ChevronRight, ExternalLink, Filter, Search, Star } from "lucide-react";
import { useDashboardData } from "@/components/data-provider";
import { formatIndicatorValue, getIndicator } from "@/lib/indicators";
import type { Observation } from "@/lib/types";

const PAGE_SIZE = 20;

function csvCell(value: string | number): string {
  const text = String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function IndicatorsPage() {
  const { data, favoriteCodes, favoritesReady, toggleFavorite } = useDashboardData();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Toutes les catégories");
  const [year, setYear] = useState("Toutes les années");
  const [page, setPage] = useState(1);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const categories = useMemo(
    () => ["Toutes les catégories", ...new Set(data.observations.map((row) => getIndicator(row.code)?.category).filter((value): value is NonNullable<typeof value> => value !== undefined))],
    [data.observations],
  );
  const years = useMemo(
    () => [...new Set(data.observations.map((row) => row.year))].sort((left, right) => right - left),
    [data.observations],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    return [...data.observations]
      .filter((row) => {
        const indicator = getIndicator(row.code);
        if (!indicator) return false;
        const matchesSearch = !query || `${indicator.label} ${indicator.code} ${indicator.category}`.toLocaleLowerCase("fr").includes(query);
        const matchesCategory = category === "Toutes les catégories" || indicator.category === category;
        const matchesYear = year === "Toutes les années" || String(row.year) === year;
        const matchesFavorite = !favoritesOnly || favoriteCodes.includes(row.code);
        return matchesSearch && matchesCategory && matchesYear && matchesFavorite;
      })
      .sort((left, right) => right.year - left.year || left.code.localeCompare(right.code));
  }, [category, data.observations, favoriteCodes, favoritesOnly, search, year]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const currentRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const exportCsv = () => {
    const lines = [
      ["code_indicateur", "indicateur", "categorie", "annee", "valeur", "unite", "source"].map(csvCell).join(";"),
      ...filteredRows.map((row) => {
        const indicator = getIndicator(row.code);
        return [row.code, indicator?.label ?? row.code, indicator?.category ?? "", row.year, row.value, indicator?.unit ?? "", data.sourceName]
          .map(csvCell)
          .join(";");
      }),
    ];
    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const scope = favoritesOnly ? "indicateurs-suivis" : "indicateurs";
    link.download = `benin-data-hub-${scope}-${year === "Toutes les années" ? "toutes-annees" : year}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const firstVisible = filteredRows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastVisible = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div className="page-intro">
          <div className="eyebrow-row"><span className="eyebrow-dot" /> CATALOGUE STATISTIQUE</div>
          <h1>Indicateurs</h1>
          <p>Filtrez les séries nationales, gardez vos indicateurs utiles en suivi et exportez vos observations.</p>
        </div>
        <div className="page-heading-actions">
          <button className="secondary-button" type="button" onClick={exportCsv} disabled={!filteredRows.length}>
            <ArrowDownToLine size={15} /> Télécharger CSV
          </button>
        </div>
      </section>

      <div className="explorer-summary">
        <strong>{filteredRows.length.toLocaleString("fr-FR")} observations</strong>
        <span>·</span>
        <span>{new Set(filteredRows.map((row) => row.code)).size} séries visibles</span>
        <span>·</span>
        <span><Star size={11} /> {favoriteCodes.length} suivies</span>
        <span>·</span>
        <span>Source : {data.sourceName}</span>
        <a className="text-link" href="https://api.worldbank.org/v2/country/BEN/indicator" target="_blank" rel="noreferrer">
          API V2 <ExternalLink size={12} />
        </a>
      </div>

      <section className="explorer-toolbar" aria-label="Filtres du catalogue">
        <label className="search-box">
          <Search size={15} />
          <input
            type="search"
            value={search}
            placeholder="Rechercher un indicateur ou un code…"
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            aria-label="Rechercher un indicateur"
          />
        </label>
        <label className="filter-select-wrap">
          <span className="sr-only">Filtrer par catégorie</span>
          <select className="filter-select" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="filter-select-wrap">
          <span className="sr-only">Filtrer par année</span>
          <select className="filter-select" value={year} onChange={(event) => { setYear(event.target.value); setPage(1); }}>
            <option>Toutes les années</option>
            {years.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button
          className={`favorites-filter-button${favoritesOnly ? " active" : ""}`}
          type="button"
          onClick={() => { setFavoritesOnly((value) => !value); setPage(1); }}
          aria-pressed={favoritesOnly}
          disabled={!favoritesReady}
        >
          <Star size={14} fill={favoritesOnly ? "currentColor" : "none"} />
          <span>Suivis</span>
          <strong>{favoriteCodes.length}</strong>
        </button>
        <span className="filter-icon"><Filter size={15} /></span>
      </section>

      <section className="explorer-table-wrap" aria-label="Observations statistiques">
        <table className="data-table">
          <thead>
            <tr>
              <th>INDICATEUR</th>
              <th>CATÉGORIE</th>
              <th>ANNÉE</th>
              <th className="numeric">VALEUR</th>
              <th>UNITÉ</th>
              <th>PROVENANCE</th>
            </tr>
          </thead>
          <tbody>
            {currentRows.map((row) => (
              <ObservationRow
                key={`${row.code}-${row.year}`}
                row={row}
                source={data.sourceName}
                isFavorite={favoriteCodes.includes(row.code)}
                favoritesReady={favoritesReady}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </tbody>
        </table>
        {!currentRows.length && (
          <div className="empty-table">
            {favoritesOnly && favoriteCodes.length === 0
              ? "Aucun indicateur suivi pour l’instant. Désactivez le filtre « Suivis » pour retrouver une série, puis ajoutez-la avec son étoile."
              : "Aucune observation ne correspond à ces filtres."}
          </div>
        )}
        <div className="table-footer">
          <span>Affichage <strong>{firstVisible}–{lastVisible}</strong> sur <strong>{filteredRows.length.toLocaleString("fr-FR")}</strong></span>
          <div className="pagination-controls">
            <button className="pagination-button" type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Page précédente">
              <ChevronLeft size={14} />
            </button>
            <span>Page <strong>{currentPage}</strong> / {pageCount}</span>
            <button className="pagination-button" type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="Page suivante">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <div className="data-integrity-strip">
        <div className="integrity-icon"><Filter size={16} /></div>
        <div><strong>Valeurs sources conservées.</strong><span>Les valeurs manquantes publiées par la Banque mondiale sont omises, jamais comblées par interpolation.</span></div>
      </div>
    </div>
  );
}

function ObservationRow({
  row,
  source,
  isFavorite,
  favoritesReady,
  onToggleFavorite,
}: {
  row: Observation;
  source: string;
  isFavorite: boolean;
  favoritesReady: boolean;
  onToggleFavorite: (code: Observation["code"]) => void;
}) {
  const indicator = getIndicator(row.code);
  if (!indicator) return null;
  return (
    <tr>
      <td>
        <div className="indicator-name-cell">
          <div className="indicator-name-text">
            {indicator.label}<br /><span className="indicator-code">{indicator.code}</span>
          </div>
          <button
            className={`favorite-toggle${isFavorite ? " active" : ""}`}
            type="button"
            onClick={() => onToggleFavorite(row.code)}
            disabled={!favoritesReady}
            aria-label={isFavorite ? `Retirer ${indicator.shortLabel} du suivi` : `Ajouter ${indicator.shortLabel} au suivi`}
            aria-pressed={isFavorite}
            title={isFavorite ? "Retirer du suivi" : "Ajouter au suivi"}
          >
            <Star size={13} fill={isFavorite ? "currentColor" : "none"} />
          </button>
        </div>
      </td>
      <td><span className="category-pill"><span className="insight-dot" style={{ width: 5, height: 5, background: indicator.color }} />{indicator.category}</span></td>
      <td>{row.year}</td>
      <td className="numeric">{formatIndicatorValue(row.value, indicator)}</td>
      <td>{indicator.unit}</td>
      <td><span className="source-cell"><span className="source-live-dot" />{source}</span></td>
    </tr>
  );
}

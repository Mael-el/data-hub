"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ArrowDownToLine, Check, ChevronLeft, ChevronRight, Database, FilePlus2, Search, ShieldAlert } from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import { formatValue } from "@/lib/bi-format";
import type { ObservationRecord } from "@/lib/bi-types";

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function DataWorkspace() {
  const { data, settings, updateSettings, refreshData, isRefreshing } = useBIData();
  const [indicatorCode, setIndicatorCode] = useState(settings.indicatorCode);
  const [departmentId, setDepartmentId] = useState(settings.departmentId === null ? "national" : String(settings.departmentId));
  const [year, setYear] = useState(String(settings.year));
  const [value, setValue] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showAllYears, setShowAllYears] = useState(false);
  const [showAllDepartments, setShowAllDepartments] = useState(false);
  const [page, setPage] = useState(1);

  const selectedIndicator = data.indicators.find((indicator) => indicator.code === indicatorCode) ?? data.indicators[0];
  const observations = settings.showManual ? data.observations : data.observations.filter((row) => !row.isManual);
  const filtered = useMemo(() => {
    const normalizedQuery = search.trim().toLocaleLowerCase("fr");
    return observations.flatMap((row) => {
      if (!showAllYears && row.year !== settings.year) return [];
      if (!showAllDepartments && row.departmentId !== settings.departmentId) return [];
      const indicator = data.indicators.find((item) => item.id === row.indicatorId);
      if (!indicator) return [];
      const department = data.departments.find((item) => item.id === row.departmentId);
      const matches = `${indicator.name} ${indicator.code} ${department?.name ?? "National"} ${row.year} ${row.value}`.toLocaleLowerCase("fr").includes(normalizedQuery);
      return matches ? [{ row, indicator, department }] : [];
    }).sort((left, right) => right.row.year - left.row.year || left.indicator.name.localeCompare(right.indicator.name, "fr"));
  }, [data.departments, data.indicators, observations, search, settings.departmentId, settings.year, showAllDepartments, showAllYears]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / settings.rowsPerPage));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * settings.rowsPerPage, currentPage * settings.rowsPerPage);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormMessage(null);
    const numericValue = Number(value);
    if (!selectedIndicator || !Number.isFinite(numericValue) || !Number.isInteger(Number(year))) {
      setFormMessage({ type: "error", text: "Vérifiez l’indicateur, la valeur et l’année." });
      return;
    }
    setSaving(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (adminToken.trim()) headers.Authorization = `Bearer ${adminToken.trim()}`;
      const response = await fetch("/api/observations", {
        method: "POST",
        headers,
        body: JSON.stringify({ indicatorCode, departmentId: departmentId === "national" ? null : Number(departmentId), year: Number(year), value: numericValue }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) {
        setFormMessage({ type: "error", text: result.error ?? "Impossible d’enregistrer l’observation." });
        return;
      }
      setFormMessage({ type: "success", text: result.message ?? "Observation enregistrée." });
      setValue("");
      await refreshData();
    } catch {
      setFormMessage({ type: "error", text: "Le service est indisponible. L’observation n’a pas été enregistrée." });
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const lines = [
      ["indicateur", "code", "categorie", "annee", "departement", "valeur", "unite", "origine", "donnees"].map(csvCell).join(";"),
      ...filtered.map(({ row, indicator, department }) => [indicator.name, indicator.code, indicator.category, row.year, department?.name ?? "National · Bénin", row.value, indicator.unit, row.isManual ? "saisie manuelle" : "jeu synthétique", "synthetique"].map(csvCell).join(";")),
    ];
    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "benin-data-hub-observations-filtrees.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const start = filtered.length ? (currentPage - 1) * settings.rowsPerPage + 1 : 0;
  const canWrite = data.databaseStatus === "connected";

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro"><div><div className="bi-eyebrow"><i /> GESTION DES OBSERVATIONS <span className="bi-demo-chip">POSTGRESQL</span></div><h1>Données <em>& saisie.</em></h1><p>Consultez les observations brutes, filtrez les séries et ajoutez une valeur manuelle tracée en base.</p></div><button className="bi-secondary-button" type="button" onClick={exportCsv} disabled={!filtered.length}><ArrowDownToLine size={15} /> Exporter les lignes visibles</button></section>

      <section className="bi-data-write-grid">
        <article className="bi-panel bi-manual-form-panel">
          <header className="bi-panel-heading"><div><div className="bi-eyebrow"><i /> FORMULAIRE DE SAISIE</div><h2>Ajouter une observation</h2><p>La clé indicateur · territoire · année est unique.</p></div><span className="bi-heading-icon"><FilePlus2 size={16} /></span></header>
          {!canWrite && <div className="bi-write-unavailable"><ShieldAlert size={16} /><span><strong>PostgreSQL non configuré.</strong> La saisie est désactivée : la démonstration reste en lecture seule.</span></div>}
          <form className="bi-manual-form" onSubmit={handleSubmit}>
            <label><span>Indicateur</span><select value={indicatorCode} onChange={(event) => setIndicatorCode(event.target.value)} required>{data.indicators.map((indicator) => <option key={indicator.code} value={indicator.code}>{indicator.name} · {indicator.code}</option>)}</select></label>
            <div className="bi-form-two-col">
              <label><span>Territoire</span><select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}><option value="national">National · Bénin</option>{data.departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
              <label><span>Année</span><select value={year} onChange={(event) => { setYear(event.target.value); updateSettings({ year: Number(event.target.value) }); }} required>{Array.from({ length: 10 }, (_, index) => 2024 - index).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            </div>
            <label><span>Valeur <small>{selectedIndicator?.unit}</small></span><input type="number" inputMode="decimal" step="any" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Ex. 42,5" required /></label>
            {selectedIndicator && <div className="bi-form-hint"><Database size={13} /> Contrôle automatique des valeurs aberrantes selon la plage de l’indicateur.</div>}
            <label><span>Jeton d’administration <small>(requis en production)</small></span><input type="password" autoComplete="off" value={adminToken} onChange={(event) => setAdminToken(event.target.value)} placeholder="ETL_ADMIN_TOKEN · jamais conservé" /></label>
            {formMessage && <div className={`bi-form-message ${formMessage.type}`} role="status">{formMessage.type === "success" ? <Check size={14} /> : <ShieldAlert size={14} />}{formMessage.text}</div>}
            <button className="bi-primary-button full" type="submit" disabled={!canWrite || saving || isRefreshing}>{saving ? "Enregistrement…" : "Enregistrer dans PostgreSQL"}</button>
          </form>
          <div className="bi-write-footnote">Les valeurs manuelles sont conservées lors des imports ETL et signalées dans l’historique. La saisie écrase la même clé métier en cas de correction.</div>
        </article>

        <article className="bi-panel bi-data-info-panel">
          <div className="bi-data-info-icon"><Database size={18} /></div><div className="bi-eyebrow"><i className="gold" /> ÉTAT DU STOCK</div><h2>{data.observations.length.toLocaleString("fr-FR")} observations</h2><p>Jeu de démonstration généré de manière déterministe : 15 indicateurs × 10 années × 13 séries territoriales.</p>
          <div className="bi-data-info-stats"><div><strong>{data.departments.length}</strong><span>départements</span></div><div><strong>{data.indicators.length}</strong><span>indicateurs</span></div><div><strong>2015–24</strong><span>millésimes</span></div></div>
          <div className="bi-data-info-callout"><span>!</span><p>Les observations ne sont pas officielles. Toute saisie ajoutée à PostgreSQL est persistée, mais reste explicitement identifiée comme manuelle.</p></div>
        </article>
      </section>

      <section className="bi-panel bi-observations-panel">
        <header className="bi-panel-heading bi-table-heading"><div><div className="bi-eyebrow"><i /> TABLE DES OBSERVATIONS</div><h2>Données brutes filtrables</h2><p>{filtered.length.toLocaleString("fr-FR")} lignes dans le périmètre courant.</p></div><span className="bi-data-synthetic-badge">{data.databaseStatus === "connected" ? "PostgreSQL" : "Lecture seule"}</span></header>
        <div className="bi-table-filters">
          <label className="bi-search-input"><Search size={14} /><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Filtrer indicateur, code ou territoire…" aria-label="Filtrer les observations" /></label>
          <button type="button" className={`bi-filter-chip${showAllYears ? " active" : ""}`} onClick={() => { setShowAllYears((current) => !current); setPage(1); }}>{showAllYears ? "2015–2024" : `Année · ${settings.year}`}</button>
          <button type="button" className={`bi-filter-chip${showAllDepartments ? " active" : ""}`} onClick={() => { setShowAllDepartments((current) => !current); setPage(1); }}>{showAllDepartments ? "Tous territoires" : data.departments.find((item) => item.id === settings.departmentId)?.name ?? "National"}</button>
          <span className="bi-table-page-size">{settings.rowsPerPage} lignes / page</span>
        </div>
        <div className="bi-data-table-scroll"><table className="bi-data-table"><thead><tr><th>INDICATEUR</th><th>ANNÉE</th><th>TERRITOIRE</th><th>VALEUR</th><th>UNITÉ</th><th>PROVENANCE</th><th>MISE À JOUR</th></tr></thead><tbody>
          {pageRows.map(({ row, indicator, department }) => <RawRow key={row.id} row={row} indicator={indicator} territory={department?.name ?? "National · Bénin"} />)}
        </tbody></table>{!pageRows.length && <div className="bi-table-empty">Aucune observation ne correspond aux filtres. Essayez d’élargir la période ou le territoire.</div>}</div>
        <footer className="bi-table-footer"><span>Affichage <strong>{start}–{Math.min(currentPage * settings.rowsPerPage, filtered.length)}</strong> sur <strong>{filtered.length.toLocaleString("fr-FR")}</strong></span><div className="bi-pagination"><button type="button" disabled={currentPage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} aria-label="Page précédente"><ChevronLeft size={15} /></button><span>Page <strong>{currentPage}</strong> / {pageCount}</span><button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} aria-label="Page suivante"><ChevronRight size={15} /></button></div></footer>
      </section>
    </div>
  );
}

function RawRow({ row, indicator, territory }: { row: ObservationRecord; indicator: ReturnType<typeof useBIData>["data"]["indicators"][number]; territory: string }) {
  return <tr><td><div className="bi-table-indicator"><span><strong>{indicator.name}</strong><small>{indicator.code}</small></span></div></td><td>{row.year}</td><td>{territory}</td><td className="numeric"><strong>{formatValue(row.value, indicator)}</strong></td><td>{indicator.unit}</td><td>{row.isManual ? <span className="bi-manual-badge">Saisie manuelle</span> : <span className="bi-synthetic-badge-small">Synthétique</span>}</td><td>{new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(row.createdAt))}</td></tr>;
}

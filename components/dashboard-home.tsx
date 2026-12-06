"use client";

import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ArrowUpRight as ArrowRight,
  BarChart3,
  CircleDollarSign,
  Clock3,
  Database,
  HeartPulse,
  MapPinned,
  PlugZap,
  UsersRound,
} from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import { RegionDonut, RankingBars, Sparkline, TrendChart } from "@/components/bi-charts";
import { formatCompactValue, formatValue, getObservation, getSeries } from "@/lib/bi-format";
import type { IndicatorRecord, ObservationRecord } from "@/lib/bi-types";

const KPI_CODES = ["POP_TOT", "GDP_PC", "GDP_GROWTH", "POVERTY", "ELECTRICITY_ACCESS", "LIFE_EXPECTANCY"];
const KPI_ICONS = [UsersRound, CircleDollarSign, Activity, BarChart3, PlugZap, HeartPulse];
const KPI_COLORS = ["green", "gold", "blue", "red", "teal", "forest"];

function changeBetween(current: number | undefined, previous: number | undefined) {
  if (current === undefined || previous === undefined || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function statusLabel(status: string): string {
  if (status === "success") return "Terminé";
  if (status === "partial") return "Partiel";
  if (status === "running") return "En cours";
  return "Échec";
}

function dateLabel(value: string | null): string {
  if (!value) return "Sans historique";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date inconnue" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function KPI({ indicator, observations, departmentId, year, color, Icon, sparklinesEnabled }: {
  indicator: IndicatorRecord;
  observations: ObservationRecord[];
  departmentId: number | null;
  year: number;
  color: string;
  Icon: typeof Activity;
  sparklinesEnabled: boolean;
}) {
  const latest = getObservation(observations, indicator.id, year, departmentId);
  const previous = getObservation(observations, indicator.id, year - 1, departmentId);
  const change = changeBetween(latest?.value, previous?.value);
  const series = getSeries(observations, indicator.id, departmentId, Array.from({ length: Math.max(1, year - 2014) }, (_, index) => 2015 + index));
  return (
    <article className={`bi-kpi-card ${color}`}>
      <div className="bi-kpi-top"><span className="bi-kpi-icon"><Icon size={16} /></span><span className="bi-kpi-year">{latest ? year : "—"}</span></div>
      <div className="bi-kpi-value">{latest ? formatCompactValue(latest.value, indicator) : "—"}</div>
      <div className="bi-kpi-name">{indicator.name}</div>
      <div className="bi-kpi-bottom">
        <span className={`bi-kpi-change${change === null ? " neutral" : change >= 0 ? " positive" : " negative"}`}>
          {change !== null && (change >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />)}
          {change === null ? "Série disponible" : `${change >= 0 ? "+" : "−"}${Math.abs(change).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`}
        </span>
        {sparklinesEnabled && <Sparkline values={series.map((point) => point.value)} />}
      </div>
    </article>
  );
}

function AutomaticInsight({ indicator, observations, departments, departmentId, year }: {
  indicator: IndicatorRecord;
  observations: ObservationRecord[];
  departments: ReturnType<typeof useBIData>["data"]["departments"];
  departmentId: number | null;
  year: number;
}) {
  const national = getObservation(observations, indicator.id, year, null)?.value;
  const previous = year > 2015 ? getObservation(observations, indicator.id, year - 1, null)?.value : undefined;
  const selected = departments.find((department) => department.id === departmentId);
  const departmentValues = departments.flatMap((department) => {
    const row = getObservation(observations, indicator.id, year, department.id);
    return row ? [{ department, value: row.value }] : [];
  }).sort((left, right) => right.value - left.value);

  if (selected) {
    const local = getObservation(observations, indicator.id, year, selected.id)?.value;
    const difference = local !== undefined && national !== undefined ? local - national : null;
    const relative = local !== undefined && national ? ((local - national) / Math.abs(national)) * 100 : null;
    return (
      <div className="bi-insight-copy">
        <span className="bi-insight-kicker">{selected.name.toLocaleUpperCase("fr")} · COMPARAISON NATIONALE</span>
        <strong>{difference === null ? "Série indisponible" : `${difference >= 0 ? "+" : "−"}${formatValue(Math.abs(difference), indicator)} vs Bénin`}</strong>
        <p>{relative === null ? "Pas assez de valeurs pour calculer un écart." : `${Math.abs(relative).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % ${relative >= 0 ? "au-dessus" : "en dessous"} du niveau national pour ${year}.`}</p>
      </div>
    );
  }

  const change = changeBetween(national, previous);
  return (
    <div className="bi-insight-copy">
      <span className="bi-insight-kicker">NATIONAL · ÉVOLUTION ANNUELLE</span>
      <strong>{change === null ? "Série nationale disponible" : `${change >= 0 ? "+" : "−"}${Math.abs(change).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % en ${year}`}</strong>
      <p>{departmentValues.length >= 2 ? `${departmentValues[0].department.name} affiche le niveau le plus élevé (${formatCompactValue(departmentValues[0].value, indicator)}), devant ${departmentValues.at(-1)?.department.name} (${formatCompactValue(departmentValues.at(-1)!.value, indicator)}).` : "Les comparaisons territoriales apparaîtront avec les valeurs disponibles."}</p>
    </div>
  );
}

export function DashboardHome() {
  const { data, settings, updateSettings } = useBIData();
  const observations = settings.showManual ? data.observations : data.observations.filter((row) => !row.isManual);
  const selectedIndicator = data.indicators.find((indicator) => indicator.code === settings.indicatorCode) ?? data.indicators[1];
  const department = data.departments.find((item) => item.id === settings.departmentId);
  const kpis = KPI_CODES.flatMap((code, index) => {
    const indicator = data.indicators.find((item) => item.code === code);
    return indicator ? [{ indicator, index }] : [];
  });
  const ranking = selectedIndicator ? data.departments.flatMap((item) => {
    const value = getObservation(observations, selectedIndicator.id, settings.year, item.id)?.value;
    return value === undefined ? [] : [{ department: item, value }];
  }) : [];
  const latestRun = [...data.etlRuns].sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0];
  const focusSeries = selectedIndicator ? getSeries(observations, selectedIndicator.id, settings.departmentId, Array.from({ length: Math.max(1, settings.year - 2014) }, (_, index) => 2015 + index)) : [];

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro">
        <div>
          <div className="bi-eyebrow"><i /> TABLEAU DE BORD NATIONAL <span className="bi-demo-chip">SYNTHÉTIQUE</span></div>
          <h1>Le Bénin, <em>en perspective.</em></h1>
          <p>Un regard transversal sur les indicateurs socio-économiques et les dynamiques territoriales, dans un environnement de démonstration transparent.</p>
        </div>
        <div className="bi-intro-stamp"><span><MapPinned size={16} /></span><div><small>PORTÉE TERRITORIALE</small><strong>{department?.name ?? "République du Bénin"}</strong><small>{department ? `Chef-lieu · ${department.capital}` : "12 départements · 77 communes"}</small></div></div>
      </section>

      <div className="bi-synthetic-notice" role="note"><Database size={15} /><span><strong>Jeu de démonstration synthétique.</strong> Les observations, les sources et l’historique affichés servent à tester l’interface ; ce ne sont pas des statistiques officielles du Bénin.</span><Link href="/sources">En savoir plus <ArrowRight size={13} /></Link></div>

      <section className="bi-kpi-grid" aria-label="Six indicateurs clés">
        {kpis.map(({ indicator, index }) => <KPI key={indicator.code} indicator={indicator} observations={observations} departmentId={settings.departmentId} year={settings.year} color={KPI_COLORS[index]} Icon={KPI_ICONS[index]} sparklinesEnabled={settings.sparklines} />)}
      </section>

      <section className="bi-content-grid bi-content-grid-main">
        <article className="bi-panel bi-trend-panel">
          <header className="bi-panel-heading">
            <div><div className="bi-eyebrow"><i /> SÉRIE TEMPORELLE</div><h2>Évolution des indicateurs</h2><p>Une lecture annuelle du jeu synthétique, de 2015 à {settings.year}.</p></div>
            <label className="bi-chart-indicator-select"><span>Indicateur</span><select value={settings.indicatorCode} onChange={(event) => updateSettings({ indicatorCode: event.target.value })} aria-label="Indicateur du graphique">
              {data.indicators.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select></label>
          </header>
          {selectedIndicator && <TrendChart observations={observations} indicator={selectedIndicator} departmentId={settings.departmentId} departmentName={department?.name ?? "Bénin"} year={settings.year} compareNational={settings.compareNational} chartGrid={settings.chartGrid} />}
          <div className="bi-chart-card-footer"><span><i /> Source synthétique · unité : {selectedIndicator?.unit}</span><Link href="/indicators">Explorer les séries <ArrowRight size={13} /></Link></div>
        </article>

        <article className="bi-panel bi-insight-panel">
          <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="gold" /> LECTURE AUTOMATIQUE</div><h2>À retenir</h2></div><span className="bi-heading-icon"><Activity size={16} /></span></header>
          {selectedIndicator && <AutomaticInsight indicator={selectedIndicator} observations={observations} departments={data.departments} departmentId={settings.departmentId} year={settings.year} />}
          <div className="bi-insight-metrics">
            <div><span>Année d’analyse</span><strong>{settings.year}</strong></div>
            <div><span>Séries comparées</span><strong>{settings.departmentId !== null && settings.compareNational ? "Département + national" : "1 série"}</strong></div>
          </div>
          <Link className="bi-panel-link" href="/analysis">Ouvrir l’analyse statistique <ArrowRight size={13} /></Link>
        </article>
      </section>

      <section className="bi-content-grid bi-content-grid-lower">
        <article className="bi-panel bi-region-panel">
          <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="gold" /> RÉPARTITION GÉOGRAPHIQUE</div><h2>Poids démographique</h2><p>Répartition illustrative par grande zone.</p></div><span className="bi-heading-icon"><UsersRound size={16} /></span></header>
          <RegionDonut departments={data.departments} observations={observations} populationIndicator={data.indicators.find((item) => item.code === "POP_TOT")} year={settings.year} selectedDepartmentId={settings.departmentId} />
          <Link className="bi-panel-link" href="/territories">Explorer la carte des départements <ArrowRight size={13} /></Link>
        </article>

        <article className="bi-panel bi-ranking-panel">
          <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i /> CLASSEMENT DÉPARTEMENTAL</div><h2>{selectedIndicator?.name ?? "Indicateur"}</h2><p>Valeur synthétique · {settings.year}</p></div><span className="bi-heading-icon"><BarChart3 size={16} /></span></header>
          {selectedIndicator && <RankingBars rows={ranking} indicator={selectedIndicator} maxRows={6} onSelect={(item) => updateSettings({ departmentId: item.id })} />}
          <Link className="bi-panel-link" href="/territories">Comparer les 12 départements <ArrowRight size={13} /></Link>
        </article>

        <article className="bi-panel bi-activity-panel">
          <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="blue" /> OBSERVABILITÉ</div><h2>Activité des données</h2><p>Dernière exécution enregistrée.</p></div><span className="bi-heading-icon"><Clock3 size={16} /></span></header>
          {latestRun ? (
            <div className="bi-latest-run-card">
              <div className="bi-run-card-top"><span className={`bi-run-status ${latestRun.status}`}>{statusLabel(latestRun.status)}</span><span>#{latestRun.id}</span></div>
              <strong>{latestRun.name}</strong><span className="bi-run-date">{dateLabel(latestRun.finishedAt ?? latestRun.startedAt)}</span>
              <div className="bi-run-counters"><span><strong>{latestRun.rowsLoaded.toLocaleString("fr-FR")}</strong><small>chargées</small></span><span><strong>{latestRun.rowsRejected.toLocaleString("fr-FR")}</strong><small>rejetées</small></span><span><strong>{(latestRun.durationMs / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s</strong><small>durée</small></span></div>
            </div>
          ) : <p className="bi-empty-note">Aucune exécution disponible.</p>}
          <Link className="bi-panel-link" href="/pipeline">Historique ETL complet <ArrowRight size={13} /></Link>
        </article>
      </section>

      <footer className="bi-data-footnote"><Database size={14} /><span>Les 1 950 observations du prototype sont déterministes et synthétiques. Les données réelles ne seront affichées qu’après configuration d’adaptateurs et de sources vérifiées.</span><span>{focusSeries.length} points dans la série active</span></footer>
    </div>
  );
}

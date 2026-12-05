"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Database,
  Globe2,
  HeartPulse,
  Info,
  PlugZap,
  TrendingUp,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { BeninMap } from "@/components/benin-map";
import { IndicatorChart } from "@/components/indicator-chart";
import { useDashboardData } from "@/components/data-provider";
import { formatIndicatorValue, getIndicator, type IndicatorCode } from "@/lib/indicators";
import type { Observation } from "@/lib/types";

interface StatCardConfig {
  code: IndicatorCode;
  icon: LucideIcon;
  accent: string;
  note: string;
}

const STAT_CARDS: StatCardConfig[] = [
  { code: "SP.POP.TOTL", icon: UsersRound, accent: "green", note: "habitants" },
  { code: "NY.GDP.MKTP.CD", icon: CircleDollarSign, accent: "gold", note: "USD courants" },
  { code: "NY.GDP.MKTP.KD.ZG", icon: TrendingUp, accent: "blue", note: "croissance annuelle" },
  { code: "EG.ELC.ACCS.ZS", icon: PlugZap, accent: "plum", note: "de la population" },
  { code: "SP.DYN.LE00.IN", icon: HeartPulse, accent: "rose", note: "à la naissance" },
];

function newestFirst(observations: Observation[], code: IndicatorCode) {
  return observations
    .filter((item) => item.code === code)
    .sort((left, right) => right.year - left.year);
}

function getYearlyChange(observations: Observation[], code: IndicatorCode): {
  label: string;
  year: number | null;
  direction: "up" | "down" | "flat" | "none";
} {
  const series = newestFirst(observations, code);
  if (series.length < 2) return { label: "Série en construction", year: null, direction: "none" };

  const [latest, previous] = series;
  const indicator = getIndicator(code);
  if (!indicator) return { label: "", year: previous.year, direction: "none" };

  if (indicator.format === "percent" || indicator.format === "years") {
    const difference = latest.value - previous.value;
    const prefix = difference > 0 ? "+" : "";
    const formatted = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(difference);
    return {
      label: `${prefix}${formatted} ${indicator.format === "percent" ? "pt" : "ans"} vs ${previous.year}`,
      year: latest.year,
      direction: difference > 0 ? "up" : difference < 0 ? "down" : "flat",
    };
  }

  const percent = previous.value === 0 ? 0 : ((latest.value - previous.value) / Math.abs(previous.value)) * 100;
  const formatted = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(Math.abs(percent));
  return {
    label: `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${formatted} % vs ${previous.year}`,
    year: latest.year,
    direction: percent > 0 ? "up" : percent < 0 ? "down" : "flat",
  };
}

function StatCard({ config, observations }: { config: StatCardConfig; observations: Observation[] }) {
  const indicator = getIndicator(config.code);
  if (!indicator) return null;
  const latest = newestFirst(observations, config.code)[0];
  const change = getYearlyChange(observations, config.code);
  const Icon = config.icon;

  return (
    <article className={`stat-card accent-${config.accent}`}>
      <div className="stat-card-top">
        <span className="stat-icon"><Icon size={17} strokeWidth={1.9} /></span>
        <span className="stat-year">{latest ? `MILLÉSIME ${latest.year}` : "PAS DE DONNÉE"}</span>
      </div>
      <div className="stat-value">{formatIndicatorValue(latest?.value, indicator, true)}</div>
      <div className="stat-label">{indicator.shortLabel}</div>
      <div className="stat-card-bottom">
        <span className={`stat-change ${change.direction}`}>
          {change.direction === "up" ? <ArrowUpRight size={13} /> : change.direction === "down" ? <ArrowDownRight size={13} /> : null}
          {change.label}
        </span>
        <span className="stat-note">{config.note}</span>
      </div>
    </article>
  );
}

function prettyDate(value: string | null): string {
  if (!value) return "Non publiée";
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

export function OverviewPage() {
  const { data } = useDashboardData();
  const newestObservation = [...data.observations].sort((left, right) => right.year - left.year)[0];
  const latestCount = new Set(data.observations.map((item) => item.code)).size;

  return (
    <div className="page-stack">
      <section className="page-intro dashboard-intro">
        <div className="intro-copy">
          <div className="eyebrow-row"><span className="eyebrow-dot" /> PORTRAIT NATIONAL</div>
          <h1>Le Bénin, en <span>chiffres.</span></h1>
          <p>Des indicateurs publics, des sources traçables et une lecture claire pour mieux comprendre les dynamiques du pays.</p>
        </div>
        <div className="intro-meta-card">
          <div className="intro-meta-icon"><CalendarDays size={17} /></div>
          <div>
            <span>Dernière mise à jour de la source</span>
            <strong>{prettyDate(data.sourceUpdatedAt)}</strong>
          </div>
          <span className="intro-meta-status"><span className="status-pulse" /></span>
        </div>
      </section>

      {data.mode === "snapshot" && (
        <div className="data-notice snapshot-notice" role="status">
          <Info size={17} />
          <div>
            <strong>Instantané de secours affiché</strong>
            <span>La source distante est momentanément indisponible. Les chiffres proviennent du dernier instantané Banque mondiale embarqué (publication source : {prettyDate(data.sourceUpdatedAt)}).</span>
          </div>
        </div>
      )}
      {data.mode === "database" && (
        <div className="data-notice cache-notice" role="status">
          <DatabaseIcon />
          <div>
            <strong>Copie Supabase affichée</strong>
            <span>La source en direct n’a pas répondu. Les dernières observations importées sont conservées.</span>
          </div>
        </div>
      )}

      <section className="stats-grid" aria-label="Indicateurs clés">
        {STAT_CARDS.map((config) => <StatCard key={config.code} config={config} observations={data.observations} />)}
      </section>

      <section className="dashboard-main-grid">
        <IndicatorChart />
        <aside className="panel quality-panel">
          <div className="panel-heading compact-heading">
            <div>
              <div className="eyebrow-row"><span className="eyebrow-dot gold-dot" /> QUALITÉ DES DONNÉES</div>
              <h2>À retenir</h2>
            </div>
            <span className="verified-mark"><CheckCircle2 size={16} /></span>
          </div>
          <div className="quality-hero">
            <span className="quality-kicker">COUVERTURE CONNECTÉE</span>
            <strong>{latestCount}<span> / 8</span></strong>
            <p>séries nationales intégrées depuis l’API Banque mondiale.</p>
            <div className="quality-progress"><span style={{ width: `${Math.max(0, Math.min(100, latestCount / 8 * 100))}%` }} /></div>
          </div>
          <div className="quality-list">
            <div className="quality-row">
              <span className="quality-row-icon"><Globe2 size={15} /></span>
              <div><span>Zone couverte</span><strong>Bénin · niveau national</strong></div>
              <span className="quality-check">✓</span>
            </div>
            <div className="quality-row">
              <span className="quality-row-icon"><Clock3 size={15} /></span>
              <div><span>Année la plus récente</span><strong>{newestObservation?.year ?? "—"}</strong></div>
              <span className="quality-check">✓</span>
            </div>
            <div className="quality-row">
              <span className="quality-row-icon"><Database size={15} /></span>
              <div><span>Observations valides</span><strong>{data.recordCount.toLocaleString("fr-FR")}</strong></div>
              <span className="quality-check">✓</span>
            </div>
          </div>
          <div className="quality-footnote"><Info size={13} /> Les valeurs manquantes ne sont ni interpolées ni extrapolées.</div>
        </aside>
      </section>

      <section className="dashboard-secondary-grid">
        <div className="panel map-preview-panel">
          <div className="panel-heading map-preview-heading">
            <div>
              <div className="eyebrow-row"><span className="eyebrow-dot" /> REPÈRES GÉOGRAPHIQUES</div>
              <h2>Le territoire</h2>
              <p className="panel-subtitle">12 départements · sélectionnez une zone</p>
            </div>
            <a className="text-link" href="/territories">Explorer la carte <ArrowUpRight size={15} /></a>
          </div>
          <BeninMap compact />
          <div className="map-preview-note"><Info size={13} /> Les indicateurs reliés sont nationaux, pas départementaux.</div>
        </div>

        <div className="panel insight-panel">
          <div className="panel-heading compact-heading">
            <div>
              <div className="eyebrow-row"><span className="eyebrow-dot blue-dot" /> REPÈRES RÉCENTS</div>
              <h2>Lecture des séries</h2>
            </div>
            <span className="insight-decoration"><TrendingUp size={17} /></span>
          </div>
          <div className="insight-list">
            <InsightRow code="NY.GDP.MKTP.KD.ZG" observations={data.observations} description="Croissance annuelle du PIB en volume." />
            <InsightRow code="EG.ELC.ACCS.ZS" observations={data.observations} description="Part de la population ayant accès à l'électricité." />
            <InsightRow code="IT.NET.USER.ZS" observations={data.observations} description="Part de la population qui utilise Internet." />
          </div>
          <div className="source-callout">
            <div className="source-callout-icon"><Globe2 size={16} /></div>
            <div>
              <strong>Source principale</strong>
              <span>Banque mondiale · API Indicators V2</span>
            </div>
            <span className="source-live-dot" aria-label="Source configurée" />
          </div>
          <div className="insight-foot"><Info size={13} /> Les millésimes diffèrent selon la fréquence de publication de chaque série.</div>
        </div>
      </section>

      <section className="data-integrity-strip">
        <div className="integrity-icon"><CheckCircle2 size={17} /></div>
        <div><strong>Des données, pas des suppositions.</strong><span>Les chiffres régionaux absents des sources sont signalés comme tels. Les séries originales restent consultables et exportables.</span></div>
        <span className="integrity-count">{data.recordCount} observations</span>
      </section>
    </div>
  );
}

function DatabaseIcon() {
  return <Database size={17} />;
}

function InsightRow({
  code,
  observations,
  description,
}: {
  code: IndicatorCode;
  observations: Observation[];
  description: string;
}) {
  const indicator = getIndicator(code);
  const latest = newestFirst(observations, code)[0];
  if (!indicator) return null;
  return (
    <div className="insight-row">
      <div className="insight-row-main">
        <span className="insight-dot" style={{ background: indicator.color }} />
        <div><strong>{indicator.shortLabel}</strong><span>{description}</span></div>
      </div>
      <div className="insight-row-value">
        <strong>{formatIndicatorValue(latest?.value, indicator, true)}</strong>
        <span>{latest ? latest.year : "—"}</span>
      </div>
    </div>
  );
}

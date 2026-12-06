"use client";

import { useMemo, useRef, useState } from "react";
import { useBIData } from "@/components/bi-provider";
import { ArrowDownToLine, Check, ChevronDown, Clock3, Database, KeyRound, Play, RefreshCw, ShieldAlert, Workflow } from "lucide-react";
import type { EtlLogEntry } from "@/lib/bi-schema";
import type { EtlRunRecord } from "@/lib/bi-types";

interface RunStats {
  rowsExtracted: number;
  rowsCleaned: number;
  rowsRejected: number;
  rowsLoaded: number;
  durationMs: number;
}

interface LiveEvent {
  type: "log" | "complete" | "error";
  currentStep?: number;
  entry?: EtlLogEntry;
  run?: EtlRunRecord;
  runId?: number;
  message?: string;
  stats?: RunStats;
}

const STAGES = [
  { title: "Extraction", description: "Sources & connecteurs", key: "extraction" },
  { title: "Nettoyage", description: "Contrôles & déduplication", key: "nettoyage" },
  { title: "Transformation", description: "Unités & imputations", key: "transformation" },
  { title: "Chargement", description: "PostgreSQL & historisation", key: "chargement" },
] as const;

const INITIAL_STATS: RunStats = { rowsExtracted: 0, rowsCleaned: 0, rowsRejected: 0, rowsLoaded: 0, durationMs: 0 };

function formatDuration(milliseconds: number) {
  return milliseconds >= 60_000
    ? `${Math.floor(milliseconds / 60_000)} min ${Math.round((milliseconds % 60_000) / 1_000)} s`
    : `${(milliseconds / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
}

function dateTime(value: string | null) {
  if (!value) return "En cours";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date inconnue" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function statusTitle(status: EtlRunRecord["status"]) {
  return status === "success" ? "Réussi" : status === "partial" ? "Partiel" : status === "running" ? "En cours" : "Échec";
}

function triggerTitle(trigger: EtlRunRecord["triggerType"]) {
  return trigger === "manual" ? "Manuel" : trigger === "cron" ? "Planifié" : "Initialisation";
}

export function PipelineConsole() {
  const { data, refreshData, isRefreshing } = useBIData();
  const [token, setToken] = useState("");
  const [running, setRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [liveLog, setLiveLog] = useState<EtlLogEntry[]>([]);
  const [stats, setStats] = useState(INITIAL_STATS);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTime = useRef<number | null>(null);

  const runs = useMemo(() => [...data.etlRuns].sort((left, right) => right.startedAt.localeCompare(left.startedAt)), [data.etlRuns]);
  const latest = runs[0];

  const runPipeline = async () => {
    if (running || data.databaseStatus !== "connected") return;
    setError(null);
    setNotice(null);
    setLiveLog([]);
    setStats(INITIAL_STATS);
    setCurrentStep(0);
    setRunning(true);
    const began = Date.now();
    startTime.current = began;
    const interval = window.setInterval(() => setElapsedMs(Date.now() - began), 250);

    try {
      const headers: Record<string, string> = { Accept: "text/event-stream" };
      if (token.trim()) headers.Authorization = `Bearer ${token.trim()}`;
      const response = await fetch("/api/etl", { method: "POST", headers, cache: "no-store" });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(payload?.error ?? `La requête ETL a échoué (HTTP ${response.status}).`);
      }
      if (!response.body) throw new Error("Le flux de progression n’est pas disponible.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completedRun: EtlRunRecord | null = null;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const line = frame.split("\n").find((entry) => entry.startsWith("data: "));
          if (!line) continue;
          let event: LiveEvent;
          try { event = JSON.parse(line.slice(6)) as LiveEvent; } catch { continue; }
          if (event.type === "log" && event.entry) {
            if (typeof event.currentStep === "number") setCurrentStep(event.currentStep);
            setLiveLog((current) => [...current, event.entry!]);
            if (event.stats) setStats(event.stats);
          } else if (event.type === "complete" && event.run) {
            completedRun = event.run;
            setCurrentStep(4);
            setStats({ rowsExtracted: event.run.rowsExtracted, rowsCleaned: event.run.rowsCleaned, rowsRejected: event.run.rowsRejected, rowsLoaded: event.run.rowsLoaded, durationMs: event.run.durationMs });
          } else if (event.type === "error") {
            if (event.entry) setLiveLog((current) => [...current, event.entry!]);
            throw new Error(event.message ?? "Le pipeline a rencontré une erreur.");
          }
        }
      }
      if (!completedRun) throw new Error("Le flux s’est interrompu avant la confirmation finale.");
      setNotice(`Exécution #${completedRun.id} terminée : ${completedRun.rowsLoaded.toLocaleString("fr-FR")} observations chargées.`);
      await refreshData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impossible d’exécuter le pipeline.");
    } finally {
      window.clearInterval(interval);
      if (startTime.current) setElapsedMs(Date.now() - startTime.current);
      setRunning(false);
      startTime.current = null;
    }
  };

  const exportHistory = () => {
    const rows = [
      ["execution", "nom", "statut", "type", "demarre_le", "termine_le", "extraites", "nettoyees", "rejetees", "chargees", "duree_ms"].map(csvCell).join(";"),
      ...runs.map((run) => [run.id, run.name, run.status, run.triggerType, run.startedAt, run.finishedAt ?? "", run.rowsExtracted, run.rowsCleaned, run.rowsRejected, run.rowsLoaded, run.durationMs].map(csvCell).join(";")),
    ];
    const blob = new Blob([`\uFEFF${rows.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "benin-data-hub-historique-etl.csv"; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro"><div><div className="bi-eyebrow"><i /> ORCHESTRATION & QUALITÉ <span className="bi-demo-chip">ETL TRAÇABLE</span></div><h1>Le pipeline <em>en clair.</em></h1><p>Suivez chaque étape, inspectez les règles de qualité et conservez un historique des exécutions dans PostgreSQL.</p></div><button className="bi-primary-button" type="button" onClick={runPipeline} disabled={running || data.databaseStatus !== "connected"}><Play size={14} fill="currentColor" />{running ? "Exécution en cours…" : "Lancer le pipeline"}</button></section>

      <div className="bi-pipeline-banner"><span className="bi-pipeline-banner-icon"><Workflow size={18} /></span><div><strong>Extraction → Nettoyage → Transformation → Chargement</strong><p>Le connecteur est en mode démonstration. Les lignes extraites sont synthétiques ; l’exécution permet de tester la traçabilité et le chargement Postgres.</p></div><span className={`bi-database-state ${data.databaseStatus}`}><i />{data.databaseStatus === "connected" ? "PostgreSQL prêt" : data.databaseStatus === "unavailable" ? "Base indisponible" : "DATABASE_URL manquant"}</span></div>

      <section className="bi-pipeline-flow" aria-label="Étapes du pipeline">
        {STAGES.map((stage, index) => {
          const active = running && currentStep === index;
          const complete = running ? index < currentStep : false;
          return <article key={stage.key} className={`bi-pipeline-step${active ? " active" : ""}${complete ? " complete" : ""}${!running && latest?.status === "success" ? " historical-complete" : ""}`}><span className="bi-step-number">{complete || (!running && latest?.status === "success") ? <Check size={16} /> : `0${index + 1}`}</span><div><small>ÉTAPE {index + 1}</small><strong>{stage.title}</strong><span>{stage.description}</span></div>{active && <span className="bi-step-pulse" />}</article>;
        })}
      </section>

      <section className="bi-content-grid bi-pipeline-workspace">
        <article className="bi-panel bi-pipeline-live-panel">
          <header className="bi-panel-heading"><div><div className="bi-eyebrow"><i className={running ? "blue" : ""} /> {running ? "EN COURS" : "EXÉCUTION ET JOURNAL"}</div><h2>{running ? "Progression en direct" : "Journal de pipeline"}</h2><p>{running ? "Les événements SSE apparaissent au fil des étapes." : "Lancez une synchronisation pour créer un journal détaillé."}</p></div><span className="bi-live-elapsed"><Clock3 size={14} /> {formatDuration(running ? elapsedMs : stats.durationMs)}</span></header>
          <div className="bi-live-log" aria-live="polite" aria-relevant="additions">
            {liveLog.length ? liveLog.map((entry) => <LogEntry key={entry.id} entry={entry} />) : <div className="bi-log-placeholder"><Workflow size={18} /><span>Les journaux d’exécution s’afficheront ici.</span><small>Extraction · nettoyage · transformation · chargement</small></div>}
            {running && <div className="bi-log-typing"><i /><i /><i /><span>Traitement de l’étape {currentStep + 1}…</span></div>}
          </div>
          {error && <div className="bi-form-message error" role="alert"><ShieldAlert size={14} />{error}</div>}
          {notice && <div className="bi-form-message success" role="status"><Check size={14} />{notice}</div>}
          {!data.databaseStatus.includes("connected") && <div className="bi-etl-database-warning"><Database size={15} /> Configurez <code>DATABASE_URL</code> puis exécutez les migrations avant de lancer une synchronisation.</div>}
          <div className="bi-etl-token-row"><label><KeyRound size={14} /><input type="password" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off" placeholder="ETL_ADMIN_TOKEN (si requis en production)" aria-label="Jeton d’administration ETL" /></label><span>Non enregistré dans le navigateur</span></div>
          <button className="bi-primary-button full" type="button" onClick={runPipeline} disabled={running || data.databaseStatus !== "connected"}><Play size={14} fill="currentColor" />{running ? "Pipeline en cours" : "Démarrer une exécution"}</button>
        </article>

        <article className="bi-panel bi-pipeline-stats-panel">
          <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="gold" /> COMPTEURS</div><h2>{running ? "Exécution active" : "Dernier run"}</h2></div><span className="bi-heading-icon"><Database size={16} /></span></header>
          <div className="bi-etl-big-counters"><div><span>Lignes extraites</span><strong>{stats.rowsExtracted.toLocaleString("fr-FR")}</strong></div><div><span>Après nettoyage</span><strong>{stats.rowsCleaned.toLocaleString("fr-FR")}</strong></div><div><span>Rejetées / anomalies</span><strong className={stats.rowsRejected ? "warning-text" : ""}>{stats.rowsRejected.toLocaleString("fr-FR")}</strong></div><div><span>Chargées</span><strong>{stats.rowsLoaded.toLocaleString("fr-FR")}</strong></div></div>
          <div className="bi-etl-duration"><span><Clock3 size={14} /> Durée écoulée</span><strong>{formatDuration(running ? elapsedMs : stats.durationMs)}</strong></div>
          <div className="bi-etl-rules"><strong>Règles de qualité appliquées</strong><ul><li>Clé naturelle indicateur · département · année</li><li>Contrôle d’années et de plages aberrantes</li><li>Imputation par médiane départementale</li><li>Normalisation des unités du catalogue</li><li>Résolution de 77 communes vers 12 départements</li><li>Conservation prioritaire des saisies manuelles</li></ul></div>
        </article>
      </section>

      <section className="bi-panel bi-etl-history-panel"><header className="bi-panel-heading bi-table-heading"><div><div className="bi-eyebrow"><i /> HISTORIQUE PERSISTANT</div><h2>Exécutions ETL</h2><p>{runs.length} runs · données initiales et résultats du pipeline.</p></div><div className="bi-table-heading-actions"><button className="bi-secondary-button small" type="button" onClick={() => void refreshData()} disabled={isRefreshing}><RefreshCw size={13} /> Actualiser</button><button className="bi-secondary-button small" type="button" onClick={exportHistory} disabled={!runs.length}><ArrowDownToLine size={13} /> Exporter</button></div></header>
        <div className="bi-run-history-list">
          {runs.map((run) => <details key={run.id} className="bi-run-history-item"><summary><span className={`bi-run-history-status ${run.status}`}><i />{statusTitle(run.status)}</span><span className="bi-run-history-main"><strong>{run.name}</strong><small>{dateTime(run.startedAt)} · {triggerTitle(run.triggerType)}</small></span><span className="bi-run-history-count"><strong>{run.rowsLoaded.toLocaleString("fr-FR")}</strong><small>chargées</small></span><span className="bi-run-history-count rejected"><strong>{run.rowsRejected.toLocaleString("fr-FR")}</strong><small>rejetées</small></span><span className="bi-run-history-duration">{formatDuration(run.durationMs)}</span><ChevronDown size={15} /></summary><div className="bi-run-history-detail"><div className="bi-run-detail-stats"><span>Extraites <strong>{run.rowsExtracted.toLocaleString("fr-FR")}</strong></span><span>Nettoyées <strong>{run.rowsCleaned.toLocaleString("fr-FR")}</strong></span><span>Chargées <strong>{run.rowsLoaded.toLocaleString("fr-FR")}</strong></span><span>Déclencheur <strong>{triggerTitle(run.triggerType)}</strong></span></div><div className="bi-history-log">{run.log.map((entry) => <LogEntry key={entry.id} entry={entry} />)}</div></div></details>)}
          {!runs.length && <div className="bi-table-empty">Aucun historique de pipeline disponible.</div>}
        </div>
      </section>
    </div>
  );
}

function csvCell(value: string | number): string { return `"${String(value).replaceAll('"', '""')}"`; }

function LogEntry({ entry }: { entry: EtlLogEntry }) {
  const label = entry.stage === "systeme" ? "Système" : entry.stage.charAt(0).toLocaleUpperCase("fr") + entry.stage.slice(1);
  return <div className={`bi-log-entry ${entry.level}`}><span className="bi-log-dot" /><time dateTime={entry.at}>{new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(entry.at))}</time><strong>{label}</strong><p>{entry.message}</p></div>;
}

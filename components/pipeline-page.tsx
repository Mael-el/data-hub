"use client";

import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock3,
  Database,
  Download,
  LockKeyhole,
  Play,
  ShieldCheck,
  Sparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useDashboardData } from "@/components/data-provider";
import type { EtlResult } from "@/lib/types";

interface PipelineStep {
  title: string;
  description: string;
  icon: LucideIcon;
}

const STEPS: PipelineStep[] = [
  { title: "Collecter", description: "API Indicators V2 · réponse JSON paginée, sans clé.", icon: Download },
  { title: "Nettoyer", description: "Codes connus, Bénin, années valides, doublons écartés.", icon: Sparkles },
  { title: "Persister", description: "Upsert idempotent dans Supabase, si configuré.", icon: Database },
  { title: "Publier", description: "API interne, graphiques et export des séries.", icon: Activity },
];

function formatDate(value: string | null | undefined): string {
  if (!value) return "Aucune exécution enregistrée";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function PipelinePage() {
  const { data, refreshData } = useDashboardData();
  const [token, setToken] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<EtlResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startPipeline = async () => {
    setIsRunning(true);
    setResult(null);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/etl", {
        method: "POST",
        headers: token ? { "x-etl-token": token } : {},
      });
      const payload = await response.json() as EtlResult | { error?: string };
      if (!response.ok || !("rowsProcessed" in payload)) {
        setErrorMessage("error" in payload && payload.error ? payload.error : "L'exécution a échoué.");
        return;
      }
      setResult(payload);
      setToken("");
      await refreshData();
    } catch {
      setErrorMessage("Connexion interrompue. Vérifiez l'état du service puis réessayez.");
    } finally {
      setIsRunning(false);
    }
  };

  const lastRun = data.latestEtlRun;
  const lastRunSucceeded = lastRun?.status === "success";

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div className="page-intro">
          <div className="eyebrow-row"><span className="eyebrow-dot" /> INGESTION & QUALITÉ</div>
          <h1>Pipeline ETL</h1>
          <p>Une collecte reproductible, des règles de qualité explicites et des exécutions traçables.</p>
        </div>
        <div className="pipeline-status-line"><span className="status-pulse" /> {data.storageConfigured ? "PERSISTANCE CONFIGURÉE" : "LECTURE PUBLIQUE ACTIVE"}</div>
      </section>

      <section className="pipeline-overview-grid">
        <div className="panel pipeline-hero">
          <div className="panel-heading">
            <div>
              <div className="eyebrow-row"><Workflow size={13} /> FLUX PRINCIPAL</div>
              <h2>Banque mondiale → Bénin Data Hub</h2>
              <p className="panel-subtitle">Rafraîchissement manuel ou quotidien via Vercel Cron.</p>
            </div>
            <span className="verified-mark"><CheckCircle2 size={16} /></span>
          </div>
          <div className="pipeline-flow">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div className="pipeline-step" key={step.title}>
                  <div className="pipeline-step-icon"><Icon size={16} /></div>
                  <span className="pipeline-step-index">ÉTAPE 0{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="panel pipeline-card">
          <div className="eyebrow-row"><Activity size={13} /> ÉTAT DES DONNÉES</div>
          <h2 className="pipeline-side-heading">Couverture du flux</h2>
          <div className="pipeline-metric"><span>Source</span><strong>World Bank API V2</strong></div>
          <div className="pipeline-metric"><span>Séries configurées</span><strong>08 indicateurs</strong></div>
          <div className="pipeline-metric"><span>Observations affichées</span><strong>{data.recordCount.toLocaleString("fr-FR")}</strong></div>
          <div className="pipeline-metric"><span>Dernière exécution ETL</span><strong>{lastRun ? formatDate(lastRun.finishedAt ?? lastRun.startedAt) : "Non journalisée"}</strong></div>
          <div className="pipeline-metric"><span>Stockage permanent</span><strong>{data.storageConfigured ? "Supabase configuré" : "À configurer"}</strong></div>
        </aside>
      </section>

      <section className="panel pipeline-action-panel">
        <div className="pipeline-action-copy">
          <div className="pipeline-action-icon"><LockKeyhole size={17} /></div>
          <div>
            <h3>Lancer une synchronisation manuelle</h3>
            <p>En production, définissez <code>ETL_ADMIN_TOKEN</code> côté serveur et saisissez le même jeton ici. Il reste uniquement en mémoire dans cette page. En local, l’exécution est ouverte pour le développement.</p>
          </div>
        </div>
        <div className="etl-token-row">
          <label className="sr-only" htmlFor="etl-token">Jeton administrateur ETL</label>
          <input
            id="etl-token"
            className="etl-token-input"
            type="password"
            value={token}
            autoComplete="off"
            placeholder="Jeton ETL (production)"
            onChange={(event) => setToken(event.target.value)}
          />
          <button className="primary-button" type="button" onClick={startPipeline} disabled={isRunning}>
            <Play size={14} /> {isRunning ? "Exécution…" : "Exécuter"}
          </button>
        </div>
      </section>

      {result && (
        <div className="etl-result" role="status">
          <strong>Collecte terminée · {result.rowsProcessed} observations contrôlées.</strong>{" "}
          {result.persistence === "supabase"
            ? `${result.rowsPersisted} observations enregistrées dans Supabase.`
            : "Aucune base Supabase n’est configurée : les données ont été vérifiées mais ne sont pas conservées après cette exécution."}
          {result.sourceUpdatedAt ? ` Mise à jour source : ${result.sourceUpdatedAt}.` : ""}
        </div>
      )}
      {errorMessage && <div className="etl-result error" role="alert">{errorMessage}</div>}

      <section className="panel panel-pad">
        <div className="panel-heading">
          <div>
            <div className="eyebrow-row"><Clock3 size={13} /> JOURNAL D’EXÉCUTION</div>
            <h2>Historique des imports</h2>
          </div>
          {lastRunSucceeded && <span className="run-status-pill"><CheckCircle2 size={12} /> Dernier import réussi</span>}
        </div>
        <div className="etl-history-wrap">
          <table className="etl-history-table">
            <thead><tr><th>STATUT</th><th>DÉMARRÉ</th><th>TERMINÉ</th><th>OBSERVATIONS</th><th>MESSAGE</th></tr></thead>
            <tbody>
              {lastRun ? (
                <tr>
                  <td><span className={lastRun.status === "failed" ? "run-status-pill failed" : "run-status-pill"}>{lastRun.status === "success" ? "Réussi" : lastRun.status === "failed" ? "Échec" : lastRun.status}</span></td>
                  <td>{formatDate(lastRun.startedAt)}</td>
                  <td>{formatDate(lastRun.finishedAt)}</td>
                  <td>{lastRun.recordsProcessed.toLocaleString("fr-FR")}</td>
                  <td>{lastRun.message ?? "Import terminé."}</td>
                </tr>
              ) : (
                <tr><td colSpan={5} className="empty-history">Aucun historique persistant. Configurez Supabase et lancez un premier import.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="data-integrity-strip">
        <div className="integrity-icon"><ShieldCheck size={16} /></div>
        <div><strong>Idempotent et auditable.</strong><span>La clé unique (pays, indicateur, année) évite les doublons. Les jetons d’accès sont vérifiés côté serveur et ne sont jamais envoyés au navigateur lors du Cron.</span></div>
      </div>
    </div>
  );
}

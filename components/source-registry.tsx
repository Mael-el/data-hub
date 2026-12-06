"use client";

import { ArrowUpRight, Database, ExternalLink, FileSpreadsheet, Info, ShieldCheck } from "lucide-react";
import { useBIData } from "@/components/bi-provider";

function dateTime(value: string | null) {
  if (!value) return "Jamais collectée";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date à vérifier" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function SourceRegistry() {
  const { data } = useBIData();
  const active = data.sources.filter((source) => source.status === "connected").length;
  const lastCollection = [...data.sources].map((source) => source.lastCollected).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro"><div><div className="bi-eyebrow"><i /> CATALOGUE & TRAÇABILITÉ <span className="bi-demo-chip">8 CONNECTEURS FICTIFS</span></div><h1>Les sources, <em>sans ambiguïté.</em></h1><p>Le registre décrit les connecteurs prévus et leurs métadonnées. Aucune source présentée ici n’alimente les valeurs synthétiques du prototype.</p></div><a className="bi-secondary-button" href="/api/health" target="_blank" rel="noreferrer"><Database size={15} /> État de l’API <ExternalLink size={12} /></a></section>

      <div className="bi-source-warning"><span><Info size={16} /></span><div><strong>Provenance des observations : démonstration uniquement.</strong><p>Les organisations nommées dans ce catalogue sont des sources réelles proposées pour de futurs adaptateurs. Les données actuellement affichées ont été générées localement de façon déterministe : elles ne sont pas issues de leurs publications et ne doivent pas leur être attribuées.</p></div></div>

      <section className="bi-source-summary-grid">
        <article><span><Database size={15} /></span><small>CONNECTEURS DÉCRITS</small><strong>{data.sources.length}</strong><p>Fiches de catalogue</p></article>
        <article><span><ShieldCheck size={15} /></span><small>SOURCES LIVE</small><strong>{active}</strong><p>Aucun adaptateur externe actif</p></article>
        <article><span><FileSpreadsheet size={15} /></span><small>OBSERVATIONS DÉMO</small><strong>{data.observations.length.toLocaleString("fr-FR")}</strong><p>Valeurs synthétiques locales</p></article>
        <article><span><Info size={15} /></span><small>COLLECTE FICTIVE</small><strong>{dateTime(lastCollection).split(" à ")[0]}</strong><p>Horodatage de démonstration</p></article>
      </section>

      <section className="bi-source-grid" aria-label="Registre des sources">
        {data.sources.map((source, index) => (
          <article className="bi-panel bi-source-card" key={source.id}>
            <div className="bi-source-card-head"><span className="bi-source-index">{String(index + 1).padStart(2, "0")}</span><span className="bi-source-status demo"><i /> Démo · non connectée</span></div>
            <div className="bi-source-title-row"><span className="bi-source-icon"><Database size={16} /></span><div><h2>{source.name}</h2><span>{source.organization}</span></div></div>
            <p className="bi-source-description">{source.description}</p>
            <div className="bi-source-meta-grid"><div><small>THÉMATIQUE</small><strong>{source.category}</strong></div><div><small>FRÉQUENCE PRÉVUE</small><strong>{source.frequency}</strong></div><div><small>FORMAT PRÉVU</small><strong>{source.format}</strong></div><div><small>FIABILITÉ CATALOGUE</small><strong>{source.reliability} % <i style={{ width: `${source.reliability}%` }} /></strong></div></div>
            <div className="bi-source-card-footer"><span>Dernière collecte fictive<strong>{dateTime(source.lastCollected)}</strong></span><span>{source.recordsCount.toLocaleString("fr-FR")} lignes indicatives</span></div>
            <a className="bi-source-link" href={source.url} target="_blank" rel="noreferrer">Visiter la source officielle <ArrowUpRight size={14} /></a>
          </article>
        ))}
      </section>

      <section className="bi-panel bi-method-panel"><div className="bi-method-icon"><ShieldCheck size={18} /></div><div><div className="bi-eyebrow"><i className="gold" /> MÉTHODOLOGIE ET ATTRIBUTION</div><h2>Des sources réelles, des chiffres fictifs.</h2><p>Les huit fiches sont des métadonnées de catalogue, et non des déclarations de collecte. La carte s’appuie sur le fichier geoBoundaries ADM1 local, dont l’attribution et les conditions de licence sont documentées ci-dessous. Avant un branchement à des données officielles, chaque adaptateur devra conserver son URL source, son millésime, ses unités et ses règles de validation.</p><div className="bi-method-links"><a href="/data/ATTRIBUTION.md" target="_blank" rel="noreferrer">Lire l’attribution géographique <ArrowUpRight size={13} /></a><a href="https://www.data.gouv.bj/apis" target="_blank" rel="noreferrer">Portail national data.gouv.bj <ArrowUpRight size={13} /></a></div></div></section>
    </div>
  );
}

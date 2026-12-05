"use client";

import { useDashboardData } from "@/components/data-provider";
import { Database, ExternalLink, Globe2, MapPinned, ShieldCheck, Waves } from "lucide-react";

export function SourcesPage() {
  const { data } = useDashboardData();
  const worldBankState = data.mode === "live"
    ? { label: "API connectée", className: "" }
    : data.mode === "database"
      ? { label: "Copie Supabase", className: "neutral" }
      : { label: "Instantané de secours", className: "pending" };

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div className="page-intro">
          <div className="eyebrow-row"><span className="eyebrow-dot" /> PROVENANCE & TRANSPARENCE</div>
          <h1>Sources de données</h1>
          <p>Chaque série indique sa source et son millésime. Les dépendances et les limites de couverture sont visibles.</p>
        </div>
        <div className="explorer-summary"><ShieldCheck size={15} /> <strong>3 sources documentées</strong></div>
      </section>

      <div className="source-list">
        <article className="source-card">
          <div className="source-card-icon"><Globe2 size={19} /></div>
          <div className="source-card-main">
            <div className="source-card-title"><h3>Banque mondiale · Indicators API V2</h3><span className={`source-state ${worldBankState.className}`}><span className="status-pulse" />{worldBankState.label}</span></div>
            <p>Source principale des 8 séries nationales. L’API publique ne requiert pas de clé. Les réponses sont normalisées puis filtrées sur le code pays BEN, les codes d’indicateur connus, les années valides et les valeurs numériques publiées.</p>
            <div className="source-card-meta">
              <span className="source-code">8 séries annuelles · depuis 2010</span>
              <span>Dernière mise à jour source : {data.sourceUpdatedAt ?? "indisponible"}</span>
              <a href="https://api.worldbank.org/v2/country/BEN/indicator" target="_blank" rel="noreferrer">Ouvrir l’API <ExternalLink size={11} /></a>
            </div>
          </div>
        </article>

        <article className="source-card">
          <div className="source-card-icon"><MapPinned size={19} /></div>
          <div className="source-card-main">
            <div className="source-card-title"><h3>geoBoundaries · limites ADM1</h3><span className="source-state neutral"><span className="status-pulse" />Fichier local disponible</span></div>
            <p>Géométries administratives des 12 départements du Bénin, intégrées au dépôt pour un affichage sans appel cartographique externe. Ce jeu décrit des limites, pas des indicateurs socio-économiques régionaux.</p>
            <div className="source-card-meta">
              <span className="source-code">GeoJSON · 12 départements · source déclarée Public Domain</span>
              <span>La fiche HDX indique ODbL pour le jeu ; attribution geoBoundaries requise.</span>
              <a href="/data/ATTRIBUTION.md" target="_blank" rel="noreferrer">Licence &amp; attribution <ExternalLink size={11} /></a>
              <a href="https://github.com/wmgeolab/geoBoundaries/tree/9469f09592ced973a3448cf66b6100b741b64c0d/releaseData/gbOpen/BEN/ADM1" target="_blank" rel="noreferrer">Fichier source épinglé <ExternalLink size={11} /></a>
            </div>
          </div>
        </article>

        <article className="source-card">
          <div className="source-card-icon"><Database size={19} /></div>
          <div className="source-card-main">
            <div className="source-card-title"><h3>Portail national des données ouvertes du Bénin</h3><span className="source-state pending"><span className="status-pulse" />À connecter</span></div>
            <p>Le portail publie un catalogue d’API avec authentification par clé. Aucun jeu n’est marqué comme intégré tant qu’une clé, un adaptateur et les règles de qualité correspondantes ne sont pas configurés.</p>
            <div className="source-card-meta">
              <span className="source-code">Clé et adaptateur requis · non synchronisé</span>
              <span>Les données nationales ne remplacent pas les séries Banque mondiale sans validation.</span>
              <a href="https://www.data.gouv.bj/apis" target="_blank" rel="noreferrer">Voir le catalogue <ExternalLink size={11} /></a>
            </div>
          </div>
        </article>
      </div>

      <div className="source-callout-panel">
        <Waves size={16} />
        <div><strong>Pourquoi les années diffèrent-elles selon l’indicateur ?</strong><span>Les instituts et les sources ne publient pas toutes les séries au même rythme. Le tableau de bord conserve le dernier millésime réellement publié pour chaque indicateur et ne comble pas les périodes manquantes.</span></div>
      </div>

      <section className="panel panel-pad source-pipeline-note">
        <div className="panel-heading">
          <div><div className="eyebrow-row"><ShieldCheck size={13} /> MÉTHODE D’INGESTION</div><h2>Contrôles appliqués</h2></div>
          <span className="source-state neutral"><span className="status-pulse" />{data.recordCount} observations valides</span>
        </div>
        <div className="source-check-grid">
          <div><span className="check-index">01</span><strong>Schéma</strong><span>Réponse API V2 et tableau de résultats vérifiés.</span></div>
          <div><span className="check-index">02</span><strong>Provenance</strong><span>Pays ISO3 BEN, code et source attendus.</span></div>
          <div><span className="check-index">03</span><strong>Nettoyage</strong><span>Nulls, années impossibles et valeurs non finies écartés.</span></div>
          <div><span className="check-index">04</span><strong>Persistance</strong><span>Upsert par pays, indicateur et année si Supabase est configuré.</span></div>
        </div>
      </section>
    </div>
  );
}

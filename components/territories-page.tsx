"use client";

import { Info, MapPinned } from "lucide-react";
import { BeninMap } from "@/components/benin-map";

export function TerritoriesPage() {
  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div className="page-intro">
          <div className="eyebrow-row"><span className="eyebrow-dot" /> CARTOGRAPHIE ADMINISTRATIVE</div>
          <h1>Le Bénin, territoire par territoire.</h1>
          <p>Explorez les 12 départements et leurs limites administratives. La carte est interactive et fonctionne sans service cartographique externe.</p>
        </div>
        <div className="territory-legend"><span className="legend-swatch" /> Limite administrative disponible</div>
      </section>

      <section className="panel territory-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow-row"><MapPinned size={13} /> FRONTIÈRES ADMINISTRATIVES · ADM1</div>
            <h2>Départements du Bénin</h2>
            <p className="panel-subtitle">Sélectionnez une forme sur la carte ou un nom dans la liste.</p>
          </div>
          <span className="department-panel-count">12</span>
        </div>
        <div className="territory-map-content">
          <BeninMap />
        </div>
      </section>

      <div className="territory-note">
        <Info size={16} />
        <div><strong>Transparence sur la granularité.</strong> Les indicateurs connectés proviennent actuellement de séries nationales de la Banque mondiale. Aucune donnée départementale n’est inventée ou répartie artificiellement. Le raccordement des statistiques de l’INStaD pourra alimenter ces territoires lorsqu’un jeu de données régional et sa provenance seront configurés.</div>
      </div>
    </div>
  );
}

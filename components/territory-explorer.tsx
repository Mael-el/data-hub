"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, MapPinned, Ruler, UsersRound } from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import { DepartmentMap } from "@/components/department-map";
import { TrendChart } from "@/components/bi-charts";
import { formatValue, getObservation, getSeries } from "@/lib/bi-format";
import { COMMUNE_TO_DEPARTMENT } from "@/lib/communes";

function difference(first: number | undefined, second: number | undefined): string {
  if (first === undefined || second === undefined || second === 0) return "—";
  const change = ((first - second) / Math.abs(second)) * 100;
  return `${change >= 0 ? "+" : "−"}${Math.abs(change).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
}

export function TerritoryExplorer() {
  const { data, settings, updateSettings } = useBIData();
  const observations = settings.showManual ? data.observations : data.observations.filter((row) => !row.isManual);
  const indicator = data.indicators.find((item) => item.code === settings.indicatorCode) ?? data.indicators[1];
  const department = data.departments.find((item) => item.id === settings.departmentId);
  const localValue = department && indicator ? getObservation(observations, indicator.id, settings.year, department.id)?.value : undefined;
  const nationalValue = indicator ? getObservation(observations, indicator.id, settings.year, null)?.value : undefined;
  const previousValue = indicator && department && settings.year > 2015 ? getObservation(observations, indicator.id, settings.year - 1, department.id)?.value : undefined;
  const communes = department ? Object.values(COMMUNE_TO_DEPARTMENT).filter((name) => name === department.name).length : 77;
  const ranks = indicator ? data.departments.flatMap((item) => {
    const value = getObservation(observations, indicator.id, settings.year, item.id)?.value;
    return value === undefined ? [] : [{ id: item.id, value }];
  }).sort((left, right) => right.value - left.value) : [];
  const rank = department ? ranks.findIndex((item) => item.id === department.id) + 1 : null;
  const trendValues = department && indicator
    ? getSeries(observations, indicator.id, department.id, Array.from({ length: Math.max(1, settings.year - 2014) }, (_, index) => 2015 + index))
    : [];
  const change = trendValues.length > 1 && trendValues[0].value !== 0 ? ((trendValues.at(-1)!.value - trendValues[0].value) / Math.abs(trendValues[0].value)) * 100 : null;

  return (
    <div className="bi-page-stack">
      <section className="bi-page-intro"><div><div className="bi-eyebrow"><i /> OBSERVATION TERRITORIALE <span className="bi-demo-chip">12 DÉPARTEMENTS</span></div><h1>Voir le Bénin <em>autrement.</em></h1><p>Explorez le fond administratif et les indicateurs départementaux synthétiques. Sélectionnez une région pour consulter son profil.</p></div><Link className="bi-secondary-button" href="/sources"><MapPinned size={15} /> Méthodologie de la carte</Link></section>

      <div className="bi-synthetic-notice compact" role="note"><span className="bi-notice-mark">i</span><span>Les valeurs choroplèthes sont synthétiques ; elles ne constituent pas une mesure officielle de disparités territoriales.</span><Link href="/sources">À propos des sources <span>→</span></Link></div>

      <section className="bi-panel bi-map-panel">
        <header className="bi-panel-heading bi-map-panel-heading"><div><div className="bi-eyebrow"><i /> CARTE CHOROPLÈTHE · {settings.year}</div><h2>{indicator?.name ?? "Indicateur"} par département</h2><p>Teinte calculée sur les valeurs synthétiques de l’année sélectionnée.</p></div><div className="bi-map-header-filter"><span>Indicateur</span><select value={settings.indicatorCode} onChange={(event) => updateSettings({ indicatorCode: event.target.value })} aria-label="Indicateur cartographique">{data.indicators.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></div></header>
        {indicator && <DepartmentMap departments={data.departments} observations={observations} indicator={indicator} year={settings.year} selectedDepartmentId={settings.departmentId} palette={settings.mapPalette} showValues={settings.showMapValues} onSelect={(departmentId) => updateSettings({ departmentId })} />}
      </section>

      {department ? (
        <>
          <section className="bi-content-grid bi-profile-grid">
            <article className="bi-panel bi-department-profile">
              <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i /> PROFIL DU DÉPARTEMENT</div><h2>{department.name}</h2><p>{department.region} du Bénin · chef-lieu {department.capital}</p></div><span className="bi-department-seal"><MapPinned size={17} /></span></header>
              <div className="bi-profile-metrics">
                <div><span><UsersRound size={14} /> Population illustrative</span><strong>{new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 2 }).format(department.population)}</strong></div>
                <div><span><Ruler size={14} /> Superficie</span><strong>{new Intl.NumberFormat("fr-FR").format(department.areaKm2)} km²</strong></div>
                <div><span><Building2 size={14} /> Communes</span><strong>{communes}</strong></div>
              </div>
              <div className="bi-profile-density"><span>Densité synthétique</span><strong>{new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(department.population / department.areaKm2)} hab. / km²</strong></div>
            </article>
            <article className="bi-panel bi-profile-current">
              <header className="bi-panel-heading slim"><div><div className="bi-eyebrow"><i className="gold" /> INDICATEUR AU FILTRE</div><h2>{indicator?.name}</h2><p>{department.name} · {settings.year}</p></div></header>
              <div className="bi-profile-main-value">{localValue === undefined ? "—" : formatValue(localValue, indicator)}</div>
              <div className="bi-profile-comparisons"><div><span>Écart vs national</span><strong>{difference(localValue, nationalValue)}</strong></div><div><span>Rang départemental</span><strong>{rank ? `${rank} / ${data.departments.length}` : "—"}</strong></div><div><span>Variation annuelle</span><strong>{difference(localValue, previousValue)}</strong></div></div>
              <Link className="bi-panel-link" href="/analysis">Analyser cet indicateur <ArrowRight size={13} /></Link>
            </article>
          </section>
          <section className="bi-panel bi-department-trend-panel">
            <header className="bi-panel-heading"><div><div className="bi-eyebrow"><i /> ÉVOLUTION LOCALE</div><h2>{indicator?.name} · {department.name}</h2><p>Comparaison à la moyenne nationale sur les millésimes disponibles.</p></div><span className={`bi-trend-direction${change === null ? " neutral" : change >= 0 ? " positive" : " negative"}`}>{change === null ? "—" : `${change >= 0 ? "+" : "−"}${Math.abs(change).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % depuis 2015`}{change !== null && <ArrowUpRight size={14} />}</span></header>
            {indicator && <TrendChart observations={observations} indicator={indicator} departmentId={department.id} departmentName={department.name} year={settings.year} compareNational={settings.compareNational} chartGrid={settings.chartGrid} />}
          </section>
        </>
      ) : (
        <section className="bi-national-hint"><div><span><MapPinned size={17} /></span><div><strong>Vue nationale active</strong><p>Sélectionnez un département sur la carte ou dans la liste pour afficher sa fiche, ses écarts et son historique.</p></div></div><button type="button" onClick={() => updateSettings({ departmentId: data.departments[0]?.id ?? null })}>Ouvrir Alibori <ArrowRight size={14} /></button></section>
      )}
    </div>
  );
}

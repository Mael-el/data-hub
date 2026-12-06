"use client";

import { Settings2, SlidersHorizontal } from "lucide-react";
import { useBIData } from "@/components/bi-provider";

export function GlobalFilterBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { data, settings, updateSettings, hasCustomSettings } = useBIData();

  return (
    <section className="global-filter-bar" aria-label="Filtres globaux">
      <div className="global-filter-title"><SlidersHorizontal size={15} /><span>Filtres rapides</span></div>
      <label className="global-filter-control">
        <span>Année</span>
        <select value={settings.year} onChange={(event) => updateSettings({ year: Number(event.target.value) })}>
          {Array.from({ length: 10 }, (_, index) => 2024 - index).map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      <label className="global-filter-control">
        <span>Territoire</span>
        <select value={settings.departmentId ?? "national"} onChange={(event) => updateSettings({ departmentId: event.target.value === "national" ? null : Number(event.target.value) })}>
          <option value="national">National · Bénin</option>
          {data.departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
        </select>
      </label>
      <label className="global-filter-control focus-filter-control">
        <span>Indicateur focus</span>
        <select value={settings.indicatorCode} onChange={(event) => updateSettings({ indicatorCode: event.target.value })}>
          {data.indicators.map((indicator) => <option key={indicator.code} value={indicator.code}>{indicator.name}</option>)}
        </select>
      </label>
      <button className="global-settings-button" type="button" onClick={onOpenSettings}>
        <Settings2 size={15} />
        <span>Paramètres</span>
        {hasCustomSettings && <i className="settings-active-dot" aria-label="Réglages personnalisés actifs" />}
      </button>
    </section>
  );
}

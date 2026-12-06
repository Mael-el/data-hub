"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  MapPinned,
  Menu,
  RefreshCw,
  Settings2,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import { useBIData } from "@/components/bi-provider";
import { GlobalFilterBar } from "@/components/global-filter-bar";
import { SettingsDrawer } from "@/components/settings-drawer";

interface NavigationItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  group: "ANALYSE" | "PLATEFORME";
}

const NAVIGATION: NavigationItem[] = [
  { href: "/", label: "Vue d’ensemble", shortLabel: "Accueil", icon: LayoutDashboard, group: "ANALYSE" },
  { href: "/territories", label: "Cartographie", shortLabel: "Carte", icon: MapPinned, group: "ANALYSE" },
  { href: "/indicators", label: "Indicateurs", shortLabel: "Indicateurs", icon: BarChart3, group: "ANALYSE" },
  { href: "/analysis", label: "Analyse statistique", shortLabel: "Analyse", icon: Activity, group: "ANALYSE" },
  { href: "/pipeline", label: "Pipeline ETL", shortLabel: "Pipeline", icon: Workflow, group: "PLATEFORME" },
  { href: "/data", label: "Données & saisie", shortLabel: "Données", icon: FileSpreadsheet, group: "PLATEFORME" },
  { href: "/sources", label: "Sources de données", shortLabel: "Sources", icon: Database, group: "PLATEFORME" },
];

const PAGE_TITLES: Record<string, string> = {
  "/": "Vue d’ensemble",
  "/territories": "Cartographie",
  "/indicators": "Indicateurs",
  "/analysis": "Analyse statistique",
  "/pipeline": "Pipeline ETL",
  "/data": "Données & saisie",
  "/sources": "Sources de données",
};

function BrandMark() {
  return (
    <div className="bi-brand-lockup">
      <div className="bi-brand-mark" aria-hidden="true">
        <Activity size={21} strokeWidth={2.1} />
        <span className="flag-stripes"><i /><i /><i /></span>
      </div>
      <div className="bi-brand-copy">
        <strong>BÉNIN <span>DATA HUB</span></strong>
        <small>PLATEFORME D’ANALYSE PUBLIQUE</small>
      </div>
    </div>
  );
}

function DatabaseBadge({ status }: { status: "connected" | "not-configured" | "unavailable" }) {
  const text = status === "connected" ? "PostgreSQL connecté" : status === "unavailable" ? "Base indisponible" : "Mode démonstration";
  return <span className={`database-badge ${status}`}><i />{text}</span>;
}

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="bi-navigation" aria-label="Navigation principale">
      {(["ANALYSE", "PLATEFORME"] as const).map((group) => (
        <div className="bi-nav-group" key={group}>
          <span className="bi-nav-group-label">{group}</span>
          {NAVIGATION.filter((item) => item.group === group).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`bi-nav-item${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
              >
                <Icon size={17} strokeWidth={1.9} />
                <span>{item.label}</span>
                {active && <span className="bi-nav-active-mark" />}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data, settings, hasCustomSettings, isRefreshing, refreshError, refreshData } = useBIData();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const pageTitle = PAGE_TITLES[pathname] ?? "Bénin Data Hub";

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSettingsOpen(false);
      setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  const handleRefresh = async () => {
    setRefreshMessage(null);
    const refreshed = await refreshData();
    if (refreshed) setRefreshMessage("Mis à jour à l’instant");
  };

  const openSettings = () => {
    setMobileMenuOpen(false);
    setSettingsOpen(true);
  };

  return (
    <div className="bi-shell grid min-h-screen" data-theme={settings.theme} data-accent={settings.accent} data-density={settings.density} data-animations={settings.animations ? "on" : "off"}>
      <aside className="bi-sidebar">
        <Link href="/" className="bi-brand-link" aria-label="Bénin Data Hub, accueil">
          <BrandMark />
        </Link>
        <div className="bi-country-card">
          <div className="bi-country-avatar">BJ</div>
          <div><span>ESPACE NATIONAL</span><strong>République du Bénin</strong></div>
          <i />
        </div>
        <NavigationLinks />
        <div className="bi-sidebar-bottom">
          <div className="bi-demo-note"><span><Database size={14} /></span><div><strong>Données de démonstration</strong><small>Valeurs synthétiques · 2015–2024</small></div></div>
          <button className="bi-sidebar-settings" type="button" onClick={openSettings}>
            <Settings2 size={17} /><span>Paramètres</span>
            {hasCustomSettings && <i className="settings-active-dot" aria-label="Réglages actifs" />}
          </button>
          <div className="bi-sidebar-footer"><span className="benin-flag-mini"><i /><i /><i /></span><span>BENIN DATA HUB</span><span className="bi-version">v2.0</span></div>
        </div>
      </aside>

      <div className="bi-main-column">
        <header className="bi-topbar">
          <div className="bi-topbar-left">
            <button className="mobile-menu-trigger" type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Ouvrir le menu">
              <Menu size={19} />
            </button>
            <div className="bi-breadcrumb"><span>ESPACE ANALYTIQUE</span><b>/</b><strong>{pageTitle}</strong></div>
          </div>
          <div className="bi-topbar-actions">
            <DatabaseBadge status={data.databaseStatus} />
            <span className="bi-updated-label" aria-live="polite">{isRefreshing ? "Synchronisation…" : refreshError ?? refreshMessage ?? `MAJ · ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(data.updatedAt))}`}</span>
            <button className={`bi-icon-button${isRefreshing ? " is-loading" : ""}`} type="button" onClick={handleRefresh} disabled={isRefreshing} aria-label="Actualiser les données" title="Recharger les données">
              <RefreshCw size={16} />
            </button>
            <button className="bi-icon-button mobile-settings-trigger" type="button" onClick={openSettings} aria-label="Ouvrir les paramètres">
              <Settings2 size={17} />
              {hasCustomSettings && <i className="settings-active-dot" />}
            </button>
          </div>
        </header>

        <div className="bi-filter-sticky"><GlobalFilterBar onOpenSettings={() => setSettingsOpen(true)} /></div>
        <main className="bi-main-content" id="main-content">{children}</main>
        <footer className="bi-footer">
          <span><strong>BÉNIN DATA HUB</strong><i /> Projet BI · Données publiques explorables</span>
          <span>{data.observations.length.toLocaleString("fr-FR")} observations · jeu synthétique clairement identifié</span>
        </footer>
      </div>

      <nav className="bi-mobile-nav" aria-label="Navigation mobile">
        {NAVIGATION.filter((item) => ["/", "/territories", "/indicators", "/data"].includes(item.href)).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}><Icon size={18} /><span>{item.shortLabel}</span></Link>;
        })}
      </nav>

      {mobileMenuOpen && (
        <div className="mobile-menu-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMobileMenuOpen(false); }}>
          <aside className="mobile-menu-drawer" aria-label="Menu principal">
            <div className="mobile-menu-header"><BrandMark /><button className="bi-icon-button" type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Fermer le menu"><X size={17} /></button></div>
            <NavigationLinks onNavigate={() => setMobileMenuOpen(false)} />
            <button className="bi-sidebar-settings" type="button" onClick={openSettings}><Settings2 size={17} /><span>Paramètres</span>{hasCustomSettings && <i className="settings-active-dot" />}</button>
            <Link className="mobile-menu-source-link" href="/sources" onClick={() => setMobileMenuOpen(false)}>Voir les sources <ArrowUpRight size={14} /></Link>
          </aside>
        </div>
      )}

      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

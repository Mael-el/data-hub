"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Database,
  LayoutDashboard,
  MapPinned,
  RefreshCw,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useDashboardData } from "@/components/data-provider";
import type { DataMode } from "@/lib/types";
import { useState } from "react";

interface NavigationItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: "ANALYSE" | "PLATEFORME";
}

const navigation: NavigationItem[] = [
  { href: "/", label: "Vue d'ensemble", icon: LayoutDashboard, group: "ANALYSE" },
  { href: "/indicators", label: "Indicateurs", icon: BarChart3, group: "ANALYSE" },
  { href: "/territories", label: "Territoires", icon: MapPinned, group: "ANALYSE" },
  { href: "/pipeline", label: "Pipeline ETL", icon: Workflow, group: "PLATEFORME" },
  { href: "/sources", label: "Sources de données", icon: Database, group: "PLATEFORME" },
];

const pageTitles: Record<string, string> = {
  "/": "Vue d'ensemble",
  "/indicators": "Indicateurs",
  "/territories": "Territoires",
  "/pipeline": "Pipeline ETL",
  "/sources": "Sources de données",
};

function modeLabel(mode: DataMode): string {
  if (mode === "live") return "API publique";
  if (mode === "database") return "Copie Supabase";
  return "Instantané de secours";
}

function formatSourceDate(value: string | null): string {
  if (!value) return "date non publiée";
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function BrandMark() {
  return (
    <div className="brand-lockup">
      <div className="brand-symbol" aria-hidden="true">
        <Activity size={22} strokeWidth={2.1} />
        <span />
      </div>
      <div className="brand-wordmark">
        <strong>BÉNIN <span>DATA</span></strong>
        <small>HUB · DONNÉES OUVERTES</small>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data, isRefreshing, refreshError, refreshData } = useDashboardData();
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const activeTitle = pageTitles[pathname] ?? "Bénin Data Hub";

  const onRefresh = async () => {
    setRefreshMessage(null);
    const refreshed = await refreshData();
    if (refreshed) setRefreshMessage("Synchronisé à l'instant");
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand-link" aria-label="Bénin Data Hub, accueil">
          <BrandMark />
        </Link>

        <div className="workspace-switcher">
          <div className="workspace-avatar">BJ</div>
          <div className="workspace-copy">
            <span>Territoire analysé</span>
            <strong>Bénin <span aria-hidden="true">⌄</span></strong>
          </div>
          <span className="workspace-state" aria-label="Espace actif" />
        </div>

        <nav className="side-navigation" aria-label="Navigation principale">
          {(["ANALYSE", "PLATEFORME"] as const).map((group) => (
            <div className="nav-group" key={group}>
              <p className="nav-group-label">{group}</p>
              {navigation.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    href={item.href}
                    key={item.href}
                    className={`nav-item${isActive ? " active" : ""}`}
                    aria-label={item.label}
                    title={item.label}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {item.href === "/indicators" && <span className="nav-count">08</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <div className="sidebar-note-icon"><CheckCircle2 size={16} /></div>
            <div>
              <strong>Transparence par défaut</strong>
              <span>Chaque chiffre garde sa source.</span>
            </div>
          </div>
          <div className="sidebar-footer">
            <span className="footer-dot" />
            <span>Open data · République du Bénin</span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-page">
            <span className="topbar-eyebrow">ESPACE ANALYTIQUE</span>
            <span className="topbar-divider">/</span>
            <strong>{activeTitle}</strong>
          </div>
          <div className="topbar-actions">
            <div className={`source-status ${data.mode}`} title={`Dernière mise à jour de la source : ${formatSourceDate(data.sourceUpdatedAt)}`}>
              <span className="status-pulse" />
              <span>{modeLabel(data.mode)}</span>
            </div>
            <div className="header-update" aria-live="polite">
              {isRefreshing ? "Mise à jour…" : refreshError ?? refreshMessage ?? `MAJ · ${formatSourceDate(data.sourceUpdatedAt)}`}
            </div>
            <button
              className="icon-button refresh-button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Actualiser les données"
              title="Interroger à nouveau la source"
            >
              <RefreshCw size={16} className={isRefreshing ? "spin" : ""} />
            </button>
          </div>
        </header>

        <main className="main-content" id="main-content">{children}</main>
        <footer className="app-footer">
          <span>BENIN DATA HUB <span className="footer-separator">·</span> Données ouvertes, décisions éclairées.</span>
          <span>Source principale : Banque mondiale <span className="footer-separator">·</span> {data.recordCount} observations valides</span>
        </footer>
      </div>

      <nav className="mobile-navigation" aria-label="Navigation mobile">
        {navigation.filter((item) => ["/", "/indicators", "/territories", "/pipeline"].includes(item.href)).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link href={item.href} key={item.href} className={isActive ? "mobile-nav-item active" : "mobile-nav-item"} aria-current={isActive ? "page" : undefined}>
              <Icon size={19} strokeWidth={1.9} />
              <span>{item.href === "/" ? "Accueil" : item.href === "/indicators" ? "Données" : item.href === "/territories" ? "Carte" : "ETL"}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { BIDashboardData, DashboardSettings, ObservationRecord } from "@/lib/bi-types";

const SETTINGS_KEY = "benin-data-hub-settings-v2";
const SETTINGS_EVENT = "benin-data-hub-settings-updated";
const SETTINGS_LOADING = "__settings_loading__";
const DEFAULT_SETTINGS: DashboardSettings = {
  theme: "light",
  accent: "benin",
  density: "comfortable",
  animations: true,
  year: 2024,
  departmentId: null,
  indicatorCode: "GDP_PC",
  compareNational: true,
  sparklines: true,
  chartGrid: true,
  mapPalette: "green",
  showMapValues: false,
  showManual: true,
  rowsPerPage: 14,
  favoriteIndicatorCodes: [],
};

let fallbackSettingsSnapshot = "{}";

function subscribeSettings(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(SETTINGS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(SETTINGS_EVENT, onStoreChange);
  };
}

function getSettingsSnapshot(): string {
  try {
    return localStorage.getItem(SETTINGS_KEY) ?? fallbackSettingsSnapshot;
  } catch {
    return fallbackSettingsSnapshot;
  }
}

function getServerSettingsSnapshot(): string {
  return SETTINGS_LOADING;
}

function normalizeSettings(
  snapshot: string,
  data: Pick<BIDashboardData, "departments" | "indicators">,
): DashboardSettings {
  if (snapshot === SETTINGS_LOADING) return DEFAULT_SETTINGS;
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_SETTINGS;
    const values = parsed as Partial<DashboardSettings>;
    const allowedYear = Number(values.year);
    const departmentId = values.departmentId === null ? null : Number(values.departmentId);
    const validDepartment = departmentId === null || data.departments.some((department) => department.id === departmentId);
    const validIndicator = data.indicators.some((indicator) => indicator.code === values.indicatorCode);
    const favorites = Array.isArray(values.favoriteIndicatorCodes)
      ? [...new Set(values.favoriteIndicatorCodes.filter((code): code is string =>
        typeof code === "string" && data.indicators.some((indicator) => indicator.code === code),
      ))]
      : [];

    return {
      theme: values.theme === "dark" ? "dark" : "light",
      accent: ["benin", "gold", "navy", "red"].includes(values.accent ?? "") ? values.accent as DashboardSettings["accent"] : "benin",
      density: ["compact", "comfortable", "large"].includes(values.density ?? "") ? values.density as DashboardSettings["density"] : "comfortable",
      animations: typeof values.animations === "boolean" ? values.animations : true,
      year: Number.isInteger(allowedYear) && allowedYear >= 2015 && allowedYear <= 2024 ? allowedYear : DEFAULT_SETTINGS.year,
      departmentId: validDepartment ? departmentId : null,
      indicatorCode: validIndicator ? values.indicatorCode as string : DEFAULT_SETTINGS.indicatorCode,
      compareNational: typeof values.compareNational === "boolean" ? values.compareNational : true,
      sparklines: typeof values.sparklines === "boolean" ? values.sparklines : true,
      chartGrid: typeof values.chartGrid === "boolean" ? values.chartGrid : true,
      mapPalette: ["green", "warm", "blue", "gold", "red"].includes(values.mapPalette ?? "") ? values.mapPalette as DashboardSettings["mapPalette"] : "green",
      showMapValues: typeof values.showMapValues === "boolean" ? values.showMapValues : false,
      showManual: typeof values.showManual === "boolean" ? values.showManual : true,
      rowsPerPage: [14, 25, 50].includes(Number(values.rowsPerPage)) ? Number(values.rowsPerPage) as DashboardSettings["rowsPerPage"] : 14,
      favoriteIndicatorCodes: favorites,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface BIContextValue {
  data: BIDashboardData;
  settings: DashboardSettings;
  settingsReady: boolean;
  hasCustomSettings: boolean;
  updateSettings: (patch: Partial<DashboardSettings>) => void;
  resetSettings: () => void;
  toggleFavorite: (indicatorCode: string) => void;
  refreshData: () => Promise<boolean>;
  isRefreshing: boolean;
  refreshError: string | null;
}

const BIContext = createContext<BIContextValue | null>(null);

export function BIProvider({ initialData, children }: { initialData: BIDashboardData; children: ReactNode }) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const snapshot = useSyncExternalStore(subscribeSettings, getSettingsSnapshot, getServerSettingsSnapshot);
  const settings = useMemo(() => normalizeSettings(snapshot, data), [snapshot, data]);
  const settingsReady = snapshot !== SETTINGS_LOADING;
  const settingsCore = { ...settings, favoriteIndicatorCodes: [] };
  const hasCustomSettings = JSON.stringify(settingsCore) !== JSON.stringify({ ...DEFAULT_SETTINGS, favoriteIndicatorCodes: [] });

  const persistSettings = useCallback((next: DashboardSettings) => {
    const serialized = JSON.stringify(next);
    fallbackSettingsSnapshot = serialized;
    try {
      localStorage.setItem(SETTINGS_KEY, serialized);
    } catch {
      // Keep settings interactive in memory when browser storage is unavailable.
    }
    window.dispatchEvent(new Event(SETTINGS_EVENT));
  }, []);

  const updateSettings = useCallback((patch: Partial<DashboardSettings>) => {
    if (!settingsReady) return;
    persistSettings(normalizeSettings(JSON.stringify({ ...settings, ...patch }), data));
  }, [data, persistSettings, settings, settingsReady]);

  const resetSettings = useCallback(() => {
    fallbackSettingsSnapshot = "{}";
    try {
      localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // Defaults still apply from the in-memory snapshot.
    }
    window.dispatchEvent(new Event(SETTINGS_EVENT));
  }, []);

  const toggleFavorite = useCallback((indicatorCode: string) => {
    const next = settings.favoriteIndicatorCodes.includes(indicatorCode)
      ? settings.favoriteIndicatorCodes.filter((code) => code !== indicatorCode)
      : [...settings.favoriteIndicatorCodes, indicatorCode];
    updateSettings({ favoriteIndicatorCodes: next });
  }, [settings.favoriteIndicatorCodes, updateSettings]);

  const refreshData = useCallback(async () => {
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const response = await fetch("/api/observations", { cache: "no-store" });
      const payload = await response.json() as {
        observations?: ObservationRecord[];
        departments?: BIDashboardData["departments"];
        indicators?: BIDashboardData["indicators"];
        sources?: BIDashboardData["sources"];
        etlRuns?: BIDashboardData["etlRuns"];
        databaseStatus?: BIDashboardData["databaseStatus"];
        isSynthetic?: boolean;
      };
      if (!response.ok || !Array.isArray(payload.observations)) {
        setRefreshError("Impossible de recharger les données.");
        return false;
      }
      setData((current) => ({
        ...current,
        observations: payload.observations ?? current.observations,
        departments: payload.departments ?? current.departments,
        indicators: payload.indicators ?? current.indicators,
        sources: payload.sources ?? current.sources,
        etlRuns: payload.etlRuns ?? current.etlRuns,
        databaseStatus: payload.databaseStatus ?? current.databaseStatus,
        isSynthetic: payload.isSynthetic ?? current.isSynthetic,
        updatedAt: new Date().toISOString(),
      }));
      return true;
    } catch {
      setRefreshError("Connexion au service de données indisponible. Les données affichées sont conservées.");
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const value = useMemo(() => ({
    data,
    settings,
    settingsReady,
    hasCustomSettings,
    updateSettings,
    resetSettings,
    toggleFavorite,
    refreshData,
    isRefreshing,
    refreshError,
  }), [data, settings, settingsReady, hasCustomSettings, updateSettings, resetSettings, toggleFavorite, refreshData, isRefreshing, refreshError]);

  return <BIContext.Provider value={value}>{children}</BIContext.Provider>;
}

export function useBIData(): BIContextValue {
  const context = useContext(BIContext);
  if (!context) throw new Error("useBIData doit être utilisé dans BIProvider");
  return context;
}

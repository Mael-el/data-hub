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
import { INDICATORS, type IndicatorCode } from "@/lib/indicators";
import type { DashboardData } from "@/lib/types";

const FAVORITES_STORAGE_KEY = "benin-data-hub:favorites:v1";
const FAVORITES_UPDATED_EVENT = "benin-data-hub:favorites-updated";
const FAVORITES_LOADING_SNAPSHOT = "__favorites_loading__";
let fallbackFavoritesSnapshot = "[]";

function subscribeToFavorites(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(FAVORITES_UPDATED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(FAVORITES_UPDATED_EVENT, onStoreChange);
  };
}

function getFavoritesSnapshot(): string {
  try {
    return localStorage.getItem(FAVORITES_STORAGE_KEY) ?? "[]";
  } catch {
    return fallbackFavoritesSnapshot;
  }
}

function getServerFavoritesSnapshot(): string {
  return FAVORITES_LOADING_SNAPSHOT;
}

function parseFavoriteCodes(snapshot: string): IndicatorCode[] {
  if (snapshot === FAVORITES_LOADING_SNAPSHOT) return [];
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed)) return [];
    const validCodes = parsed.filter((code): code is IndicatorCode =>
      typeof code === "string" && INDICATORS.some((indicator) => indicator.code === code),
    );
    return [...new Set(validCodes)];
  } catch {
    return [];
  }
}

interface DataContextValue {
  data: DashboardData;
  favoriteCodes: IndicatorCode[];
  favoritesReady: boolean;
  toggleFavorite: (code: IndicatorCode) => void;
  isRefreshing: boolean;
  refreshError: string | null;
  refreshData: () => Promise<boolean>;
  replaceData: (nextData: DashboardData) => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({
  initialData,
  children,
}: {
  initialData: DashboardData;
  children: ReactNode;
}) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const favoriteSnapshot = useSyncExternalStore(
    subscribeToFavorites,
    getFavoritesSnapshot,
    getServerFavoritesSnapshot,
  );
  const favoriteCodes = useMemo(() => parseFavoriteCodes(favoriteSnapshot), [favoriteSnapshot]);
  const favoritesReady = favoriteSnapshot !== FAVORITES_LOADING_SNAPSHOT;

  const toggleFavorite = useCallback((code: IndicatorCode) => {
    if (!favoritesReady) return;
    const nextCodes = favoriteCodes.includes(code)
      ? favoriteCodes.filter((favorite) => favorite !== code)
      : [...favoriteCodes, code];
    const nextSnapshot = JSON.stringify(nextCodes);
    fallbackFavoritesSnapshot = nextSnapshot;
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, nextSnapshot);
    } catch {
      // The in-memory snapshot below keeps the feature usable if storage is blocked.
    }
    window.dispatchEvent(new Event(FAVORITES_UPDATED_EVENT));
  }, [favoriteCodes, favoritesReady]);

  const refreshData = useCallback(async () => {
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const response = await fetch("/api/indicators?refresh=1", { cache: "no-store" });
      const payload = (await response.json()) as DashboardData | { error?: string };
      if (!response.ok || !("observations" in payload)) {
        setRefreshError("Impossible de récupérer les dernières données.");
        return false;
      }
      if (payload.mode === "live") {
        setData(payload);
        return true;
      }

      const priority = { snapshot: 0, database: 1, live: 2 };
      setData((current) => priority[payload.mode] >= priority[current.mode] ? payload : current);
      setRefreshError(payload.mode === "database"
        ? "Source indisponible ; copie Supabase affichée."
        : "Source indisponible ; données de secours conservées.");
      return false;
    } catch {
      setRefreshError("Connexion à la source indisponible. Les données affichées sont conservées.");
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      data,
      favoriteCodes,
      favoritesReady,
      toggleFavorite,
      isRefreshing,
      refreshError,
      refreshData,
      replaceData: setData,
    }),
    [data, favoriteCodes, favoritesReady, toggleFavorite, isRefreshing, refreshError, refreshData],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useDashboardData(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) throw new Error("useDashboardData doit être utilisé dans DataProvider");
  return context;
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DashboardData } from "@/lib/types";

interface DataContextValue {
  data: DashboardData;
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
    () => ({ data, isRefreshing, refreshError, refreshData, replaceData: setData }),
    [data, isRefreshing, refreshError, refreshData],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useDashboardData(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) throw new Error("useDashboardData doit être utilisé dans DataProvider");
  return context;
}

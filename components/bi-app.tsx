"use client";

import type { ReactNode } from "react";
import type { BIDashboardData } from "@/lib/bi-types";
import { AppShell } from "@/components/app-shell";
import { BIProvider } from "@/components/bi-provider";

export function BIApp({ initialData, children }: { initialData: BIDashboardData; children: ReactNode }) {
  return <BIProvider initialData={initialData}><AppShell>{children}</AppShell></BIProvider>;
}

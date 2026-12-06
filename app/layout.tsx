import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import "@/app/bi-shell-base.css";
import "@/app/bi-shell-pages.css";
import "@/app/bi-shell-components.css";
import "@/app/bi-shell-responsive.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/sora";
import { BIApp } from "@/components/bi-app";
import { getBIDashboardData } from "@/lib/bi-dashboard-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: {
    default: "Bénin Data Hub — données publiques & analyse territoriale",
    template: "%s · Bénin Data Hub",
  },
  description: "Plateforme d’analyse des données publiques du Bénin : indicateurs, géographie, observations et pipeline ETL traçable.",
  applicationName: "Bénin Data Hub",
  openGraph: {
    title: "Bénin Data Hub",
    description: "Explorer les données socio-économiques du Bénin et suivre leur transformation.",
    locale: "fr_BJ",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#102b32",
  colorScheme: "light dark",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const initialData = await getBIDashboardData();
  return (
    <html lang="fr">
      <body><BIApp initialData={initialData}>{children}</BIApp></body>
    </html>
  );
}

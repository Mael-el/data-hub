import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import { AppShell } from "@/components/app-shell";
import { DataProvider } from "@/components/data-provider";
import { getDashboardData } from "@/lib/dashboard-data";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: {
    default: "Bénin Data Hub — Données publiques, décisions éclairées",
    template: "%s · Bénin Data Hub",
  },
  description:
    "Plateforme d'analyse des données publiques du Bénin : indicateurs socio-économiques, cartographie et pipeline ETL.",
  applicationName: "Bénin Data Hub",
  openGraph: {
    title: "Bénin Data Hub",
    description: "Les données publiques du Bénin, transformées en informations utiles.",
    locale: "fr_BJ",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#102b32",
  colorScheme: "light",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const initialData = await getDashboardData();

  return (
    <html lang="fr">
      <body>
        <DataProvider initialData={initialData}>
          <AppShell>{children}</AppShell>
        </DataProvider>
      </body>
    </html>
  );
}

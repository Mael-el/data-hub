import type { Metadata } from "next";
import { DataWorkspace } from "@/components/data-workspace";

export const metadata: Metadata = { title: "Données & saisie" };

export default function DataRoute() {
  return <DataWorkspace />;
}

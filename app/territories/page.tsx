import type { Metadata } from "next";
import { TerritoryExplorer } from "@/components/territory-explorer";

export const metadata: Metadata = { title: "Cartographie" };

export default function TerritoriesRoute() {
  return <TerritoryExplorer />;
}

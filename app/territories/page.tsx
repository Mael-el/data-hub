import type { Metadata } from "next";
import { TerritoriesPage } from "@/components/territories-page";

export const metadata: Metadata = { title: "Territoires" };

export default function TerritoriesRoute() {
  return <TerritoriesPage />;
}

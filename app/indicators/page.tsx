import type { Metadata } from "next";
import { IndicatorsPage } from "@/components/indicators-page";

export const metadata: Metadata = { title: "Indicateurs" };

export default function IndicatorsRoute() {
  return <IndicatorsPage />;
}

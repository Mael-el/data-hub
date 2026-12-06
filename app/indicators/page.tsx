import type { Metadata } from "next";
import { IndicatorExplorer } from "@/components/indicator-explorer";

export const metadata: Metadata = { title: "Indicateurs" };

export default function IndicatorsRoute() {
  return <IndicatorExplorer />;
}

import type { Metadata } from "next";
import { StatisticalAnalysis } from "@/components/statistical-analysis";

export const metadata: Metadata = { title: "Analyse statistique" };

export default function AnalysisRoute() {
  return <StatisticalAnalysis />;
}

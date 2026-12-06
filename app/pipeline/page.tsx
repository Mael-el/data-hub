import type { Metadata } from "next";
import { PipelineConsole } from "@/components/pipeline-console";

export const metadata: Metadata = { title: "Pipeline ETL" };

export default function PipelineRoute() {
  return <PipelineConsole />;
}

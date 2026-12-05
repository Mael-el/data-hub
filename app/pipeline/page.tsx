import type { Metadata } from "next";
import { PipelinePage } from "@/components/pipeline-page";

export const metadata: Metadata = { title: "Pipeline ETL" };

export default function PipelineRoute() {
  return <PipelinePage />;
}

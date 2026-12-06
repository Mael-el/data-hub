import type { Metadata } from "next";
import { SourceRegistry } from "@/components/source-registry";

export const metadata: Metadata = { title: "Sources de données" };

export default function SourcesRoute() {
  return <SourceRegistry />;
}

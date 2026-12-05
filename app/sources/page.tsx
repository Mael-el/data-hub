import type { Metadata } from "next";
import { SourcesPage } from "@/components/sources-page";

export const metadata: Metadata = { title: "Sources de données" };

export default function SourcesRoute() {
  return <SourcesPage />;
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { certFromParams } from "../cert";
import { ResultView } from "./result-view";

export const metadata: Metadata = { title: "Results" };

export default async function ResultsPage({ params }: PageProps<"/[cert]/results">) {
  const cert = await certFromParams(params);
  return (
    <Suspense fallback={null}>
      <ResultView certId={cert.id} />
    </Suspense>
  );
}

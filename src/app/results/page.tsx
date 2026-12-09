import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultView } from "./result-view";

export const metadata: Metadata = { title: "Results" };

export default function ResultsPage() {
  return (
    <Suspense fallback={null}>
      <ResultView />
    </Suspense>
  );
}

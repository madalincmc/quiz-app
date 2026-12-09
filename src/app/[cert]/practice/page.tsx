import type { Metadata } from "next";
import { Suspense } from "react";
import { certInfo, chapterSummaries } from "@/lib/content/bank";
import { certFromParams } from "../cert";
import { Practice } from "./practice";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage({ params }: PageProps<"/[cert]/practice">) {
  const cert = await certFromParams(params);
  return (
    <Suspense fallback={null}>
      <Practice cert={certInfo(cert)} chapters={chapterSummaries(cert)} />
    </Suspense>
  );
}

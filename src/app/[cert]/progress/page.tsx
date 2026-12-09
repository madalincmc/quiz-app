import type { Metadata } from "next";
import { certInfo, chapterSummaries } from "@/lib/content/bank";
import { certFromParams } from "../cert";
import { ProgressView } from "./progress-view";

export const metadata: Metadata = { title: "Progress" };

export default async function ProgressPage({ params }: PageProps<"/[cert]/progress">) {
  const cert = await certFromParams(params);
  return <ProgressView cert={certInfo(cert)} chapters={chapterSummaries(cert)} />;
}

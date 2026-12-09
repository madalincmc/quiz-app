import type { Metadata } from "next";
import { chapterSummaries } from "@/lib/content/bank";
import { ProgressView } from "./progress-view";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return <ProgressView chapters={chapterSummaries()} />;
}

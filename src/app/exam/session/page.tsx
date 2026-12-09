import type { Metadata } from "next";
import { ExamRunner } from "./exam-runner";

export const metadata: Metadata = { title: "Exam in progress" };

export default function ExamSessionPage() {
  return <ExamRunner />;
}

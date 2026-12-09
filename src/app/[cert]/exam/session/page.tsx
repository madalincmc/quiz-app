import type { Metadata } from "next";
import { certFromParams } from "../../cert";
import { ExamRunner } from "./exam-runner";

export const metadata: Metadata = { title: "Exam in progress" };

export default async function ExamSessionPage({ params }: PageProps<"/[cert]/exam/session">) {
  const cert = await certFromParams(params);
  return <ExamRunner certId={cert.id} />;
}

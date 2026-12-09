import type { Metadata } from "next";
import { Card, PageTitle } from "@/components/ui";
import { certInfo } from "@/lib/content/bank";
import { certFromParams } from "../cert";
import { ExamStart } from "./exam-start";

export const metadata: Metadata = { title: "Mock exam" };

export default async function ExamPage({ params }: PageProps<"/[cert]/exam">) {
  const cert = await certFromParams(params);
  const { exam } = cert;
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Mock exam" subtitle={cert.title} />
      <Card>
        <h2 className="font-semibold">Exam rules</h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
          <li>• {exam.questionCount} questions drawn from every chapter, weighted like the real exam.</li>
          <li>• {exam.durationMinutes} minutes. The exam submits automatically when time runs out.</li>
          <li>• No feedback until you submit. You can flag questions and come back to them.</li>
          <li>• Unanswered questions count as wrong. You need {Math.round(exam.passingScore * 100)}% to pass.</li>
          <li>• Your progress is saved in this browser, so you can close the tab and resume.</li>
        </ul>
        <p className="mt-4 text-xs text-zinc-500">
          Shortcuts: <kbd>1</kbd>–<kbd>5</kbd> select an option · <kbd>F</kbd> flag · <kbd>←</kbd> <kbd>→</kbd> previous / next
        </p>
        <div className="mt-6">
          <ExamStart cert={certInfo(cert)} />
        </div>
      </Card>
    </div>
  );
}

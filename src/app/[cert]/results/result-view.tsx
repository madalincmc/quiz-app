"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { QuestionView } from "@/components/question-view";
import { Badge, ButtonLink, Card, PageTitle, ProgressBar, cn, pct } from "@/components/ui";
import { certHref } from "@/lib/routes";
import { useHistory } from "@/lib/storage/store";

type Filter = "all" | "incorrect" | "flagged";

function formatDuration(ms: number) {
  const m = Math.round(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

export function ResultView({ certId }: { certId: string }) {
  const id = useSearchParams().get("id");
  const history = useHistory(certId);
  const [filter, setFilter] = useState<Filter>("all");

  if (history === undefined) return null;
  const record = history.find((r) => r.id === id);

  if (!record) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <p className="font-medium">Result not found.</p>
        <p className="mt-1 text-sm text-zinc-500">Results are stored in the browser you took the exam in.</p>
        <ButtonLink href={certHref(certId, "/progress")} className="mt-4">
          See your progress
        </ButtonLink>
      </Card>
    );
  }

  const { result } = record;
  const feedbackById = new Map(result.feedback.map((f) => [f.questionId, f]));
  const chapterTitle = new Map(result.byChapter.map((c) => [c.chapterId, c.title]));
  const incorrectCount = result.total - result.correct;
  const isMock = record.mode === "mock";

  const items = record.questions
    .map((q, i) => ({ q, i, f: feedbackById.get(q.id) }))
    .filter(({ q, f }) =>
      filter === "incorrect" ? f && !f.correct : filter === "flagged" ? record.flagged.includes(q.id) : true,
    );

  return (
    <div className="space-y-8">
      <PageTitle
        title={isMock ? "Mock exam result" : "Practice result"}
        subtitle={`${record.label} · ${new Date(record.finishedAt).toLocaleString()} · ${formatDuration(record.finishedAt - record.startedAt)}`}
      />

      <div className="grid gap-4 md:grid-cols-[280px_1fr]">
        <Card className="flex flex-col items-center justify-center text-center">
          <p className="text-5xl font-semibold tabular-nums">{pct(result.score)}</p>
          <p className="mt-1 text-sm text-zinc-500">
            {result.correct} of {result.total} correct
          </p>
          {isMock && (
            <div className="mt-3">
              <Badge tone={result.passed ? "emerald" : "red"}>
                {result.passed ? "Pass" : "Not yet"} · {pct(result.passingScore)} needed
              </Badge>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">By chapter</h2>
          <div className="space-y-4">
            {result.byChapter.map((c) => {
              const ratio = c.total ? c.correct / c.total : 0;
              return (
                <div key={c.chapterId}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{c.title}</span>
                    <span className="tabular-nums text-zinc-500">
                      {c.correct}/{c.total} · {pct(ratio)}
                    </span>
                  </div>
                  <ProgressBar value={ratio} tone={ratio >= result.passingScore ? "emerald" : ratio >= 0.5 ? "amber" : "red"} />
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        {incorrectCount > 0 && (
          <ButtonLink href={certHref(certId, `/practice?retry=${encodeURIComponent(record.id)}`)}>
            Practise the {incorrectCount} missed {incorrectCount === 1 ? "question" : "questions"}
          </ButtonLink>
        )}
        <ButtonLink href={certHref(certId, isMock ? "/exam" : "/practice")} variant="secondary">
          {isMock ? "New mock exam" : "New practice session"}
        </ButtonLink>
        <ButtonLink href={certHref(certId, "/progress")} variant="ghost">
          Progress
        </ButtonLink>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Review answers</h2>
          <div className="flex rounded-lg border border-zinc-200 p-0.5 text-sm dark:border-zinc-800">
            {(
              [
                ["all", `All (${record.questions.length})`],
                ["incorrect", `Incorrect (${incorrectCount})`],
                ["flagged", `Flagged (${record.flagged.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={cn(
                  "rounded-md px-3 py-1",
                  filter === key ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 dark:text-zinc-400",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {items.length === 0 && <p className="text-sm text-zinc-500">Nothing to show here.</p>}
          {items.map(({ q, i, f }) => (
            <Card key={q.id}>
              <QuestionView
                question={q}
                number={i + 1}
                total={record.questions.length}
                chapterTitle={chapterTitle.get(q.chapter)}
                selected={record.answers[q.id] ?? []}
                feedback={f}
                flagged={record.flagged.includes(q.id)}
              />
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

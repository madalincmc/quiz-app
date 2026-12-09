"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, ButtonLink, Card, PageTitle, ProgressBar, pct } from "@/components/ui";
import type { CertInfo, ChapterSummary } from "@/lib/exam/types";
import { certHref } from "@/lib/routes";
import { clearHistory, missedQuestionIds, useHistory, type AttemptRecord } from "@/lib/storage/store";

/** Mastery = share of seen questions whose most recent answer was correct. */
function chapterMastery(history: AttemptRecord[], chapters: ChapterSummary[]) {
  const latest = new Map<string, { chapter: string; correct: boolean }>();
  for (const r of history) {
    const chapterOf = new Map(r.questions.map((q) => [q.id, q.chapter]));
    for (const f of r.result.feedback) {
      if (!latest.has(f.questionId)) latest.set(f.questionId, { chapter: chapterOf.get(f.questionId) ?? "", correct: f.correct });
    }
  }
  return chapters.map((c) => {
    const seen = [...latest.values()].filter((v) => v.chapter === c.id);
    const correct = seen.filter((v) => v.correct).length;
    return { ...c, seen: seen.length, correct, mastery: seen.length ? correct / seen.length : 0 };
  });
}

export function ProgressView({ cert, chapters }: { cert: CertInfo; chapters: ChapterSummary[] }) {
  const history = useHistory(cert.id);
  const [confirmClear, setConfirmClear] = useState(false);

  if (history === undefined) return null;

  if (!history.length) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageTitle title="Progress" />
        <Card className="text-center">
          <p className="font-medium">No attempts yet.</p>
          <p className="mt-1 text-sm text-zinc-500">Take a mock exam or a practice session and your results will show up here.</p>
          <div className="mt-4 flex justify-center gap-3">
            <ButtonLink href={certHref(cert.id, "/exam")}>Mock exam</ButtonLink>
            <ButtonLink href={certHref(cert.id, "/practice")} variant="secondary">
              Practice
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  const mocks = history.filter((r) => r.mode === "mock");
  const best = mocks.length ? Math.max(...mocks.map((r) => r.result.score)) : null;
  const recent = mocks.slice(0, 5);
  const avgRecent = recent.length ? recent.reduce((s, r) => s + r.result.score, 0) / recent.length : null;
  const mastery = chapterMastery(history, chapters);
  const missed = missedQuestionIds(history);
  const totalQuestions = chapters.reduce((s, c) => s + c.questionCount, 0);
  const seenTotal = mastery.reduce((s, c) => s + c.seen, 0);

  return (
    <div className="space-y-8">
      <PageTitle title="Progress" subtitle={`${cert.title} · saved in this browser.`} />

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: "mock exams taken", value: String(mocks.length) },
          { label: "best mock score", value: best === null ? "–" : pct(best) },
          { label: "average of last 5 mocks", value: avgRecent === null ? "–" : pct(avgRecent) },
          { label: "of the question bank seen", value: pct(totalQuestions ? seenTotal / totalQuestions : 0) },
        ].map((s) => (
          <Card key={s.label}>
            <p className="text-2xl font-semibold tabular-nums">{s.value}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold">Chapter mastery</h2>
          <div className="space-y-4">
            {[...mastery]
              .sort((a, b) => (a.seen && b.seen ? a.mastery - b.mastery : b.seen - a.seen))
              .map((c) => (
                <div key={c.id}>
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <Link href={certHref(cert.id, `/practice?chapter=${c.id}`)} className="hover:underline">
                      {c.title}
                    </Link>
                    <span className="shrink-0 tabular-nums text-zinc-500">
                      {c.seen ? `${pct(c.mastery)} · ${c.seen}/${c.questionCount} seen` : "not started"}
                    </span>
                  </div>
                  <ProgressBar
                    value={c.mastery}
                    tone={c.mastery >= cert.exam.passingScore ? "emerald" : c.mastery >= 0.5 ? "amber" : "red"}
                  />
                </div>
              ))}
          </div>
          <p className="mt-4 text-xs text-zinc-500">Based on your most recent answer to each question. Weakest chapters first.</p>
        </Card>

        <Card className="flex flex-col">
          <h2 className="mb-2 font-semibold">Missed questions</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {missed.length
              ? `${missed.length} ${missed.length === 1 ? "question" : "questions"} you got wrong last time you saw ${missed.length === 1 ? "it" : "them"}.`
              : "Nothing to retry. Every question you've seen was answered correctly the last time."}
          </p>
          {missed.length > 0 && (
            <ButtonLink href={certHref(cert.id, "/practice?missed=all")} className="mt-4 self-start">
              Practise missed questions
            </ButtonLink>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-4 font-semibold">History</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {history.map((r) => (
            <li key={r.id}>
              <Link href={certHref(cert.id, `/results?id=${encodeURIComponent(r.id)}`)} className="flex items-center justify-between gap-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <div>
                  <p className="font-medium">{r.label}</p>
                  <p className="text-xs text-zinc-500">
                    {new Date(r.finishedAt).toLocaleString()} · {r.result.total} questions
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {r.mode === "mock" && <Badge tone={r.result.passed ? "emerald" : "red"}>{r.result.passed ? "Pass" : "Fail"}</Badge>}
                  <span className="w-12 text-right font-semibold tabular-nums">{pct(r.result.score)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex items-center gap-3">
        {confirmClear ? (
          <>
            <span className="text-sm text-zinc-600 dark:text-zinc-400">Delete all history from this browser?</span>
            <Button
              variant="danger"
              onClick={() => {
                clearHistory(cert.id);
                setConfirmClear(false);
              }}
            >
              Delete
            </Button>
            <Button variant="ghost" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmClear(true)}>
            Clear history
          </Button>
        )}
      </div>
    </div>
  );
}

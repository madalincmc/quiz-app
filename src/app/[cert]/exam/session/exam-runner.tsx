"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { gradeAttempt } from "@/actions/quiz";
import { QuestionView, toggleSelection } from "@/components/question-view";
import { Button, ButtonLink, Card, cn } from "@/components/ui";
import { certHref } from "@/lib/routes";
import { useNow } from "@/lib/use-now";
import { addAttempt, clearActiveExam, getActiveExam, saveActiveExam, useActiveExam, type ActiveExam } from "@/lib/storage/store";

function formatTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function ExamRunner({ certId }: { certId: string }) {
  const router = useRouter();
  const exam = useActiveExam(certId);
  const now = useNow();
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  const update = useCallback((fn: (e: ActiveExam) => ActiveExam) => {
    const current = getActiveExam(certId);
    if (current) saveActiveExam(certId, fn(current));
  }, [certId]);

  const submit = useCallback(async () => {
    const current = getActiveExam(certId);
    if (!current || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const result = await gradeAttempt({
        certId,
        questionIds: current.questions.map((q) => q.id),
        answers: current.answers,
      });
      const id = current.id;
      addAttempt(certId, {
        id,
        mode: "mock",
        label: "Mock exam",
        startedAt: current.startedAt,
        finishedAt: Math.min(Date.now(), current.endsAt),
        questions: current.questions,
        answers: current.answers,
        flagged: current.flagged,
        result,
      });
      clearActiveExam(certId);
      router.replace(certHref(certId, `/results?id=${encodeURIComponent(id)}`));
    } catch {
      submittedRef.current = false;
      setSubmitting(false);
      setError("Could not submit your exam. Check your connection and try again — your answers are saved.");
    }
  }, [router, certId]);

  // Countdown + auto-submit when time is up
  useEffect(() => {
    const id = setInterval(() => {
      const current = getActiveExam(certId);
      if (current && Date.now() >= current.endsAt) void submit();
    }, 1000);
    return () => clearInterval(id);
  }, [submit, certId]);
  const timeLeft = exam && now ? exam.endsAt - now : null;

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || reviewing || submitting) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const ex = getActiveExam(certId);
      if (!ex) return;
      const q = ex.questions[ex.current];
      if (/^[1-8]$/.test(e.key)) {
        const opt = q.options[Number(e.key) - 1];
        if (opt) update((x) => ({ ...x, answers: { ...x.answers, [q.id]: toggleSelection(q, x.answers[q.id] ?? [], opt.id) } }));
      } else if (e.key === "f" || e.key === "F") {
        update((x) => ({ ...x, flagged: x.flagged.includes(q.id) ? x.flagged.filter((id) => id !== q.id) : [...x.flagged, q.id] }));
      } else if (e.key === "ArrowRight") {
        update((x) => ({ ...x, current: Math.min(x.questions.length - 1, x.current + 1) }));
      } else if (e.key === "ArrowLeft") {
        update((x) => ({ ...x, current: Math.max(0, x.current - 1) }));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [update, reviewing, submitting, certId]);

  if (exam === undefined) return null;

  if (submitting) {
    return <p className="py-20 text-center text-zinc-600 dark:text-zinc-400">Grading your exam…</p>;
  }

  if (!exam) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <p className="font-medium">No exam in progress.</p>
        <ButtonLink href={certHref(certId, "/exam")} className="mt-4">
          Start a mock exam
        </ButtonLink>
      </Card>
    );
  }

  const q = exam.questions[exam.current];
  const total = exam.questions.length;
  const answeredCount = exam.questions.filter((x) => exam.answers[x.id]?.length).length;
  const unanswered = exam.questions.map((x, i) => ({ x, i })).filter(({ x }) => !exam.answers[x.id]?.length);
  const flagged = exam.questions.map((x, i) => ({ x, i })).filter(({ x }) => exam.flagged.includes(x.id));
  const isFlagged = exam.flagged.includes(q.id);
  const lowTime = timeLeft !== null && timeLeft < 5 * 60_000;

  const goTo = (i: number) => {
    update((x) => ({ ...x, current: i }));
    setReviewing(false);
  };

  const navigator = (
    <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10 lg:grid-cols-7">
      {exam.questions.map((x, i) => {
        const answered = !!exam.answers[x.id]?.length;
        const fl = exam.flagged.includes(x.id);
        return (
          <button
            key={x.id}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Question ${i + 1}${answered ? ", answered" : ""}${fl ? ", flagged" : ""}`}
            aria-current={i === exam.current && !reviewing ? "step" : undefined}
            className={cn(
              "relative flex h-8 items-center justify-center rounded-md border text-xs font-medium",
              answered
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
              i === exam.current && !reviewing && "ring-2 ring-zinc-900 ring-offset-1 dark:ring-zinc-100 dark:ring-offset-zinc-950",
            )}
          >
            {i + 1}
            {fl && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500 dark:border-zinc-950" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      <div className="sticky top-14 z-10 -mx-4 mb-6 border-b border-zinc-200 bg-zinc-50/90 px-4 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="flex items-center justify-between gap-4">
          <div className="text-sm text-zinc-600 dark:text-zinc-400">
            {answeredCount}/{total} answered
          </div>
          <div
            className={cn("font-mono text-lg font-semibold tabular-nums", lowTime && "text-red-600 dark:text-red-400")}
            role="timer"
            aria-label="Time remaining"
          >
            {timeLeft === null ? "--:--" : formatTime(timeLeft)}
          </div>
          <Button variant="secondary" onClick={() => setReviewing(true)} className="py-1.5">
            Review &amp; submit
          </Button>
        </div>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

      {reviewing ? (
        <Card className="mx-auto max-w-2xl">
          <h2 className="text-lg font-semibold">Review before submitting</h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-800">
              <p className="text-xl font-semibold">{answeredCount}</p>
              <p className="text-xs text-zinc-500">answered</p>
            </div>
            <div className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-800">
              <p className="text-xl font-semibold">{unanswered.length}</p>
              <p className="text-xs text-zinc-500">unanswered</p>
            </div>
            <div className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-800">
              <p className="text-xl font-semibold">{flagged.length}</p>
              <p className="text-xs text-zinc-500">flagged</p>
            </div>
          </div>

          {[
            { label: "Unanswered", items: unanswered },
            { label: "Flagged", items: flagged },
          ].map(
            (group) =>
              group.items.length > 0 && (
                <div key={group.label} className="mt-5">
                  <p className="mb-2 text-sm font-medium">{group.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map(({ x, i }) => (
                      <button
                        key={x.id}
                        type="button"
                        onClick={() => goTo(i)}
                        className="h-8 min-w-8 rounded-md border border-zinc-300 px-2 text-xs hover:border-emerald-600 dark:border-zinc-700"
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              ),
          )}

          {unanswered.length > 0 && (
            <p className="mt-5 text-sm text-amber-700 dark:text-amber-400">
              {unanswered.length} unanswered {unanswered.length === 1 ? "question counts" : "questions count"} as wrong.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => void submit()} disabled={submitting}>
              Submit exam
            </Button>
            <Button variant="secondary" onClick={() => setReviewing(false)}>
              Back to questions
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div>
            <Card>
              <QuestionView
                key={q.id}
                question={q}
                number={exam.current + 1}
                total={total}
                selected={exam.answers[q.id] ?? []}
                flagged={isFlagged}
                onChange={(sel) => update((x) => ({ ...x, answers: { ...x.answers, [q.id]: sel } }))}
              />
            </Card>
            <div className="mt-4 flex items-center justify-between gap-2">
              <Button variant="secondary" onClick={() => goTo(exam.current - 1)} disabled={exam.current === 0}>
                ← Previous
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  update((x) => ({
                    ...x,
                    flagged: isFlagged ? x.flagged.filter((id) => id !== q.id) : [...x.flagged, q.id],
                  }))
                }
              >
                {isFlagged ? "★ Unflag" : "☆ Flag for review"}
              </Button>
              {exam.current < total - 1 ? (
                <Button onClick={() => goTo(exam.current + 1)}>Next →</Button>
              ) : (
                <Button onClick={() => setReviewing(true)}>Review &amp; submit</Button>
              )}
            </div>
          </div>
          <aside className="lg:sticky lg:top-32 lg:self-start">
            <Card className="p-4">
              <p className="mb-3 text-sm font-medium">Questions</p>
              {navigator}
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Answered
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Flagged
                </span>
              </div>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}

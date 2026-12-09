"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { checkAnswer, gradeAttempt, startPractice } from "@/actions/quiz";
import { QuestionView, toggleSelection } from "@/components/question-view";
import { Button, Card, PageTitle, ProgressBar, cn } from "@/components/ui";
import type { Answers, CertInfo, ChapterSummary, PublicQuestion, QuestionFeedback } from "@/lib/exam/types";
import { certHref } from "@/lib/routes";
import { addAttempt, missedQuestionIds, newId, seenQuestionIds, useHistory } from "@/lib/storage/store";

type Session = {
  id: string;
  label: string;
  startedAt: number;
  questions: PublicQuestion[];
  answers: Answers;
  feedback: Record<string, QuestionFeedback>;
  index: number;
};

export function Practice({ cert, chapters }: { cert: CertInfo; chapters: ChapterSummary[] }) {
  const [session, setSession] = useState<Session | null>(null);
  return session ? (
    <PracticeRunner cert={cert} session={session} setSession={setSession} chapters={chapters} />
  ) : (
    <PracticeSetup cert={cert} chapters={chapters} onStart={setSession} />
  );
}

// ---- setup ----------------------------------------------------------------------------------

function PracticeSetup({
  cert,
  chapters,
  onStart,
}: {
  cert: CertInfo;
  chapters: ChapterSummary[];
  onStart: (s: Session) => void;
}) {
  const params = useSearchParams();
  const history = useHistory(cert.id);
  const preselected = params.get("chapter");
  const retryId = params.get("retry");
  const missedAll = params.get("missed") === "all";

  const [selected, setSelected] = useState<string[]>(() =>
    preselected && chapters.some((c) => c.id === preselected) ? [preselected] : chapters.map((c) => c.id),
  );
  const [size, setSize] = useState<number | "all">(cert.practiceSizes[0]);
  const [unseenFirst, setUnseenFirst] = useState(true);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const available = chapters.filter((c) => selected.includes(c.id)).reduce((s, c) => s + c.questionCount, 0);

  // Retry mode: a specific set of question ids
  let retry: { label: string; ids: string[] } | null = null;
  if (history && retryId) {
    const rec = history.find((r) => r.id === retryId);
    if (rec) retry = { label: `Missed questions from ${rec.label.toLowerCase()}`, ids: rec.result.feedback.filter((f) => !f.correct).map((f) => f.questionId) };
  } else if (history && missedAll) {
    retry = { label: "All missed questions", ids: missedQuestionIds(history) };
  }

  function launch(label: string, request: Omit<Parameters<typeof startPractice>[0], "certId">) {
    setError(null);
    startTransition(async () => {
      try {
        const questions = await startPractice({ ...request, certId: cert.id });
        if (!questions.length) {
          setError("No questions found for this selection.");
          return;
        }
        onStart({ id: newId(), label, startedAt: Date.now(), questions, answers: {}, feedback: {}, index: 0 });
      } catch {
        setError("Could not load questions. Please try again.");
      }
    });
  }

  if ((retryId || missedAll) && history === undefined) return null;

  if (retry) {
    const { label, ids } = retry;
    return (
      <div className="mx-auto max-w-2xl">
        <PageTitle title="Practice" subtitle={label} />
        <Card>
          {ids.length ? (
            <>
              <p>
                {ids.length} {ids.length === 1 ? "question" : "questions"}, with instant feedback after each one.
              </p>
              <Button className="mt-4" disabled={pending} onClick={() => launch(label, { questionIds: ids, count: ids.length })}>
                {pending ? "Loading…" : "Start"}
              </Button>
            </>
          ) : (
            <p>No missed questions. Nice work!</p>
          )}
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </Card>
      </div>
    );
  }

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const allSelected = selected.length === chapters.length;
  const count = size === "all" ? available : Math.min(size, available);

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Practice by chapter" subtitle="Instant feedback and explanations after every question." />
      <Card className="space-y-6">
        <fieldset>
          <div className="mb-2 flex items-center justify-between">
            <legend className="font-medium">Chapters</legend>
            <button
              type="button"
              className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
              onClick={() => setSelected(allSelected ? [] : chapters.map((c) => c.id))}
            >
              {allSelected ? "Clear all" : "Select all"}
            </button>
          </div>
          <div className="space-y-2">
            {chapters.map((c) => (
              <label
                key={c.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border p-3",
                  selected.includes(c.id)
                    ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30"
                    : "border-zinc-200 dark:border-zinc-800",
                )}
              >
                <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
                <span className="flex-1">{c.title}</span>
                <span className="text-xs text-zinc-500">{c.questionCount} questions</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-medium">Number of questions</legend>
          <div className="flex flex-wrap gap-2">
            {[...cert.practiceSizes, "all" as const].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={size === s}
                onClick={() => setSize(s)}
                className={cn(
                  "rounded-lg border px-4 py-1.5 text-sm",
                  size === s ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700",
                )}
              >
                {s === "all" ? "All" : s}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={unseenFirst} onChange={(e) => setUnseenFirst(e.target.checked)} />
          Show questions I haven&apos;t seen yet first
        </label>

        <div>
          <Button
            disabled={pending || count === 0}
            onClick={() => {
              const label =
                selected.length === 1 ? chapters.find((c) => c.id === selected[0])!.title : allSelected ? "All chapters" : `${selected.length} chapters`;
              launch(label, { chapterIds: selected, count, seenIds: unseenFirst ? seenQuestionIds(cert.id) : undefined });
            }}
          >
            {pending ? "Loading…" : `Start ${count} ${count === 1 ? "question" : "questions"}`}
          </Button>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>
      </Card>
    </div>
  );
}

// ---- runner ---------------------------------------------------------------------------------

function PracticeRunner({
  cert,
  session,
  setSession,
  chapters,
}: {
  cert: CertInfo;
  session: Session;
  setSession: (s: Session | null) => void;
  chapters: ChapterSummary[];
}) {
  const router = useRouter();
  const [checking, startCheck] = useTransition();
  const [finishing, startFinish] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const q = session.questions[session.index];
  const selected = session.answers[q.id] ?? [];
  const fb = session.feedback[q.id];
  const total = session.questions.length;
  const isLast = session.index === total - 1;
  const done = Object.keys(session.feedback).length;
  const correctSoFar = Object.values(session.feedback).filter((f) => f.correct).length;
  const chapterTitle = chapters.find((c) => c.id === q.chapter)?.title;
  const canCheck = selected.length === q.selectCount;

  function check() {
    if (!canCheck || fb) return;
    setError(null);
    startCheck(async () => {
      try {
        const f = await checkAnswer({ certId: cert.id, questionId: q.id, selected });
        setSession({ ...session, feedback: { ...session.feedback, [q.id]: f } });
      } catch {
        setError("Could not check your answer. Please try again.");
      }
    });
  }

  function finish() {
    setError(null);
    startFinish(async () => {
      try {
        const answered = session.questions.filter((x) => session.feedback[x.id]);
        const result = await gradeAttempt({ certId: cert.id, questionIds: answered.map((x) => x.id), answers: session.answers });
        addAttempt(cert.id, {
          id: session.id,
          mode: "practice",
          label: session.label,
          startedAt: session.startedAt,
          finishedAt: Date.now(),
          questions: answered,
          answers: session.answers,
          flagged: [],
          result,
        });
        router.push(certHref(cert.id, `/results?id=${encodeURIComponent(session.id)}`));
      } catch {
        setError("Could not save your results. Please try again.");
      }
    });
  }

  function next() {
    if (isLast) finish();
    else setSession({ ...session, index: session.index + 1 });
  }

  // Keyboard: 1–8 select, Enter check / next
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-8]$/.test(e.key) && !fb) {
        const opt = q.options[Number(e.key) - 1];
        if (!opt) return;
        const sel = toggleSelection(q, session.answers[q.id] ?? [], opt.id);
        setSession({ ...session, answers: { ...session.answers, [q.id]: sel } });
      } else if (e.key === "Enter" && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        if (fb) next();
        else check();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-4 text-sm text-zinc-600 dark:text-zinc-400">
        <span>{session.label}</span>
        <span className="tabular-nums">
          {correctSoFar}/{done} correct
        </span>
      </div>
      <ProgressBar value={done / total} className="mb-6" />

      <Card>
        <QuestionView
          key={q.id}
          question={q}
          number={session.index + 1}
          total={total}
          chapterTitle={chapterTitle}
          selected={selected}
          feedback={fb}
          onChange={(sel) => setSession({ ...session, answers: { ...session.answers, [q.id]: sel } })}
        />
      </Card>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => (done ? finish() : setSession(null))} disabled={finishing}>
          {done ? "End session" : "Cancel"}
        </Button>
        {fb ? (
          <Button onClick={next} disabled={finishing}>
            {isLast ? (finishing ? "Saving…" : "See results") : "Next question →"}
          </Button>
        ) : (
          <Button onClick={check} disabled={!canCheck || checking}>
            {checking ? "Checking…" : "Check answer"}
          </Button>
        )}
      </div>
    </div>
  );
}

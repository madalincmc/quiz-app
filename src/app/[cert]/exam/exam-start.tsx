"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { startMockExam } from "@/actions/quiz";
import { Button } from "@/components/ui";
import type { CertInfo } from "@/lib/exam/types";
import { certHref } from "@/lib/routes";
import { useNow } from "@/lib/use-now";
import { clearActiveExam, newId, saveActiveExam, seenQuestionIds, useActiveExam } from "@/lib/storage/store";

export function ExamStart({ cert }: { cert: CertInfo }) {
  const router = useRouter();
  const active = useActiveExam(cert.id);
  const [pending, startTransition] = useTransition();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  function begin() {
    setError(null);
    startTransition(async () => {
      try {
        const questions = await startMockExam({ certId: cert.id, seenIds: seenQuestionIds(cert.id) });
        if (!questions.length) throw new Error("The question bank is empty.");
        const now = Date.now();
        saveActiveExam(cert.id, {
          id: newId(),
          startedAt: now,
          endsAt: now + cert.exam.durationMinutes * 60_000,
          questions,
          answers: {},
          flagged: [],
          current: 0,
        });
        router.push(certHref(cert.id, "/exam/session"));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not start the exam.");
      }
    });
  }

  if (active === undefined || now === null) return <div className="h-10" />;

  if (active && !confirmDiscard) {
    const answered = Object.values(active.answers).filter((a) => a.length).length;
    const minsLeft = Math.max(0, Math.ceil((active.endsAt - now) / 60_000));
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-700 dark:text-zinc-300">
          You have an exam in progress: {answered} of {active.questions.length} answered,{" "}
          {minsLeft > 0 ? `${minsLeft} min left` : "time is up"}.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => router.push(certHref(cert.id, "/exam/session"))}>{minsLeft > 0 ? "Resume exam" : "See results"}</Button>
          <Button variant="secondary" onClick={() => setConfirmDiscard(true)}>
            Start a new exam
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {confirmDiscard && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Starting a new exam discards the one in progress.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() => {
            if (confirmDiscard) clearActiveExam(cert.id);
            begin();
          }}
          disabled={pending}
        >
          {pending ? "Preparing questions…" : confirmDiscard ? "Discard and start new exam" : "Begin exam"}
        </Button>
        {confirmDiscard && (
          <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>
            Cancel
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

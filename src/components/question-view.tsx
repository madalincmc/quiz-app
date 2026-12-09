"use client";

import type { PublicQuestion, QuestionFeedback } from "@/lib/exam/types";
import { Markdown } from "./markdown";
import { Badge, cn } from "./ui";

const LETTERS = "ABCDEFGH";

export function toggleSelection(q: PublicQuestion, selected: string[], optionId: string): string[] {
  if (q.selectCount === 1) return [optionId];
  if (selected.includes(optionId)) return selected.filter((id) => id !== optionId);
  if (selected.length >= q.selectCount) return selected; // already at the limit
  return [...selected, optionId];
}

export function QuestionView({
  question,
  number,
  total,
  chapterTitle,
  selected,
  onChange,
  feedback,
  flagged,
}: {
  question: PublicQuestion;
  number: number;
  total: number;
  chapterTitle?: string;
  selected: string[];
  onChange?: (selected: string[]) => void;
  /** When present, the question is locked and the answer is revealed. */
  feedback?: QuestionFeedback;
  flagged?: boolean;
}) {
  const locked = !!feedback || !onChange;
  const multi = question.selectCount > 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">
          Question {number} of {total}
        </span>
        {chapterTitle && <Badge>{chapterTitle}</Badge>}
        {flagged && <Badge tone="amber">Flagged</Badge>}
      </div>

      <Markdown className="text-lg">{question.stem}</Markdown>

      <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400" id={`hint-${question.id}`}>
        {multi ? `Select ${question.selectCount}.` : "Select one."}
      </p>

      <div
        role={multi ? "group" : "radiogroup"}
        aria-describedby={`hint-${question.id}`}
        className="mt-3 space-y-2"
      >
        {question.options.map((opt, i) => {
          const isSelected = selected.includes(opt.id);
          const isCorrect = feedback?.correctOptionIds.includes(opt.id);
          const state = !feedback
            ? isSelected
              ? "selected"
              : "idle"
            : isCorrect
              ? "correct"
              : isSelected
                ? "wrong"
                : "idle";

          return (
            <button
              key={opt.id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={isSelected}
              disabled={locked}
              onClick={() => onChange?.(toggleSelection(question, selected, opt.id))}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
                !locked && "hover:border-zinc-400 dark:hover:border-zinc-500",
                state === "idle" && "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
                state === "selected" && "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40",
                state === "correct" && "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40",
                state === "wrong" && "border-red-500 bg-red-50 dark:bg-red-950/40",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border text-xs font-semibold",
                  multi ? "rounded-md" : "rounded-full",
                  isSelected || state === "correct"
                    ? state === "wrong"
                      ? "border-red-500 bg-red-500 text-white"
                      : "border-emerald-600 bg-emerald-600 text-white"
                    : "border-zinc-300 text-zinc-500 dark:border-zinc-600",
                )}
              >
                {LETTERS[i]}
              </span>
              <span className="flex-1">
                <Markdown>{opt.text}</Markdown>
                {feedback?.optionExplanations?.[opt.id] && (
                  <span className="mt-1.5 block text-sm text-zinc-600 dark:text-zinc-400">
                    <Markdown>{feedback.optionExplanations[opt.id]}</Markdown>
                  </span>
                )}
              </span>
              {state === "correct" && <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Correct</span>}
              {state === "wrong" && <span className="text-sm font-medium text-red-600 dark:text-red-400">Your answer</span>}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={cn(
            "mt-4 rounded-lg border p-4",
            feedback.correct
              ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30"
              : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30",
          )}
        >
          <p className="mb-1 font-semibold">
            {feedback.correct ? "Correct" : selected.length ? "Incorrect" : "Not answered"}
          </p>
          <Markdown className="text-sm">{feedback.explanation}</Markdown>
          {!!feedback.references?.length && (
            <div className="mt-3 text-sm">
              <p className="font-medium">References</p>
              <ul className="mt-1 space-y-0.5">
                {feedback.references.map((url) => (
                  <li key={url} className="truncate">
                    <a href={url} target="_blank" rel="noreferrer" className="text-emerald-700 underline dark:text-emerald-400">
                      {url.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

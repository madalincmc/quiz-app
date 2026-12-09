"use client";

import { useSyncExternalStore } from "react";
import type { Answers, GradeResult, PublicQuestion } from "@/lib/exam/types";

/**
 * Browser persistence (v1). Everything goes through this module, so moving to
 * accounts + a database later means replacing this file, not the UI.
 */

export type ActiveExam = {
  id: string;
  startedAt: number;
  endsAt: number;
  questions: PublicQuestion[];
  answers: Answers;
  flagged: string[];
  current: number;
};

export type AttemptRecord = {
  id: string;
  mode: "mock" | "practice";
  label: string;
  startedAt: number;
  finishedAt: number;
  questions: PublicQuestion[];
  answers: Answers;
  flagged: string[];
  result: GradeResult;
};

const KEYS = {
  activeExam: "quiz:v1:active-exam",
  history: "quiz:v1:history",
} as const;

const MAX_HISTORY = 50;

// ---- tiny external store over localStorage -------------------------------------------

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith("quiz:")) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return fallback;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = fallback;
  if (raw) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error("Could not save progress", err);
  }
  emit();
}

const EMPTY_HISTORY: AttemptRecord[] = [];

/** `undefined` while rendering on the server / before hydration. */
function useStored<T>(key: string, fallback: T): T | undefined {
  return useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => undefined,
  );
}

// ---- public API -------------------------------------------------------------------------

export const useActiveExam = () => useStored<ActiveExam | null>(KEYS.activeExam, null);
export const useHistory = () => useStored<AttemptRecord[]>(KEYS.history, EMPTY_HISTORY);

export const getActiveExam = () => read<ActiveExam | null>(KEYS.activeExam, null);
export const saveActiveExam = (exam: ActiveExam) => write(KEYS.activeExam, exam);
export const clearActiveExam = () => write(KEYS.activeExam, null);

export const getHistory = () => read<AttemptRecord[]>(KEYS.history, EMPTY_HISTORY);

export function addAttempt(record: AttemptRecord) {
  write(KEYS.history, [record, ...getHistory().filter((r) => r.id !== record.id)].slice(0, MAX_HISTORY));
}

export function clearHistory() {
  write(KEYS.history, null);
}

/** Every question id the user has already been shown. */
export function seenQuestionIds(): string[] {
  return [...new Set(getHistory().flatMap((r) => r.questions.map((q) => q.id)))];
}

/** Ids the user most recently answered incorrectly (and has not since answered correctly). */
export function missedQuestionIds(history: AttemptRecord[] = getHistory()): string[] {
  const latest = new Map<string, boolean>();
  // history is newest-first; the first verdict seen for a question is the latest one
  for (const r of history) {
    for (const f of r.result.feedback) {
      if (!latest.has(f.questionId)) latest.set(f.questionId, f.correct);
    }
  }
  return [...latest].filter(([, ok]) => !ok).map(([id]) => id);
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

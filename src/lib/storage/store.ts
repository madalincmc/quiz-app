"use client";

import { useSyncExternalStore } from "react";
import type { Answers, GradeResult, PublicQuestion } from "@/lib/exam/types";

/**
 * Browser persistence (v2: one namespace per certification). Everything goes through
 * this module, so moving to accounts + a database later means replacing this file,
 * not the UI.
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

const keys = (certId: string) => ({
  activeExam: `quiz:v2:${certId}:active-exam`,
  history: `quiz:v2:${certId}:history`,
});

/** Before certifications had their own namespace, everything belonged to this one. */
const LEGACY_CERT_ID = "claude-associate-foundations";
const LEGACY_KEYS = { activeExam: "quiz:v1:active-exam", history: "quiz:v1:history" } as const;
let migrated = false;

/** Moves v1 data into the legacy certification's namespace, once per page load. */
function migrateLegacy() {
  if (migrated) return;
  migrated = true;
  try {
    const ls = window.localStorage;
    const target = keys(LEGACY_CERT_ID);
    for (const name of ["activeExam", "history"] as const) {
      const old = ls.getItem(LEGACY_KEYS[name]);
      if (old === null) continue;
      if (ls.getItem(target[name]) === null) ls.setItem(target[name], old);
      ls.removeItem(LEGACY_KEYS[name]);
    }
  } catch {
    // Storage unavailable (private mode, quota): nothing to migrate.
  }
}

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
  migrateLegacy();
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

// Every function takes the certification id: progress is kept per certification.

export const useActiveExam = (certId: string) => useStored<ActiveExam | null>(keys(certId).activeExam, null);
export const useHistory = (certId: string) => useStored<AttemptRecord[]>(keys(certId).history, EMPTY_HISTORY);

export const getActiveExam = (certId: string) => read<ActiveExam | null>(keys(certId).activeExam, null);
export const saveActiveExam = (certId: string, exam: ActiveExam) => write(keys(certId).activeExam, exam);
export const clearActiveExam = (certId: string) => write(keys(certId).activeExam, null);

export const getHistory = (certId: string) => read<AttemptRecord[]>(keys(certId).history, EMPTY_HISTORY);

export function addAttempt(certId: string, record: AttemptRecord) {
  write(keys(certId).history, [record, ...getHistory(certId).filter((r) => r.id !== record.id)].slice(0, MAX_HISTORY));
}

export function clearHistory(certId: string) {
  write(keys(certId).history, null);
}

/** Every question id the user has already been shown in this certification. */
export function seenQuestionIds(certId: string): string[] {
  return [...new Set(getHistory(certId).flatMap((r) => r.questions.map((q) => q.id)))];
}

/** Ids the user most recently answered incorrectly (and has not since answered correctly). */
export function missedQuestionIds(history: AttemptRecord[]): string[] {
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

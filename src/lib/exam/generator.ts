import type { Chapter, Question } from "@/lib/content/schema";
import type { PublicQuestion } from "./types";

export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Splits `total` across chapters in proportion to their weight (largest remainder method),
 * never asking a chapter for more questions than it has. A shortfall in one chapter is
 * redistributed to chapters that still have questions left.
 */
export function allocateByWeight(
  chapters: { id: string; weight: number; available: number }[],
  total: number,
): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(chapters.map((c) => [c.id, 0]));
  let remaining = Math.min(total, chapters.reduce((s, c) => s + c.available, 0));

  while (remaining > 0) {
    const open = chapters.filter((c) => counts[c.id] < c.available);
    const weightSum = open.reduce((s, c) => s + c.weight, 0);
    if (!open.length || weightSum <= 0) break;

    const shares = open.map((c) => {
      const exact = (c.weight / weightSum) * remaining;
      return { c, floor: Math.floor(exact), rest: exact - Math.floor(exact) };
    });
    let leftover = remaining - shares.reduce((s, x) => s + x.floor, 0);
    shares.sort((x, y) => y.rest - x.rest);
    for (const s of shares) {
      const extra = leftover > 0 ? 1 : 0;
      leftover -= extra;
      const room = s.c.available - counts[s.c.id];
      const add = Math.min(room, s.floor + extra);
      counts[s.c.id] += add;
      remaining -= add;
    }
  }
  return counts;
}

/** Picks `count` questions, preferring ones not in `seen`. */
function pickPreferUnseen(pool: Question[], count: number, rng: Rng, seen?: ReadonlySet<string>): Question[] {
  if (!seen?.size) return shuffle(pool, rng).slice(0, count);
  const unseen = shuffle(pool.filter((q) => !seen.has(q.id)), rng);
  const old = shuffle(pool.filter((q) => seen.has(q.id)), rng);
  return [...unseen, ...old].slice(0, count);
}

export function buildMockExam(
  chapters: Chapter[],
  questions: Question[],
  count: number,
  rng: Rng = Math.random,
  seen?: ReadonlySet<string>,
): Question[] {
  const byChapter = new Map<string, Question[]>();
  for (const q of questions) byChapter.set(q.chapter, [...(byChapter.get(q.chapter) ?? []), q]);

  const allocation = allocateByWeight(
    chapters.map((c) => ({ id: c.id, weight: c.examWeight, available: byChapter.get(c.id)?.length ?? 0 })),
    count,
  );
  const picked = chapters.flatMap((c) => pickPreferUnseen(byChapter.get(c.id) ?? [], allocation[c.id], rng, seen));
  return shuffle(picked, rng);
}

export function buildPractice(
  questions: Question[],
  opts: { chapterIds?: string[]; questionIds?: string[]; count: number },
  rng: Rng = Math.random,
  seen?: ReadonlySet<string>,
): Question[] {
  let pool = questions;
  if (opts.questionIds?.length) {
    const wanted = new Set(opts.questionIds);
    pool = pool.filter((q) => wanted.has(q.id));
  } else if (opts.chapterIds?.length) {
    const wanted = new Set(opts.chapterIds);
    pool = pool.filter((q) => wanted.has(q.chapter));
  }
  return pickPreferUnseen(pool, opts.count, rng, seen);
}

/** Strips the answer key and shuffles the options. */
export function toPublicQuestion(q: Question, rng: Rng = Math.random): PublicQuestion {
  return {
    id: q.id,
    chapter: q.chapter,
    type: q.type,
    stem: q.stem,
    options: shuffle(q.options, rng).map((o) => ({ id: o.id, text: o.text })),
    selectCount: q.correct.length,
  };
}

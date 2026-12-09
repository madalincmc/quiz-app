import "server-only";
import { rawChapters, rawQuestions } from "@/content";
import { validateBank, type Chapter, type Question } from "./schema";
import type { ChapterSummary } from "@/lib/exam/types";

// Validated once per server instance. An invalid bank fails the build.
const bank = validateBank(rawChapters, rawQuestions);

export const chapters: Chapter[] = [...bank.chapters].sort((a, b) => a.order - b.order);
export const questions: Question[] = bank.questions;
export const questionsById: ReadonlyMap<string, Question> = new Map(questions.map((q) => [q.id, q]));

export function chapterSummaries(): ChapterSummary[] {
  return chapters.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    order: c.order,
    questionCount: questions.filter((q) => q.chapter === c.id).length,
  }));
}

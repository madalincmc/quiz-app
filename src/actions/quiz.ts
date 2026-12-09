"use server";

import { z } from "zod";
import { EXAM_CONFIG } from "@/config/exam";
import { chapters, questions, questionsById } from "@/lib/content/bank";
import { buildMockExam, buildPractice, toPublicQuestion } from "@/lib/exam/generator";
import { feedbackFor, grade } from "@/lib/exam/scoring";
import type { GradeResult, PublicQuestion, QuestionFeedback } from "@/lib/exam/types";

// Server Functions are public POST endpoints: validate every input.
const Id = z.string().max(100);
const IdList = z.array(Id).max(500);
const AnswersInput = z.record(Id, z.array(Id).max(10));

export async function startMockExam(input: { seenIds?: string[] } = {}): Promise<PublicQuestion[]> {
  const { seenIds } = z.object({ seenIds: IdList.optional() }).parse(input);
  return buildMockExam(chapters, questions, EXAM_CONFIG.questionCount, Math.random, new Set(seenIds)).map((q) =>
    toPublicQuestion(q),
  );
}

export async function startPractice(input: {
  chapterIds?: string[];
  questionIds?: string[];
  count: number;
  seenIds?: string[];
}): Promise<PublicQuestion[]> {
  const parsed = z
    .object({
      chapterIds: IdList.optional(),
      questionIds: IdList.optional(),
      count: z.number().int().min(1).max(200),
      seenIds: IdList.optional(),
    })
    .parse(input);
  return buildPractice(questions, parsed, Math.random, new Set(parsed.seenIds)).map((q) => toPublicQuestion(q));
}

export async function gradeAttempt(input: {
  questionIds: string[];
  answers: Record<string, string[]>;
}): Promise<GradeResult> {
  const { questionIds, answers } = z.object({ questionIds: IdList, answers: AnswersInput }).parse(input);
  return grade(chapters, questionsById, questionIds, answers, EXAM_CONFIG.passingScore);
}

export async function checkAnswer(input: { questionId: string; selected: string[] }): Promise<QuestionFeedback> {
  const { questionId, selected } = z.object({ questionId: Id, selected: z.array(Id).max(10) }).parse(input);
  const q = questionsById.get(questionId);
  if (!q) throw new Error("Unknown question");
  return feedbackFor(q, selected);
}

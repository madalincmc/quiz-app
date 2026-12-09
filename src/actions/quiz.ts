"use server";

import { z } from "zod";
import { getCert } from "@/lib/content/bank";
import { buildMockExam, buildPractice, toPublicQuestion } from "@/lib/exam/generator";
import { feedbackFor, grade } from "@/lib/exam/scoring";
import type { GradeResult, PublicQuestion, QuestionFeedback } from "@/lib/exam/types";

// Server Functions are public POST endpoints: validate every input.
const Id = z.string().max(100);
const IdList = z.array(Id).max(500);
const AnswersInput = z.record(Id, z.array(Id).max(10));

function certOrThrow(certId: string) {
  const cert = getCert(Id.parse(certId));
  if (!cert) throw new Error("Unknown certification");
  return cert;
}

export async function startMockExam(input: { certId: string; seenIds?: string[] }): Promise<PublicQuestion[]> {
  const { certId, seenIds } = z.object({ certId: Id, seenIds: IdList.optional() }).parse(input);
  const cert = certOrThrow(certId);
  return buildMockExam(cert.chapters, cert.questions, cert.exam.questionCount, Math.random, new Set(seenIds)).map((q) =>
    toPublicQuestion(q),
  );
}

export async function startPractice(input: {
  certId: string;
  chapterIds?: string[];
  questionIds?: string[];
  count: number;
  seenIds?: string[];
}): Promise<PublicQuestion[]> {
  const parsed = z
    .object({
      certId: Id,
      chapterIds: IdList.optional(),
      questionIds: IdList.optional(),
      count: z.number().int().min(1).max(500),
      seenIds: IdList.optional(),
    })
    .parse(input);
  const cert = certOrThrow(parsed.certId);
  return buildPractice(cert.questions, parsed, Math.random, new Set(parsed.seenIds)).map((q) => toPublicQuestion(q));
}

export async function gradeAttempt(input: {
  certId: string;
  questionIds: string[];
  answers: Record<string, string[]>;
}): Promise<GradeResult> {
  const { certId, questionIds, answers } = z.object({ certId: Id, questionIds: IdList, answers: AnswersInput }).parse(input);
  const cert = certOrThrow(certId);
  return grade(cert.chapters, cert.questionsById, questionIds, answers, cert.exam.passingScore);
}

export async function checkAnswer(input: { certId: string; questionId: string; selected: string[] }): Promise<QuestionFeedback> {
  const { certId, questionId, selected } = z
    .object({ certId: Id, questionId: Id, selected: z.array(Id).max(10) })
    .parse(input);
  const q = certOrThrow(certId).questionsById.get(questionId);
  if (!q) throw new Error("Unknown question");
  return feedbackFor(q, selected);
}

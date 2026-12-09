import type { Chapter, Question } from "@/lib/content/schema";
import type { Answers, GradeResult, QuestionFeedback } from "./types";

export function isCorrect(q: Question, selected: readonly string[] | undefined): boolean {
  if (!selected || selected.length !== q.correct.length) return false;
  const s = new Set(selected);
  return s.size === q.correct.length && q.correct.every((c) => s.has(c));
}

export function feedbackFor(q: Question, selected: readonly string[] | undefined): QuestionFeedback {
  return {
    questionId: q.id,
    correct: isCorrect(q, selected),
    correctOptionIds: [...q.correct],
    explanation: q.explanation,
    optionExplanations: Object.fromEntries(
      q.options.filter((o) => o.explanation).map((o) => [o.id, o.explanation!]),
    ),
    ...(q.references?.length ? { references: q.references } : {}),
  };
}

/** Grades an attempt. Unanswered questions count as wrong. Unknown ids are ignored. */
export function grade(
  chapters: Chapter[],
  questionsById: ReadonlyMap<string, Question>,
  questionIds: readonly string[],
  answers: Answers,
  passingScore: number,
): GradeResult {
  const qs = [...new Set(questionIds)].map((id) => questionsById.get(id)).filter((q): q is Question => !!q);
  const feedback = qs.map((q) => feedbackFor(q, answers[q.id]));
  const correct = feedback.filter((f) => f.correct).length;
  const total = qs.length;

  const byChapter = chapters
    .map((c) => {
      const inChapter = feedback.filter((_, i) => qs[i].chapter === c.id);
      return {
        chapterId: c.id,
        title: c.title,
        correct: inChapter.filter((f) => f.correct).length,
        total: inChapter.length,
      };
    })
    .filter((c) => c.total > 0);

  const score = total ? correct / total : 0;
  return { correct, total, score, passed: score >= passingScore, passingScore, byChapter, feedback };
}

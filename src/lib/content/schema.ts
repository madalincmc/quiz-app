import { z } from "zod";

export const ChapterSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "chapter id must be kebab-case"),
  title: z.string().min(1),
  description: z.string().optional(),
  order: z.number().int(),
  /** Relative share of a mock exam. Weights are normalised, so they need not sum to 1. */
  examWeight: z.number().positive(),
});

export const OptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  /** Why this option is right or wrong. Shown next to the option after answering. */
  explanation: z.string().min(1).optional(),
});

export const QuestionSchema = z
  .object({
    /** Stable id. Never reuse an id for a different question. */
    id: z.string().regex(/^[a-z0-9-]+$/, "question id must be kebab-case"),
    chapter: z.string(),
    type: z.enum(["single", "multi"]),
    /** Markdown. */
    stem: z.string().min(1),
    options: z.array(OptionSchema).min(2).max(8),
    correct: z.array(z.string()).min(1),
    /** Markdown, shown after answering / in review. */
    explanation: z.string().min(1),
    references: z.array(z.string().url()).optional(),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    tags: z.array(z.string()).optional(),
  })
  .superRefine((q, ctx) => {
    const ids = q.options.map((o) => o.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: `${q.id}: duplicate option ids` });
    }
    for (const c of q.correct) {
      if (!ids.includes(c)) {
        ctx.addIssue({ code: "custom", message: `${q.id}: correct answer "${c}" is not an option` });
      }
    }
    if (new Set(q.correct).size !== q.correct.length) {
      ctx.addIssue({ code: "custom", message: `${q.id}: duplicate correct answers` });
    }
    if (q.type === "single" && q.correct.length !== 1) {
      ctx.addIssue({ code: "custom", message: `${q.id}: single-choice questions need exactly one correct answer` });
    }
    if (q.type === "multi" && q.correct.length < 2) {
      ctx.addIssue({ code: "custom", message: `${q.id}: multi-select questions need at least two correct answers` });
    }
  });

export type Chapter = z.infer<typeof ChapterSchema>;
export type Question = z.infer<typeof QuestionSchema>;

/** Validates the whole bank, including cross-file rules. Throws with every problem listed. */
export function validateBank(chapters: unknown, questions: unknown[]): { chapters: Chapter[]; questions: Question[] } {
  const errors: string[] = [];

  const parsedChapters = z.array(ChapterSchema).safeParse(chapters);
  if (!parsedChapters.success) {
    errors.push(...parsedChapters.error.issues.map((i) => `chapters: ${i.path.join(".")} ${i.message}`));
  }

  const parsedQuestions: Question[] = [];
  questions.forEach((raw, idx) => {
    const r = QuestionSchema.safeParse(raw);
    if (r.success) parsedQuestions.push(r.data);
    else errors.push(...r.error.issues.map((i) => `question #${idx} ${i.path.join(".")}: ${i.message}`));
  });

  const chapterIds = new Set((parsedChapters.data ?? []).map((c) => c.id));
  if (parsedChapters.data && chapterIds.size !== parsedChapters.data.length) {
    errors.push("chapters: duplicate chapter ids");
  }
  const seen = new Set<string>();
  for (const q of parsedQuestions) {
    if (seen.has(q.id)) errors.push(`${q.id}: duplicate question id`);
    seen.add(q.id);
    if (!chapterIds.has(q.chapter)) errors.push(`${q.id}: unknown chapter "${q.chapter}"`);
  }

  if (errors.length) {
    throw new Error(`Question bank is invalid:\n  - ${errors.join("\n  - ")}`);
  }
  return { chapters: parsedChapters.data!, questions: parsedQuestions };
}

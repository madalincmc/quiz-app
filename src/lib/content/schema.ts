import { z } from "zod";

export const ChapterSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "chapter id must be kebab-case"),
  title: z.string().min(1),
  description: z.string().optional(),
  order: z.number().int(),
  /** Relative share of a mock exam. Weights are normalised, so they need not sum to 1. */
  examWeight: z.number().positive(),
  /** The skills the official exam guide lists for this domain. Shown on the overview page. */
  skills: z
    .array(
      z.object({
        /** Kebab-case. Questions refer to it in their `skill` field. */
        id: z.string().regex(/^[a-z0-9-]+$/, "skill id must be kebab-case"),
        title: z.string().min(1),
        description: z.string().min(1).optional(),
      }),
    )
    .optional(),
});

/** Facts about the real exam, from the provider's official guide. Shown on the overview page. */
export const OfficialExamSchema = z.object({
  /** Who the certification is for, in a sentence or two. */
  audience: z.string().min(1).optional(),
  /** Label/value pairs such as "Time limit" / "120 minutes", shown in this order. */
  facts: z.array(z.object({ label: z.string().min(1), value: z.string().min(1), detail: z.string().min(1).optional() })).min(1),
  source: z
    .object({
      title: z.string().min(1),
      url: z.string().url().optional(),
      version: z.string().min(1).optional(),
      effective: z.string().min(1).optional(),
    })
    .optional(),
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
    /** Optional: one of the chapter's skill ids. */
    skill: z.string().regex(/^[a-z0-9-]+$/, "skill must be kebab-case").optional(),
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

const Slug = z.string().regex(/^[a-z0-9-]+$/, "must be kebab-case");

/** One certification: its exam rules and chapters. Lives in src/content/certs/<id>/cert.json. */
export const CertSchema = z.object({
  /** URL segment, e.g. /claude-associate-foundations/exam. Never change it once published. */
  id: Slug,
  title: z.string().min(1),
  /** Used where space is tight (navigation, tab titles). */
  shortTitle: z.string().min(1),
  /** The provider's exam code, e.g. "CCAO-F". */
  code: z.string().min(1).optional(),
  provider: z.string().min(1),
  description: z.string().min(1),
  /** Position in the catalog. */
  order: z.number().int(),
  exam: z.object({
    questionCount: z.number().int().positive(),
    durationMinutes: z.number().int().positive(),
    /** Fraction of questions that must be correct to pass (0–1). */
    passingScore: z.number().gt(0).lte(1),
    /** Where the rules come from and how they differ from the real exam. */
    note: z.string().optional(),
  }),
  officialExam: OfficialExamSchema.optional(),
  practiceSizes: z.array(z.number().int().positive()).min(1).default([10, 20, 40]),
  chapters: z.array(ChapterSchema).min(1),
});

export type Chapter = z.infer<typeof ChapterSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type CertConfig = z.infer<typeof CertSchema>;
export type Cert = Omit<CertConfig, "chapters"> & { chapters: Chapter[]; questions: Question[] };

/** Validates a certification and its questions. Throws with every problem listed. */
export function validateCert(rawCert: unknown, rawQuestions: unknown[]): Cert {
  const parsed = CertSchema.safeParse(rawCert);
  if (!parsed.success) {
    const id = (rawCert as { id?: unknown })?.id ?? "?";
    throw new Error(
      `Certification "${String(id)}" is invalid:\n  - ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n  - ")}`,
    );
  }
  try {
    const { chapters, questions } = validateBank(parsed.data.chapters, rawQuestions);
    return { ...parsed.data, chapters: [...chapters].sort((a, b) => a.order - b.order), questions };
  } catch (e) {
    throw new Error(`[${parsed.data.id}] ${e instanceof Error ? e.message : String(e)}`);
  }
}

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
  const skillsByChapter = new Map((parsedChapters.data ?? []).map((c) => [c.id, c.skills?.map((s) => s.id)]));
  for (const [chapter, skills] of skillsByChapter) {
    if (skills && new Set(skills).size !== skills.length) errors.push(`chapters: ${chapter} has duplicate skill ids`);
  }
  const seen = new Set<string>();
  for (const q of parsedQuestions) {
    if (seen.has(q.id)) errors.push(`${q.id}: duplicate question id`);
    seen.add(q.id);
    if (!chapterIds.has(q.chapter)) errors.push(`${q.id}: unknown chapter "${q.chapter}"`);
    const skills = skillsByChapter.get(q.chapter);
    if (q.skill && skills && !skills.includes(q.skill)) {
      errors.push(`${q.id}: skill "${q.skill}" is not a skill of chapter "${q.chapter}" (valid: ${skills.join(", ")})`);
    }
  }

  if (errors.length) {
    throw new Error(`Question bank is invalid:\n  - ${errors.join("\n  - ")}`);
  }
  return { chapters: parsedChapters.data!, questions: parsedQuestions };
}

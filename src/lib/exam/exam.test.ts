import { describe, expect, it } from "vitest";
import { rawCerts } from "@/content";
import { validateBank, validateCert, type Chapter, type Question } from "@/lib/content/schema";
import { allocateByWeight, buildMockExam, buildPractice, toPublicQuestion } from "./generator";
import { feedbackFor, grade, isCorrect } from "./scoring";

/** Deterministic RNG so failures are reproducible. */
function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function makeBank(perChapter: Record<string, number>, weights: Record<string, number>) {
  const chapters: Chapter[] = Object.keys(perChapter).map((id, i) => ({ id, title: id, order: i, examWeight: weights[id] }));
  const questions: Question[] = Object.entries(perChapter).flatMap(([ch, n]) =>
    Array.from({ length: n }, (_, i) => ({
      id: `${ch}-q${i}`,
      chapter: ch,
      type: "single" as const,
      stem: "?",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correct: ["a"],
      explanation: "because",
    })),
  );
  return { chapters, questions };
}

describe("question banks", () => {
  it("are all valid, with unique certification ids", () => {
    const certs = rawCerts.map(({ cert, questions }) => validateCert(cert, questions));
    expect(certs.length).toBeGreaterThan(0);
    expect(new Set(certs.map((c) => c.id)).size).toBe(certs.length);
  });

  it("rejects an invalid certification config", () => {
    expect(() => validateCert({ id: "Bad Id", chapters: [] }, [])).toThrow(/invalid/);
  });

  it("rejects a correct answer that is not an option", () => {
    const { chapters, questions } = makeBank({ c1: 1 }, { c1: 1 });
    expect(() => validateBank(chapters, [{ ...questions[0], correct: ["z"] }])).toThrow(/not an option/);
  });

  it("rejects duplicate ids and unknown chapters", () => {
    const { chapters, questions } = makeBank({ c1: 1 }, { c1: 1 });
    expect(() => validateBank(chapters, [questions[0], questions[0]])).toThrow(/duplicate question id/);
    expect(() => validateBank(chapters, [{ ...questions[0], chapter: "nope" }])).toThrow(/unknown chapter/);
  });
});

describe("allocateByWeight", () => {
  it("splits proportionally and sums to the total", () => {
    const a = allocateByWeight(
      [
        { id: "a", weight: 0.25, available: 100 },
        { id: "b", weight: 0.3, available: 100 },
        { id: "c", weight: 0.25, available: 100 },
        { id: "d", weight: 0.2, available: 100 },
      ],
      70,
    );
    expect(Object.values(a).reduce((s, n) => s + n, 0)).toBe(70);
    expect(a.b).toBe(21);
    expect(a.d).toBe(14);
  });

  it("redistributes when a chapter runs out", () => {
    const a = allocateByWeight(
      [
        { id: "a", weight: 0.5, available: 5 },
        { id: "b", weight: 0.5, available: 100 },
      ],
      70,
    );
    expect(a).toEqual({ a: 5, b: 65 });
  });

  it("caps at the size of the bank", () => {
    const a = allocateByWeight([{ id: "a", weight: 1, available: 3 }], 70);
    expect(a).toEqual({ a: 3 });
  });
});

describe("buildMockExam", () => {
  it("returns 70 unique questions", () => {
    const { chapters, questions } = makeBank({ a: 40, b: 40, c: 40 }, { a: 1, b: 1, c: 1 });
    const exam = buildMockExam(chapters, questions, 70, seeded());
    expect(exam).toHaveLength(70);
    expect(new Set(exam.map((q) => q.id)).size).toBe(70);
  });

  it("prefers unseen questions", () => {
    const { chapters, questions } = makeBank({ a: 20 }, { a: 1 });
    const seen = new Set(questions.slice(0, 10).map((q) => q.id));
    const exam = buildMockExam(chapters, questions, 10, seeded(), seen);
    expect(exam.every((q) => !seen.has(q.id))).toBe(true);
  });

  it("works with every real bank", () => {
    for (const { cert, questions: raw } of rawCerts) {
      const c = validateCert(cert, raw);
      const exam = buildMockExam(c.chapters, c.questions, c.exam.questionCount, seeded());
      expect(exam.length).toBe(Math.min(c.exam.questionCount, c.questions.length));
    }
  });
});

describe("buildPractice", () => {
  it("filters by chapter", () => {
    const { questions } = makeBank({ a: 10, b: 10 }, { a: 1, b: 1 });
    const qs = buildPractice(questions, { chapterIds: ["b"], count: 5 }, seeded());
    expect(qs).toHaveLength(5);
    expect(qs.every((q) => q.chapter === "b")).toBe(true);
  });

  it("filters by question ids", () => {
    const { questions } = makeBank({ a: 10 }, { a: 1 });
    const qs = buildPractice(questions, { questionIds: ["a-q1", "a-q3"], count: 10 }, seeded());
    expect(qs.map((q) => q.id).sort()).toEqual(["a-q1", "a-q3"]);
  });
});

describe("toPublicQuestion", () => {
  it("never leaks the answer key or explanation", () => {
    const { questions } = makeBank({ a: 1 }, { a: 1 });
    const pub = toPublicQuestion(questions[0], seeded());
    expect(pub).not.toHaveProperty("correct");
    expect(pub).not.toHaveProperty("explanation");
    expect(pub.selectCount).toBe(1);
    expect(JSON.stringify(pub)).not.toContain("because");
  });

  it("never leaks per-option explanations", () => {
    const { questions } = makeBank({ a: 1 }, { a: 1 });
    const q: Question = {
      ...questions[0],
      options: [
        { id: "a", text: "A", explanation: "SECRET-right" },
        { id: "b", text: "B", explanation: "SECRET-wrong" },
      ],
    };
    expect(JSON.stringify(toPublicQuestion(q, seeded()))).not.toContain("SECRET");
  });
});

describe("scoring", () => {
  const multi: Question = {
    id: "m",
    chapter: "a",
    type: "multi",
    stem: "?",
    options: ["a", "b", "c", "d"].map((id) => ({ id, text: id })),
    correct: ["a", "c"],
    explanation: "x",
  };

  it("returns per-option explanations and references in feedback", () => {
    const q: Question = {
      ...multi,
      options: multi.options.map((o) => (o.id === "b" ? { ...o, explanation: "B is a trap." } : o)),
      references: ["https://example.com/doc"],
    };
    const f = feedbackFor(q, ["a", "c"]);
    expect(f.optionExplanations).toEqual({ b: "B is a trap." });
    expect(f.references).toEqual(["https://example.com/doc"]);
  });

  it("needs exactly the right set for multi-select", () => {
    expect(isCorrect(multi, ["c", "a"])).toBe(true);
    expect(isCorrect(multi, ["a"])).toBe(false);
    expect(isCorrect(multi, ["a", "a"])).toBe(false);
    expect(isCorrect(multi, ["a", "b"])).toBe(false);
    expect(isCorrect(multi, undefined)).toBe(false);
  });

  it("grades, counts unanswered as wrong, and breaks down by chapter", () => {
    const { chapters, questions } = makeBank({ a: 2, b: 2 }, { a: 1, b: 1 });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const r = grade(chapters, byId, questions.map((q) => q.id), { "a-q0": ["a"], "a-q1": ["a"], "b-q0": ["b"] }, 0.7);
    expect(r.correct).toBe(2);
    expect(r.total).toBe(4);
    expect(r.score).toBe(0.5);
    expect(r.passed).toBe(false);
    expect(r.byChapter).toEqual([
      { chapterId: "a", title: "a", correct: 2, total: 2 },
      { chapterId: "b", title: "b", correct: 0, total: 2 },
    ]);
  });

  it("ignores unknown and duplicate question ids", () => {
    const { chapters, questions } = makeBank({ a: 1 }, { a: 1 });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const r = grade(chapters, byId, ["a-q0", "a-q0", "bogus"], { "a-q0": ["a"] }, 0.7);
    expect(r.total).toBe(1);
    expect(r.passed).toBe(true);
  });
});

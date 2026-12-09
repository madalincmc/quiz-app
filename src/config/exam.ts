/**
 * Mock exam rules, from the Claude Certified Associate – Foundations Exam Guide v1.1
 * (effective 7 December 2026), as reported by third-party study guides. Anthropic's own
 * page was not reachable for verification: check these against the official guide.
 *
 * The real exam has 70 items (60 scored + 10 unscored trial items) and reports a scaled
 * score from 100–1,000 with 720 to pass. Scaled scores are not a straight percentage,
 * so 72% correct is an approximation. Every question counts in our mocks.
 */
export const EXAM_CONFIG = {
  name: "Claude Certified Associate – Foundations",
  questionCount: 70,
  durationMinutes: 120,
  /** Fraction of questions that must be correct to pass (0–1). */
  passingScore: 0.72,
} as const;

export const PRACTICE_SIZES = [10, 20, 40] as const;

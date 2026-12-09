/**
 * Mock exam rules.
 * TODO: set durationMinutes and passingScore to the values in the official exam guide.
 */
export const EXAM_CONFIG = {
  name: "Claude Certified Associate – Foundation",
  questionCount: 70,
  durationMinutes: 120,
  /** Fraction of questions that must be correct to pass (0–1). */
  passingScore: 0.7,
} as const;

export const PRACTICE_SIZES = [10, 20, 40] as const;

/** Types shared between server and browser. Nothing here may contain answers before grading. */

/** Public facts about a certification, safe to send to the browser. */
export type CertInfo = {
  id: string;
  title: string;
  shortTitle: string;
  code?: string;
  provider: string;
  exam: { questionCount: number; durationMinutes: number; passingScore: number; note?: string };
  practiceSizes: number[];
};

export type CertSummary = CertInfo & { description: string; questionCount: number; chapterCount: number };

export type ChapterSummary = {
  id: string;
  title: string;
  description?: string;
  order: number;
  questionCount: number;
};

/** A question as sent to the browser: no answer key, no explanation. */
export type PublicQuestion = {
  id: string;
  chapter: string;
  type: "single" | "multi";
  stem: string;
  options: { id: string; text: string }[];
  /** How many options to select. 1 for single-choice. */
  selectCount: number;
};

export type Answers = Record<string, string[]>;

export type QuestionFeedback = {
  questionId: string;
  correct: boolean;
  correctOptionIds: string[];
  explanation: string;
  /** Option id -> why that option is right or wrong. */
  optionExplanations: Record<string, string>;
  references?: string[];
};

export type ChapterScore = {
  chapterId: string;
  title: string;
  correct: number;
  total: number;
};

export type GradeResult = {
  correct: number;
  total: number;
  /** 0–1 */
  score: number;
  passed: boolean;
  passingScore: number;
  byChapter: ChapterScore[];
  feedback: QuestionFeedback[];
};

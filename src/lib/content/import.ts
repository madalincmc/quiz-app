import { QuestionSchema, type Chapter, type Question } from "./schema";

/**
 * Spreadsheet <-> question bank conversion.
 *
 * Columns (header names are case-insensitive; order does not matter):
 *   id           optional, stable id. Blank = generated from chapter + question text.
 *   chapter      chapter id from cert.json (required)
 *   skill        optional: one of the chapter's skill ids from cert.json
 *   type         optional: single | multi. Blank = inferred from the number of correct answers.
 *   question     the question text, Markdown allowed (required)
 *   option_a … option_h   answer options; at least A and B, no gaps
 *   correct      letter(s) of the correct option(s): "B" or "A,C" (required)
 *   explanation  shown after answering (required)
 *   why_a … why_h   optional: why that option is right or wrong, shown next to it after answering
 *   reference    optional URL(s), separated by | or new lines (header may also be "references")
 *   difficulty   optional: 1, 2 or 3
 *   tags         optional, separated by | or ;
 */

export const LETTERS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export const CSV_HEADER = [
  "id",
  "chapter",
  "skill",
  "type",
  "question",
  ...LETTERS.slice(0, 6).map((l) => `option_${l}`),
  "correct",
  "explanation",
  ...LETTERS.slice(0, 6).map((l) => `why_${l}`),
  "reference",
  "difficulty",
  "tags",
];

export type ImportIssue = { row: number; message: string };

const ALIASES: Record<string, string> = {
  stem: "question",
  "question text": "question",
  answer: "correct",
  answers: "correct",
  "correct answer": "correct",
  "correct answers": "correct",
  domain: "chapter",
  "chapter id": "chapter",
  "question id": "id",
  references: "reference",
  "reference url": "reference",
  "reference urls": "reference",
  links: "reference",
};

function normaliseHeader(h: string): string {
  let key = h.trim().toLowerCase().replace(/\s+/g, " ");
  key = ALIASES[key] ?? key;
  // "Option A", "option-a", "a" -> option_a
  const opt = key.match(/^(?:option[ _-]?)?([a-h])$/);
  if (opt) return `option_${opt[1]}`;
  // "Why A", "why_a", "Explanation A", "option_a_explanation" -> why_a
  const why = key.match(/^(?:why|explanation)[ _-]?([a-h])$/) ?? key.match(/^option[ _-]?([a-h])[ _-](?:why|explanation)$/);
  if (why) return `why_${why[1]}`;
  return key.replace(/[ -]/g, "_");
}

/** FNV-1a, 32-bit, as 8 hex chars. Stable across runs and platforms. */
export function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function rowsToQuestions(
  rows: string[][],
  chapters: Pick<Chapter, "id" | "skills">[],
): { questions: Question[]; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const questions: Question[] = [];
  if (!rows.length) return { questions, issues: [{ row: 1, message: "The file is empty." }] };

  const header = rows[0].map(normaliseHeader);
  const col = (name: string) => header.indexOf(name);
  for (const required of ["chapter", "question", "option_a", "option_b", "correct", "explanation"]) {
    if (col(required) === -1) issues.push({ row: 1, message: `Missing column "${required}".` });
  }
  if (issues.length) return { questions, issues };

  const chapterIds = new Set(chapters.map((c) => c.id));
  const seenIds = new Map<string, number>();

  rows.slice(1).forEach((cells, i) => {
    const rowNo = i + 2; // 1-based, header is row 1
    const get = (name: string) => (col(name) === -1 ? "" : (cells[col(name)] ?? "").trim());
    if (cells.every((c) => !c.trim())) return; // blank line

    const problems: string[] = [];
    const chapter = get("chapter");
    const stem = get("question");

    // Options: contiguous from A
    const options: { id: string; text: string; explanation?: string }[] = [];
    let gap = false;
    for (const l of LETTERS) {
      const text = get(`option_${l}`);
      const why = get(`why_${l}`);
      if (!text) {
        gap = true;
        if (why) problems.push(`why_${l} is filled in but option ${l.toUpperCase()} is empty`);
        continue;
      }
      if (gap) problems.push(`option ${l.toUpperCase()} is filled in but an earlier option is empty`);
      options.push(why ? { id: l, text, explanation: why } : { id: l, text });
    }

    const correct = get("correct")
      .split(/[\s,;/|]+/)
      .filter(Boolean)
      .map((c) => c.toLowerCase());
    for (const c of correct) {
      if (!options.some((o) => o.id === c)) problems.push(`correct answer "${c.toUpperCase()}" is not one of the options`);
    }

    const typeCell = get("type").toLowerCase();
    if (typeCell && typeCell !== "single" && typeCell !== "multi") problems.push(`type must be "single" or "multi", not "${typeCell}"`);
    const type = (typeCell || (correct.length > 1 ? "multi" : "single")) as Question["type"];

    if (chapter && !chapterIds.has(chapter)) {
      problems.push(`unknown chapter "${chapter}" (valid: ${[...chapterIds].join(", ")})`);
    }

    const skill = get("skill");
    const chapterSkills = chapters.find((c) => c.id === chapter)?.skills?.map((s) => s.id);
    if (skill && chapterIds.has(chapter) && chapterSkills && !chapterSkills.includes(skill)) {
      problems.push(`skill "${skill}" is not a skill of chapter "${chapter}" (valid: ${chapterSkills.join(", ")})`);
    }

    const difficultyCell = get("difficulty");
    let difficulty: number | undefined;
    if (difficultyCell) {
      difficulty = Number(difficultyCell);
      if (![1, 2, 3].includes(difficulty)) problems.push(`difficulty must be 1, 2 or 3`);
    }

    const tags = get("tags")
      .split(/[|;]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const references = get("reference")
      .split(/[|\s]+/)
      .map((r) => r.trim())
      .filter(Boolean);

    const id = get("id") || `${chapter || "q"}-${shortHash(`${chapter}\n${stem}`)}`;
    if (seenIds.has(id)) problems.push(`duplicate id "${id}" (also on row ${seenIds.get(id)})`);
    seenIds.set(id, rowNo);

    const candidate = {
      id,
      chapter,
      ...(skill ? { skill } : {}),
      type,
      stem,
      options,
      correct,
      explanation: get("explanation"),
      ...(references.length ? { references } : {}),
      ...(difficulty !== undefined && [1, 2, 3].includes(difficulty) ? { difficulty } : {}),
      ...(tags.length ? { tags } : {}),
    };

    const parsed = QuestionSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path.join(".");
        // Drop messages already reported in friendlier form above.
        if (/is not an option/.test(issue.message) && problems.some((p) => p.includes("not one of the options"))) continue;
        if (field && /expected string to have >=1/.test(issue.message)) problems.push(`${friendlyField(field)} is empty`);
        else if (field === "options" && /expected array to have >=2/.test(issue.message)) problems.push("needs at least two options");
        else problems.push(field ? `${friendlyField(field)}: ${issue.message}` : issue.message.replace(`${id}: `, ""));
      }
    }

    if (problems.length) problems.forEach((message) => issues.push({ row: rowNo, message }));
    else if (parsed.success) questions.push(parsed.data);
  });

  return { questions, issues };
}

function friendlyField(path: string): string {
  if (path === "stem") return "question";
  const opt = path.match(/^options\.(\d+)/);
  if (opt) return `option ${LETTERS[Number(opt[1])]?.toUpperCase() ?? opt[1]}`;
  if (path === "options") return "options";
  return path;
}

export function questionsToRows(questions: Question[]): string[][] {
  const maxOptions = Math.max(6, ...questions.map((q) => q.options.length));
  const letters = LETTERS.slice(0, maxOptions);
  const header = [
    "id",
    "chapter",
    "skill",
    "type",
    "question",
    ...letters.map((l) => `option_${l}`),
    "correct",
    "explanation",
    ...letters.map((l) => `why_${l}`),
    "reference",
    "difficulty",
    "tags",
  ];
  const rows = questions.map((q) => {
    // Export options by position so the letters in "correct" always match.
    const letterOf = new Map(q.options.map((o, i) => [o.id, LETTERS[i]]));
    return [
      q.id,
      q.chapter,
      q.skill ?? "",
      q.type,
      q.stem,
      ...letters.map((_, i) => q.options[i]?.text ?? ""),
      q.correct.map((c) => letterOf.get(c)!.toUpperCase()).join(","),
      q.explanation,
      ...letters.map((_, i) => q.options[i]?.explanation ?? ""),
      (q.references ?? []).join(" | "),
      q.difficulty ? String(q.difficulty) : "",
      (q.tags ?? []).join("|"),
    ];
  });
  return [header, ...rows];
}

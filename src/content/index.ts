/**
 * Question bank registry.
 * To add a chapter: add it to chapters.json, create questions/<chapter-id>.json,
 * and import it below. `npm test` validates everything.
 */
import chapters from "./chapters.json";
import chapter1 from "./questions/chapter-1.json";
import chapter2 from "./questions/chapter-2.json";
import chapter3 from "./questions/chapter-3.json";
import chapter4 from "./questions/chapter-4.json";

export const rawChapters: unknown = chapters;
export const rawQuestions: unknown[] = [...chapter1, ...chapter2, ...chapter3, ...chapter4];

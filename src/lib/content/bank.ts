import "server-only";
import { rawCerts } from "@/content";
import { validateCert, type Cert, type Question } from "./schema";
import type { CertInfo, CertSummary, ChapterSummary } from "@/lib/exam/types";

/** A certification with lookups ready for the exam engine. */
export type LoadedCert = Cert & { questionsById: ReadonlyMap<string, Question> };

// Validated once per server instance. An invalid bank fails the build.
const certs: LoadedCert[] = rawCerts
  .map(({ cert, questions }) => validateCert(cert, questions))
  .map((c) => ({ ...c, questionsById: new Map(c.questions.map((q) => [q.id, q])) }))
  .sort((a, b) => a.order - b.order);

{
  const ids = certs.map((c) => c.id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) throw new Error(`Duplicate certification id "${dup}"`);
}

const byId = new Map(certs.map((c) => [c.id, c]));

export const certIds = (): string[] => certs.map((c) => c.id);

export function getCert(id: string): LoadedCert | undefined {
  return byId.get(id);
}

/** What client components need to know about a certification (no questions). */
export function certInfo(c: LoadedCert): CertInfo {
  return {
    id: c.id,
    title: c.title,
    shortTitle: c.shortTitle,
    code: c.code,
    provider: c.provider,
    exam: c.exam,
    practiceSizes: c.practiceSizes,
  };
}

export function chapterSummaries(c: LoadedCert): ChapterSummary[] {
  return c.chapters.map((ch) => ({
    id: ch.id,
    title: ch.title,
    description: ch.description,
    order: ch.order,
    questionCount: c.questions.filter((q) => q.chapter === ch.id).length,
  }));
}

export function certSummaries(): CertSummary[] {
  return certs.map((c) => ({
    ...certInfo(c),
    description: c.description,
    questionCount: c.questions.length,
    chapterCount: c.chapters.length,
  }));
}

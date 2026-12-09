import Link from "next/link";
import { EXAM_CONFIG } from "@/config/exam";
import { chapterSummaries } from "@/lib/content/bank";
import { ButtonLink, Card } from "@/components/ui";

export default function Home() {
  const chapters = chapterSummaries();
  const total = chapters.reduce((s, c) => s + c.questionCount, 0);

  return (
    <div className="space-y-12">
      <section className="pt-4">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-500">Exam prep</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
          Practise for the {EXAM_CONFIG.name} exam
        </h1>
        <p className="mt-4 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Take timed {EXAM_CONFIG.questionCount}-question mock exams under exam conditions, or drill one chapter at a time with
          instant explanations. {total} questions across {chapters.length} chapters.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/exam" className="px-5 py-2.5">
            Start a mock exam
          </ButtonLink>
          <ButtonLink href="/practice" variant="secondary" className="px-5 py-2.5">
            Practise by chapter
          </ButtonLink>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-2xl font-semibold">{EXAM_CONFIG.questionCount}</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">questions per mock exam</p>
        </Card>
        <Card>
          <p className="text-2xl font-semibold">{EXAM_CONFIG.durationMinutes} min</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">time limit</p>
        </Card>
        <Card>
          <p className="text-2xl font-semibold">{Math.round(EXAM_CONFIG.passingScore * 100)}%</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">to pass</p>
        </Card>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Chapters</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {chapters.map((c) => (
            <Link key={c.id} href={`/practice?chapter=${c.id}`} className="group">
              <Card className="h-full transition-colors group-hover:border-emerald-600">
                <p className="font-medium">{c.title}</p>
                {c.description && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{c.description}</p>}
                <p className="mt-3 text-xs text-zinc-500">{c.questionCount} questions · Practise →</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { certSummaries } from "@/lib/content/bank";
import { certHref } from "@/lib/routes";

export default function Catalog() {
  const certs = certSummaries();

  return (
    <div className="space-y-10">
      <section className="pt-4">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-500">Exam prep</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">Practise for your next certification</h1>
        <p className="mt-4 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Timed mock exams under exam conditions, and chapter-by-chapter practice with an explanation for every answer. Pick a
          certification to start.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {certs.map((c) => {
          const ready = c.questionCount > 0;
          const body = (
            <Card className={ready ? "h-full transition-colors group-hover:border-emerald-600" : "h-full opacity-70"}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{c.provider}</p>
                {c.code && <Badge>{c.code}</Badge>}
              </div>
              <h2 className="mt-2 text-lg font-semibold">{c.title}</h2>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{c.description}</p>
              <p className="mt-4 text-xs text-zinc-500">
                {ready
                  ? `${c.questionCount} questions · ${c.chapterCount} chapters · ${c.exam.questionCount}-question mocks · ${c.exam.durationMinutes} min`
                  : "Coming soon"}
              </p>
            </Card>
          );
          return ready ? (
            <Link key={c.id} href={certHref(c.id)} className="group">
              {body}
            </Link>
          ) : (
            <div key={c.id}>{body}</div>
          );
        })}
      </section>
    </div>
  );
}

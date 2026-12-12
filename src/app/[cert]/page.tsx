import Link from "next/link";
import { ButtonLink, Card } from "@/components/ui";
import { certHref } from "@/lib/routes";
import { certFromParams } from "./cert";

export default async function CertOverview({ params }: PageProps<"/[cert]">) {
  const cert = await certFromParams(params);
  const { exam, officialExam } = cert;
  const totalWeight = cert.chapters.reduce((s, c) => s + c.examWeight, 0);
  const chapters = cert.chapters.map((c) => ({
    ...c,
    share: c.examWeight / totalWeight,
    questionCount: cert.questions.filter((q) => q.chapter === c.id).length,
  }));
  const total = cert.questions.length;

  return (
    <div className="space-y-12">
      <section>
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-500">
          {cert.provider}
          {cert.code && <span className="text-zinc-500"> · {cert.code}</span>}
        </p>
        <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">Practise for the {cert.title} exam</h1>
        <p className="mt-4 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Take timed {exam.questionCount}-question mock exams under exam conditions, or drill one chapter at a time with instant
          explanations. {total} questions across {chapters.length} chapters.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={certHref(cert.id, "/exam")} className="px-5 py-2.5">
            Start a mock exam
          </ButtonLink>
          <ButtonLink href={certHref(cert.id, "/practice")} variant="secondary" className="px-5 py-2.5">
            Practise by chapter
          </ButtonLink>
        </div>
      </section>

      {officialExam && (
        <section aria-labelledby="official-exam">
          <h2 id="official-exam" className="text-xl font-semibold">
            About the exam
          </h2>
          {officialExam.audience && <p className="mt-2 max-w-3xl text-sm text-zinc-600 dark:text-zinc-400">{officialExam.audience}</p>}
          <dl className="mt-5 grid gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-800">
            {officialExam.facts.map((f) => (
              <div key={f.label} className="bg-white p-4 dark:bg-zinc-900">
                <dt className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{f.label}</dt>
                <dd className="mt-1 font-semibold">{f.value}</dd>
                {f.detail && <dd className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{f.detail}</dd>}
              </div>
            ))}
          </dl>
          {officialExam.source && (
            <p className="mt-3 text-xs text-zinc-500">
              Source:{" "}
              {officialExam.source.url ? (
                <a href={officialExam.source.url} className="underline hover:text-zinc-700 dark:hover:text-zinc-300" target="_blank" rel="noreferrer">
                  {officialExam.source.title}
                </a>
              ) : (
                officialExam.source.title
              )}
              {officialExam.source.version && `, version ${officialExam.source.version}`}
              {officialExam.source.effective && `, effective ${officialExam.source.effective}`}. The provider may change these details;
              check the official guide before you book.
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="structure">
        <h2 id="structure" className="text-xl font-semibold">
          Exam structure
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-zinc-600 dark:text-zinc-400">
          Each chapter is one exam domain. The weight is the approximate share of scored questions drawn from it; mock exams here use
          the same proportions.
        </p>

        <div className="mt-5 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
          <div className="flex h-3" aria-hidden>
            {chapters.map((c, i) => (
              <div
                key={c.id}
                className={["bg-emerald-700", "bg-emerald-600", "bg-emerald-500", "bg-teal-600", "bg-teal-500", "bg-cyan-600", "bg-cyan-500"][i % 7]}
                style={{ width: `${c.share * 100}%` }}
                title={`${c.title}: ${Math.round(c.share * 100)}%`}
              />
            ))}
          </div>
          <ol className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
            {chapters.map((c, i) => (
              <li key={c.id} className="p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium">
                    <span className="mr-2 text-zinc-500">{i + 1}.</span>
                    {c.title}
                  </p>
                  <p className="text-lg font-semibold tabular-nums">{Math.round(c.share * 100)}%</p>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  About {Math.round(c.share * exam.questionCount)} of {exam.questionCount} questions per mock · {c.questionCount} in the
                  bank ·{" "}
                  <Link href={certHref(cert.id, `/practice?chapter=${c.id}`)} className="text-emerald-700 hover:underline dark:text-emerald-500">
                    Practise this chapter →
                  </Link>
                </p>
                {c.skills?.length ? (
                  <details className="group mt-3">
                    <summary className="cursor-pointer text-sm text-zinc-600 select-none hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
                      {c.skills.length} skills measured
                    </summary>
                    <ul className="mt-3 space-y-3 border-l-2 border-emerald-600/40 pl-4">
                      {c.skills.map((s) => (
                        <li key={s.title}>
                          <p className="text-sm font-medium">{s.title}</p>
                          {s.description && <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.description}</p>}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  c.description && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{c.description}</p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="mocks">
        <h2 id="mocks" className="mb-4 text-xl font-semibold">
          Mock exams in this app
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-2xl font-semibold">{exam.questionCount}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">questions per mock exam</p>
          </Card>
          <Card>
            <p className="text-2xl font-semibold">{exam.durationMinutes} min</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">time limit</p>
          </Card>
          <Card>
            <p className="text-2xl font-semibold">{Math.round(exam.passingScore * 100)}%</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">to pass</p>
          </Card>
        </div>
        {exam.note && <p className="mt-3 max-w-3xl text-xs text-zinc-500">{exam.note}</p>}
      </section>
    </div>
  );
}

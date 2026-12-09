# CertPrep: Claude Certified Associate (Foundation) mock exams

Unofficial practice app: timed 70-question mock exams, chapter practice with instant feedback, and progress tracking.

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Zod · Vitest. Deploys to Vercel with zero config.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests + question bank validation
npm run build      # production build (fails if the question bank is invalid)
```

## Features

- **Mock exam** (`/exam`): 70 questions drawn from every chapter in proportion to `examWeight`, a countdown that submits on its own when time runs out, flag for review, a question navigator, a review screen before submitting, and resume after closing the tab. Keyboard: `1`–`8` select, `F` flag, `←`/`→` move.
- **Results** (`/results?id=…`): score, pass/fail, breakdown by chapter, and a full answer review with explanations, filterable by all / incorrect / flagged.
- **Practice** (`/practice`): choose chapters and a question count, with unseen questions first. You get feedback after each question. `?chapter=<id>` preselects a chapter, `?retry=<attemptId>` retries an attempt's mistakes, and `?missed=all` gives every question you currently have wrong.
- **Progress** (`/progress`): mock exam scores, mastery per chapter, missed questions and history.

## Adding questions

Questions live in `src/content/`:

```
src/content/
  chapters.json            # list of chapters
  questions/<chapter>.json # questions for each chapter
  index.ts                 # registry: import each chapter file here
```

Chapter:

```json
{ "id": "prompt-engineering", "title": "Prompt engineering", "description": "…", "order": 1, "examWeight": 0.25 }
```

Question:

```json
{
  "id": "prompt-engineering-q001",
  "chapter": "prompt-engineering",
  "type": "single",
  "stem": "Markdown is supported, including `code` and lists.",
  "options": [
    { "id": "a", "text": "…" },
    { "id": "b", "text": "…" },
    { "id": "c", "text": "…" },
    { "id": "d", "text": "…" }
  ],
  "correct": ["b"],
  "explanation": "Why B is right and the others are wrong.",
  "reference": "https://docs.anthropic.com/…",
  "difficulty": 2
}
```

- `type: "multi"` means "select N": give two or more `correct` ids. The UI tells the user how many to pick.
- Question ids must be unique and must never be reused. Saved history refers to them.
- Options are shuffled for each attempt, so don't write "all of the above".
- `examWeight` values are relative and don't need to add up to 1.
- Run `npm test` after editing. Validation reports every problem it finds, such as a wrong chapter id, a correct answer that isn't an option, or a duplicate id.

The current content is **placeholder** content. Replace the four `chapter-N` files and `chapters.json` with the real ones.

## Exam rules

`src/config/exam.ts`: question count, time limit and passing score. Set the time limit and passing score from the official exam guide.

## Architecture notes

- The answer key never reaches the browser before grading. Server Actions in `src/actions/quiz.ts` build the exams, strip `correct` and `explanation` from each question, and grade the answers.
- `src/lib/exam/` holds the pure logic (weighted sampling, shuffling, scoring). It is unit tested.
- `src/lib/storage/store.ts` is the only module that touches persistence. It uses localStorage in v1. To add accounts and synced history, replace this module with a database-backed version.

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

## Adding questions (spreadsheet)

The question bank is kept in a spreadsheet: **`content/questions.csv`**. Edit it in Excel or Google Sheets, then import it:

```bash
npm run questions:check     # validate only, writes nothing
npm run questions:import    # writes src/content/questions/*.json and src/content/index.ts
npm test                    # then commit and push; Vercel redeploys
```

`content/questions-template.csv` has two worked examples (one single-answer, one multiple-answer).
`npm run questions:export` goes the other way: it rebuilds the CSV from the JSON files.

### Columns

| Column | Required | Notes |
|---|---|---|
| `id` | no | Leave blank to generate one from the chapter + question text. Once a question is live, keep its id: saved history refers to it. Generated ids change if you edit the question text. |
| `chapter` | yes | One of the chapter ids below. |
| `type` | no | `single` or `multi`. Blank = worked out from `correct`. |
| `question` | yes | Markdown allowed (`**bold**`, `` `code` ``, lists, line breaks). |
| `option_a` … `option_f` | A and B | Fill them in order without gaps. Up to `option_h` is accepted. |
| `correct` | yes | Letter(s): `B`, or `A,C` for multiple answers. The app shows "Select 2" and so on. |
| `explanation` | yes | Shown after answering and in the review. |
| `why_a` … `why_f` | no | Why that option is right or wrong. Shown under the option after answering. Must match an option that exists. |
| `reference` | no | One or more URLs separated by `\|` (header can also be `references`). Shown as a list under the explanation. |
| `difficulty` | no | `1`, `2` or `3`. |
| `tags` | no | Separate with `\|` or `;`. |

The script also accepts friendlier header names such as "Question", "Domain", "Option A" and "Correct answer", along with Excel's semicolon-separated CSV and non-UTF-8 files. If any row has a problem, nothing is written and every problem is listed with its row number.

Tips: options are shuffled each attempt, so avoid "all of the above" and "both A and B". Aim for 150–250 questions so 70-question mocks don't repeat too much.

### Chapters (exam domains)

`src/content/chapters.json`. Weights are relative, and a mock exam takes questions from each domain in proportion to them.

| id | Domain | Weight |
|---|---|---|
| `prompting` | Task Definition and Prompting | 15% |
| `output-evaluation` | Output Evaluation and Quality Control | 20% |
| `capability-selection` | Capability, Model, and Context Selection | 15% |
| `workflow-design` | Workflow Design and Integration | 18% |
| `configuration` | Configuration and Knowledge Management | 15% |
| `responsible-use` | Responsible Use, Data Protection, and Governance | 17% |

The bank currently holds **placeholder** `[Sample]` questions. Replace the rows in `content/questions.csv` with real ones.

## Exam rules

`src/config/exam.ts`: 70 questions, 120 minutes, 72% to pass. This follows Exam Guide v1.1 (effective 7 Dec 2026): 70 items (60 scored), 120 minutes, 720/1000 scaled score to pass. These figures come from third-party study guides, so check them against Anthropic's official guide.

## Architecture notes

- The answer key never reaches the browser before grading. Server Actions in `src/actions/quiz.ts` build the exams, strip `correct` and all explanations (including per-option ones) from each question, and grade the answers.
- `src/lib/exam/` holds the pure logic (weighted sampling, shuffling, scoring). It is unit tested.
- `src/lib/storage/store.ts` is the only module that touches persistence. It uses localStorage in v1. To add accounts and synced history, replace this module with a database-backed version.

import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "./csv";
import { questionsToRows, rowsToQuestions, shortHash } from "./import";

const chapters = [{ id: "prompting" }, { id: "governance" }];

describe("parseCsv", () => {
  it("handles quotes, embedded commas/newlines, CRLF and a BOM", () => {
    const rows = parseCsv('﻿a,b,c\r\n"x, y","line1\nline2","say ""hi"""\r\n');
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["x, y", "line1\nline2", 'say "hi"'],
    ]);
  });

  it("detects semicolon-delimited Excel exports", () => {
    expect(parseCsv("a;b\n1,5;2\n")).toEqual([
      ["a", "b"],
      ["1,5", "2"],
    ]);
  });

  it("round-trips through toCsv", () => {
    const rows = [
      ["q", "text, with comma"],
      ['"quoted"', "multi\nline"],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe("rowsToQuestions", () => {
  const header = ["Question", "Chapter", "Option A", "Option B", "Option C", "Correct", "Explanation", "Tags"];

  it("converts rows, infers type and generates stable ids", () => {
    const { questions, issues } = rowsToQuestions(
      [header, ["What?", "prompting", "x", "y", "z", "b", "Because.", "one|two"], ["Pick two", "governance", "x", "y", "z", "A, C", "Both.", ""]],
      chapters,
    );
    expect(issues).toEqual([]);
    expect(questions[0]).toMatchObject({
      chapter: "prompting",
      type: "single",
      correct: ["b"],
      options: [
        { id: "a", text: "x" },
        { id: "b", text: "y" },
        { id: "c", text: "z" },
      ],
      tags: ["one", "two"],
    });
    expect(questions[0].id).toBe(`prompting-${shortHash("prompting\nWhat?")}`);
    expect(questions[1]).toMatchObject({ type: "multi", correct: ["a", "c"] });
  });

  it("skips blank lines", () => {
    const { questions, issues } = rowsToQuestions([header, ["", "", "", "", "", "", "", ""], ["Q", "prompting", "x", "y", "", "A", "E", ""]], chapters);
    expect(issues).toEqual([]);
    expect(questions).toHaveLength(1);
  });

  it("reports problems with row numbers and imports nothing from bad rows", () => {
    const { questions, issues } = rowsToQuestions(
      [
        header,
        ["Q1", "unknown", "x", "y", "", "A", "E", ""],
        ["Q2", "prompting", "x", "", "z", "C", "E", ""],
        ["Q3", "prompting", "x", "y", "", "D", "", ""],
      ],
      chapters,
    );
    expect(questions).toHaveLength(0);
    expect(issues).toEqual(
      expect.arrayContaining([
        { row: 2, message: expect.stringContaining('unknown chapter "unknown"') },
        { row: 3, message: expect.stringContaining("option C is filled in but an earlier option is empty") },
        { row: 4, message: 'correct answer "D" is not one of the options' },
        { row: 4, message: "explanation is empty" },
      ]),
    );
  });

  it("reports missing columns", () => {
    const { issues } = rowsToQuestions([["question", "chapter"]], chapters);
    expect(issues.map((i) => i.message)).toContain('Missing column "correct".');
  });

  it("flags duplicate ids", () => {
    const h = ["id", ...header];
    const { issues } = rowsToQuestions(
      [h, ["same", "Q1", "prompting", "x", "y", "", "A", "E", ""], ["same", "Q2", "prompting", "x", "y", "", "A", "E", ""]],
      chapters,
    );
    expect(issues).toEqual([{ row: 3, message: 'duplicate id "same" (also on row 2)' }]);
  });

  it("reads per-option explanations and multiple references", () => {
    const h = ["Question", "Chapter", "Option A", "Option B", "Correct", "Explanation", "Why A", "why_b", "References"];
    const { questions, issues } = rowsToQuestions(
      [h, ["Q", "prompting", "x", "y", "B", "E", "A is wrong because…", "B is right.", "https://a.example/1 | https://b.example/2"]],
      chapters,
    );
    expect(issues).toEqual([]);
    expect(questions[0].options).toEqual([
      { id: "a", text: "x", explanation: "A is wrong because…" },
      { id: "b", text: "y", explanation: "B is right." },
    ]);
    expect(questions[0].references).toEqual(["https://a.example/1", "https://b.example/2"]);
  });

  it("flags an explanation for an option that does not exist", () => {
    const h = ["Question", "Chapter", "Option A", "Option B", "Correct", "Explanation", "why_c"];
    const { issues } = rowsToQuestions([h, ["Q", "prompting", "x", "y", "A", "E", "orphan"]], chapters);
    expect(issues).toEqual([{ row: 2, message: "why_c is filled in but option C is empty" }]);
  });

  it("export → import gives back the same questions", () => {
    const h = [...header, "why_a", "why_c", "reference"];
    const { questions } = rowsToQuestions(
      [
        h,
        ["What?", "prompting", "x", "y", "z", "b", "Because.", "t", "Not x.", "Not z.", "https://a.example | https://b.example"],
        ["Two", "governance", "x", "y", "z", "A,C", "Both.", "", "", "", ""],
      ],
      chapters,
    );
    expect(questions[0].options[0].explanation).toBe("Not x.");
    const again = rowsToQuestions(parseCsv(toCsv(questionsToRows(questions))), chapters);
    expect(again.issues).toEqual([]);
    expect(again.questions).toEqual(questions);
  });
});

describe("skill column", () => {
  const withSkills = [{ id: "prompting", skills: [{ id: "diagnosis", title: "Diagnosis" }] }, { id: "governance" }];
  const header = ["Chapter", "Skill", "Question", "Option A", "Option B", "Correct", "Explanation"];

  it("keeps a skill that belongs to the chapter and round-trips it", () => {
    const { questions, issues } = rowsToQuestions([header, ["prompting", "diagnosis", "Why?", "x", "y", "A", "Because."]], withSkills);
    expect(issues).toEqual([]);
    expect(questions[0].skill).toBe("diagnosis");
    const again = rowsToQuestions(questionsToRows(questions), withSkills);
    expect(again.questions[0].skill).toBe("diagnosis");
  });

  it("rejects a skill from another chapter or an unknown skill", () => {
    const { issues } = rowsToQuestions([header, ["prompting", "made-up", "Why?", "x", "y", "A", "Because."]], withSkills);
    expect(issues[0].message).toMatch(/skill "made-up" is not a skill of chapter "prompting"/);
  });

  it("allows any skill when the chapter defines none, and no skill at all", () => {
    const { issues } = rowsToQuestions(
      [header, ["governance", "", "Why?", "x", "y", "A", "Because."], ["prompting", "", "Why?", "x", "y", "B", "Because."]],
      withSkills,
    );
    expect(issues).toEqual([]);
  });
});

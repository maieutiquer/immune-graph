import assert from "node:assert/strict";
import test from "node:test";

import { entries, studies } from "@repo/knowledge-base";

import { gradeQuiz, linkedQuiz, readQuizAnswer } from "../app/quiz.server.ts";

await test("each wrong choice gets its own hint before a successful answer unlocks the takeaway", () => {
  for (const { id, quiz } of [{ id: "", quiz: linkedQuiz }, ...studies]) {
    const prefix = id ? id + "/" : "";
    quiz.options.forEach((_, index) => {
      const result = gradeQuiz(prefix + index);
      if (index === quiz.answer) {
        assert.ok(result.correct);
        assert.equal(result.text, entries[quiz.topic]!.description);
        assert.equal(result.summary, quiz.summary);
        assert.equal(result.next.id, quiz.next);
        assert.ok(result.next.question);
      } else {
        assert.deepEqual(result, { correct: false, text: quiz.hints[index] });
        assert.ok(result.text.trim());
      }
    });
  }
});

await test("following suggestions from the illustrated lesson reaches each study before repeating", () => {
  const visited = new Set<string>();
  let id: string = linkedQuiz.next;
  while (!visited.has(id)) {
    const study = studies.find((item) => item.id === id);
    assert.ok(study, id);
    visited.add(id);
    id = study.quiz.next;
  }
  assert.equal(visited.size, studies.length);
});

await test("invalid answers never fall through to a hint or reveal the key", () => {
  for (const answer of [
    null,
    "",
    "1/",
    "01",
    "3",
    "linked/1",
    "unknown/1",
    "helpers/0/1",
    "helpers/00",
    "helpers/3",
  ]) {
    assert.deepEqual(gradeQuiz(answer), {
      correct: false,
      text: "Choose an answer before checking.",
    });
  }
});

function form(chunks: string[], length?: number) {
  const init = {
    method: "POST",
    duplex: "half",
    headers: new Headers({
      "Content-Type": "application/x-www-form-urlencoded",
    }),
    body: new ReadableStream({
      start(controller) {
        for (const chunk of chunks)
          controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    }),
  };
  if (length !== undefined) init.headers.set("Content-Length", String(length));
  return new Request("https://atlas.example.org/", init);
}

await test("quiz forms decode split fields within the byte limit", async () => {
  assert.equal(await readQuizAnswer(form(["ans", "wer=%", "31"])), "1");
  assert.equal(
    await readQuizAnswer(form(["answer=1&", "x".repeat(1015)])),
    "1",
  );
  assert.equal(await readQuizAnswer(form([])), null);
});

await test("quiz forms reject excessive declared and streamed byte counts", async () => {
  const declared = form(["answer=1"], 1025);
  for (const request of [
    declared,
    form(["answer=1&", "x".repeat(1016)]),
    form(["answer=1&", "é".repeat(508)], 8),
  ])
    await assert.rejects(
      readQuizAnswer(request),
      (error) => error instanceof Response && error.status === 413,
    );
  assert.equal(declared.bodyUsed, false);
});

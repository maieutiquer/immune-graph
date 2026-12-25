import assert from "node:assert/strict";
import test from "node:test";

import { readQuizAnswer } from "../app/quiz.server.ts";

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

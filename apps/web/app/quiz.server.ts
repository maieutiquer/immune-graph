import { entries, studies } from "@repo/knowledge-base";

import { requiredItem } from "./catalog.ts";
import { answers, linkedPrompt } from "./journey.ts";

export const linkedQuiz = {
  prompt: linkedPrompt,
  options: answers,
  answer: 1,
  topic: "comparison",
  hints: [
    "Compare the folded protein with the fragment shown on MHC II. Do both receptors bind the intact protein?",
    null,
    "Look at the B-cell surface again. What holds the peptide in place for the helper T cell?",
  ],
  summary:
    "The protein links the two cells’ responses. They can recognise different parts of it and still cooperate.",
  feedbackClaims: ["C-004"],
  next: "follicle-selection",
} as const;

export function gradeQuiz(answer: string | null) {
  const study = studies.find((item) => answer?.startsWith(item.id + "/"));
  const quiz = study?.quiz ?? linkedQuiz;
  const index = quiz.options.findIndex(
    (_, i) => answer === (study ? study.id + "/" + i : String(i)),
  );
  if (index < 0)
    return {
      correct: false,
      text: "Choose an answer before checking.",
    } as const;
  if (index !== quiz.answer)
    return { correct: false, text: quiz.hints[index]! } as const;

  const { id, title, question } = studies.find(
    (item) => item.id === quiz.next,
  )!;
  return {
    correct: true,
    text: requiredItem(entries, quiz.topic).description,
    review: study?.quiz.topic,
    summary: quiz.summary,
    next: { id, title, question },
  } as const;
}

const limit = 1024;

// Bound the actual form bytes before parsing, including chunked requests.
export async function readQuizAnswer(request: Request) {
  if (Number(request.headers.get("content-length")) > limit)
    throw new Response("Payload Too Large", { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(limit);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.byteLength > limit) {
      void reader.cancel().catch(() => {});
      throw new Response("Payload Too Large", { status: 413 });
    }
    bytes.set(value, size);
    size += value.byteLength;
  }
  const form = new URLSearchParams(
    new TextDecoder().decode(bytes.subarray(0, size)),
  );
  return form.get("answer");
}

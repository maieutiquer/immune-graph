import { answers, linkedPrompt } from "./journey.ts";

export const linkedQuiz = {
  prompt: linkedPrompt,
  options: answers,
  answer: 1,
  topic: "comparison",
} as const;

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

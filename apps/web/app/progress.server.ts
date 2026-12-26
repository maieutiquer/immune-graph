import { entries, studies } from "@repo/knowledge-base";
import { and, eq, sql } from "drizzle-orm";

import { readAuthBody } from "./auth-guard.server.ts";
import { getServices, reply } from "./auth.server.ts";
import { steps } from "./journey.ts";
import {
  applyProgress,
  isProgressChange,
  isSavedProgress,
  type ProgressChange,
  startProgress,
} from "./progress.ts";
import { user } from "./schema.server.ts";

export function inCatalog(change: ProgressChange) {
  if (change.topic && !Object.hasOwn(entries, change.topic)) return false;
  if (!change.journey) return true;
  const study = studies.find((item) => item.id === change.journey);
  const last =
    change.journey === "linked"
      ? steps.length
      : study && study.topics.length + 1;
  return (
    !!last &&
    !!change.step &&
    change.step <= last &&
    (!change.finish || change.step === last) &&
    (!study || !change.topic || study.topics[change.step - 1] === change.topic)
  );
}

export async function accountProgress(request: Request, id: string) {
  const { db } = getServices();
  const body =
    request.method === "POST" ? await readAuthBody(request, 1024) : null;
  if (body instanceof Response) return body;
  if (
    body &&
    !(body.action === "enable" && Object.keys(body).length === 1) &&
    !(
      typeof body.generation === "string" &&
      Object.keys(body).length === 2 &&
      (body.action === "clear" ||
        (isProgressChange(body.change) && inCatalog(body.change)))
    )
  )
    return reply(null, 400);

  // Compare and retry the small account snapshot if another tab or device
  // recorded a visit between reading and writing. Never replace a new opt-in.
  for (let n = 0; n < 3; n++) {
    const [row] = await db
      .select({ raw: user.studyProgress })
      .from(user)
      .where(eq(user.id, id));
    if (!row) return reply(null, 401);
    const current: unknown = row.raw === null ? null : JSON.parse(row.raw);
    if (current !== null && !isSavedProgress(current))
      throw new Error("Invalid saved progress");
    if (!body) return reply(current);
    if (body.generation !== current?.generation) return reply(null, 409);
    const next = !current
      ? startProgress()
      : isProgressChange(body.change)
        ? applyProgress(current, body.change)
        : null;
    if (next === current) return reply(current);
    const [saved] = await db
      .update(user)
      .set({ studyProgress: next ? JSON.stringify(next) : null })
      .where(
        and(
          eq(user.id, id),
          sql`${user.studyProgress} IS NOT DISTINCT FROM ${row.raw}`,
        ),
      )
      .returning({ id: user.id });
    if (saved) return reply(next);
  }
  return reply(null, 409);
}

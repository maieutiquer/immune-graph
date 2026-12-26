import { entries, studies } from "@repo/knowledge-base";
import { eq } from "drizzle-orm";

import { readAuthBody } from "../auth-guard.server";
import { getServices, isSameOrigin, reply, unavailable } from "../auth.server";
import { features } from "../features.server";
import { linkState, readState } from "../journey";
import { accountProgress } from "../progress.server";
import { user as users } from "../schema.server";
import type { Route } from "./+types/account";

async function account(request: Request, save: boolean) {
  try {
    const { accountSession, baseURL, methods, db } = getServices();
    if (save && !isSameOrigin(request, baseURL)) return reply(null, 403);
    const progress = new URL(request.url).searchParams.has("progress");
    const session = await accountSession(request, save || progress);
    if (session instanceof Response) return session;
    if (!session)
      return save || progress
        ? reply(null, 401)
        : reply({ user: null, place: null, ...methods });
    const { id, name, email, savedPlace, commentary } = session.user;
    if (progress) return await accountProgress(request, id);
    const data = {
      user: { name, email, commentary: commentary ?? true },
      sessionTag: session.sessionTag,
      ...methods,
    };
    if (!save) return reply({ ...data, place: savedPlace ?? null });
    const body = await readAuthBody(request);
    if (body instanceof Response) return body;
    // Update one field at a time so a stale tab cannot overwrite the other.
    let update;
    if ("commentary" in body) {
      if (!features.commentary) return reply(null, 403);
      if (typeof body.commentary !== "boolean" || "place" in body)
        return reply(null, 400);
      update = { commentary: body.commentary };
    } else {
      if (typeof body.place !== "string" || body.place.length > 512)
        return reply(null, 400);
      update = {
        savedPlace: linkState(
          readState(new URLSearchParams(body.place), entries, studies),
        ).toString(),
      };
    }
    const [saved] = await db
      .update(users)
      .set(update)
      .where(eq(users.id, id))
      .returning({ place: users.savedPlace, commentary: users.commentary });
    if (!saved) return reply(null, 401);
    return reply({
      ...data,
      user: { name, email, commentary: saved.commentary },
      place: saved.place,
    });
  } catch (error) {
    return unavailable("account", error);
  }
}

export function loader({ request }: Route.LoaderArgs) {
  // An account read is a same-origin fetch, never a document navigation.
  // Non-browser clients can omit Fetch Metadata. The session still decides access.
  const site = request.headers.get("Sec-Fetch-Site");
  if (
    (site && site !== "same-origin") ||
    request.headers.get("Sec-Fetch-Mode") === "navigate"
  )
    return reply(null, 403);
  return account(request, false);
}

export function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") return reply(null, 405);
  return account(request, true);
}

import { entries, studies } from "@repo/knowledge-base";
import { eq } from "drizzle-orm";

import { readAuthBody } from "../auth-guard.server";
import { getServices, isSameOrigin, reply, unavailable } from "../auth.server";
import { linkState, readState } from "../journey";
import { user as users } from "../schema.server";
import type { Route } from "./+types/account";

async function account(request: Request, save: boolean) {
  try {
    const { accountSession, baseURL, methods, db } = getServices();
    if (save && !isSameOrigin(request, baseURL)) return reply(null, 403);
    const session = await accountSession(request, save);
    if (session instanceof Response) return session;
    if (!session)
      return save
        ? reply(null, 401)
        : reply({ user: null, place: null, ...methods });
    const { id, name, email, savedPlace } = session.user;
    const data = {
      user: { name, email },
      sessionTag: session.sessionTag,
      ...methods,
    };
    if (!save) return reply({ ...data, place: savedPlace ?? null });
    const body = await readAuthBody(request);
    if (body instanceof Response) return body;
    if (typeof body?.place !== "string" || body.place.length > 512)
      return reply(null, 400);
    // Persist only canonical journey state and always take the owner from the session.
    const place = linkState(
      readState(new URLSearchParams(body.place), entries, studies),
    ).toString();
    const result = await db
      .update(users)
      .set({ savedPlace: place })
      .where(eq(users.id, id));
    if (result.rowCount !== 1) return reply(null, 401);
    return reply({ ...data, place });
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

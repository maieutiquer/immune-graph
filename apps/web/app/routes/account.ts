import { entries } from "@repo/knowledge-base";
import { eq } from "drizzle-orm";

import { readAuthBody } from "../auth-guard.server";
import { getServices, isSameOrigin, reply, unavailable } from "../auth.server";
import { linkState, readState } from "../journey";
import { user as users } from "../schema.server";
import type { Route } from "./+types/account";

async function account(request: Request, save: boolean) {
  try {
    const { auth, baseURL, methods, db } = getServices();
    if (save && !isSameOrigin(request, baseURL)) return reply(null, 403);
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session)
      return save
        ? reply(null, 401)
        : reply({ user: null, place: null, ...methods });
    const { id, name, email, savedPlace } = session.user;
    const user = { name, email };
    if (!save) return reply({ user, place: savedPlace ?? null, ...methods });
    const body = await readAuthBody(request);
    if (body instanceof Response) return body;
    if (typeof body?.place !== "string" || body.place.length > 512)
      return reply(null, 400);
    // Persist only canonical journey state and always take the owner from the session.
    const place = linkState(
      readState(new URLSearchParams(body.place), entries),
    ).toString();
    const result = await db
      .update(users)
      .set({ savedPlace: place })
      .where(eq(users.id, id));
    if (result.rowCount !== 1) return reply(null, 401);
    return reply({ user, place, ...methods });
  } catch {
    return unavailable();
  }
}

export function loader({ request }: Route.LoaderArgs) {
  return account(request, false);
}

export function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") return reply(null, 405);
  return account(request, true);
}

import { entries } from "@repo/knowledge-base";

import { getServices, isSameOrigin, reply } from "../auth.server";
import { linkState, readState } from "../journey";
import type { Route } from "./+types/account";

async function account(request: Request, save: boolean) {
  try {
    const { auth, baseURL, google, emailService, pool } = getServices();
    if (save && !isSameOrigin(request, baseURL)) return reply(null, 403);
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session)
      return save
        ? reply(null, 401)
        : reply({ user: null, place: null, google, emailService });
    const { id, name, email, savedPlace } = session.user;
    const user = { name, email };
    if (!save)
      return reply({ user, place: savedPlace ?? null, google, emailService });
    if (
      request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
    )
      return reply(null, 415);
    const body = await request.json().catch(() => null);
    if (typeof body?.place !== "string" || body.place.length > 512)
      return reply(null, 400);
    // Persist only canonical journey state and always take the owner from the session.
    const place = linkState(
      readState(new URLSearchParams(body.place), entries),
    ).toString();
    const result = await pool.query(
      'UPDATE "user" SET "savedPlace" = $1 WHERE id = $2',
      [place, id],
    );
    if (result.rowCount !== 1) return reply(null, 401);
    return reply({ user, place, google, emailService });
  } catch {
    return reply(null, 503);
  }
}

export function loader({ request }: Route.LoaderArgs) {
  return account(request, false);
}

export function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") return reply(null, 405);
  return account(request, true);
}

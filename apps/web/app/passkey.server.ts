import { getAuthenticatorName } from "@better-auth/passkey";
import { eq } from "drizzle-orm";

import { isRecord } from "./account-data.ts";
import { readAuthBody } from "./auth-guard.server.ts";
import {
  getServices,
  isSameOrigin,
  reply,
  unavailable,
} from "./auth.server.ts";
import { passkey } from "./schema.server.ts";

const reads = new Set([
  "passkey/generate-register-options",
  "passkey/generate-authenticate-options",
  "passkey/list-user-passkeys",
]);
const writes = new Set([
  "passkey/verify-registration",
  "passkey/verify-authentication",
  "passkey/delete-passkey",
]);

export async function handlePasskey(request: Request, path: string) {
  const read = request.method === "GET" && reads.has(path);
  if (!read && !(request.method === "POST" && writes.has(path)))
    return reply(null, 404);
  const url = new URL(request.url);
  if (url.pathname !== "/api/auth/" + path || url.search)
    return reply(null, 400);
  try {
    const { auth, accountSession, baseURL, guard, methods, db } = getServices();
    if (!methods.passkeys) return reply(null, 404);
    // GET options set a challenge cookie. Reject navigations and cross-site
    // requests even though the browser doesn't send Origin on same-origin GET.
    if (read && request.headers.get("Sec-Fetch-Site") !== "same-origin")
      return reply(null, 403);
    if (
      (!read || request.headers.has("origin")) &&
      !isSameOrigin(request, baseURL)
    )
      return reply(null, 403);
    const blocked = await guard(request, path);
    if (blocked) return blocked;
    if (!read) {
      const body = await readAuthBody(request, 64 * 1024);
      if (body instanceof Response) return body;
      if (
        path !== "passkey/delete-passkey" &&
        (Object.keys(body).length !== 1 || !body.response)
      ) {
        // No client-supplied identity, label or request to issue a new
        // session on enrollment.
        return reply(null, 400);
      }
    }
    const enrolling =
      path === "passkey/generate-register-options" ||
      path === "passkey/verify-registration";
    const listing = path === "passkey/list-user-passkeys";
    if (enrolling || listing || path === "passkey/delete-passkey") {
      const active = await accountSession(request);
      if (active instanceof Response) return active;
      if (!active) return reply(null, 401);
      const age = Date.now() - active.createdAt.getTime();
      if (!listing && !(age >= 0 && age < auth.options.session.freshAge * 1000))
        return reply(null, 403);
      if (enrolling) {
        const keys = await db
          .select({ id: passkey.id })
          .from(passkey)
          .where(eq(passkey.userId, active.user.id))
          .limit(10);
        if (keys.length === 10) return reply(null, 409);
      }
    }

    const response = await auth.handler(request);
    if (response.status >= 500) return unavailable("passkey");
    if (!response.ok) return reply(null, response.status);
    // Expose public ceremony options, minimal key labels and HttpOnly cookies.
    // Never return the raw authentication session or credential records.
    let data: unknown = { ok: true };
    if (listing) {
      const keys: unknown = await response.json();
      if (!Array.isArray(keys)) return unavailable("passkey");
      data = keys.map((key: unknown) => {
        if (
          !isRecord(key) ||
          typeof key.id !== "string" ||
          typeof key.createdAt !== "string"
        )
          throw new Error("Invalid passkey record");
        return {
          id: key.id,
          createdAt: key.createdAt,
          label:
            getAuthenticatorName(
              typeof key.aaguid === "string" ? key.aaguid : undefined,
            ) ?? "Passkey",
        };
      });
    } else if (read) data = await response.json();
    const result = reply(data);
    for (const cookie of response.headers.getSetCookie())
      result.headers.append("Set-Cookie", cookie);
    return result;
  } catch (error) {
    return unavailable("passkey", error);
  }
}

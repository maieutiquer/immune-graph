import { readAuthBody } from "../auth-guard.server.ts";
import {
  getServices,
  isSameOrigin,
  reply,
  unavailable,
} from "../auth.server.ts";
import { handlePasskey } from "../passkey.server.ts";
import type { Route } from "./+types/auth";

export async function loader({ request, params }: Route.LoaderArgs) {
  if (params["*"]?.startsWith("passkey/"))
    return handlePasskey(request, params["*"]);
  if (params["*"] !== "callback/google") return reply(null, 404);
  try {
    const { auth, baseURL, guard } = getServices();
    const blocked = await guard(request, params["*"]);
    if (blocked) return blocked;
    const response = await auth.handler(request);
    if (!response.ok && !response.headers.get("Location"))
      return Response.redirect(baseURL + "/?error=login");
    return response;
  } catch {
    return unavailable();
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const path = params["*"];
  if (path?.startsWith("passkey/")) return handlePasskey(request, path);
  if (
    !path ||
    request.method !== "POST" ||
    ![
      "sign-up/email",
      "sign-in/email",
      "sign-in/social",
      "sign-out",
      "email-otp/send-verification-otp",
      "email-otp/verify-email",
      "email-otp/request-password-reset",
      "email-otp/reset-password",
    ].includes(path)
  )
    return reply(null, 404);
  try {
    const { auth, accountSession, baseURL, guard, methods } = getServices();
    if (
      (path === "sign-in/email" || path === "sign-up/email") &&
      !methods.passwordLogin
    )
      return reply(null, 404);
    if (path?.startsWith("email-otp/") && !methods.emailService)
      return reply(null, 404);
    if (!isSameOrigin(request, baseURL)) return reply(null, 403);
    const body = await readAuthBody(request);
    if (body instanceof Response) return body;
    if (
      path === "email-otp/send-verification-otp" &&
      body.type !== "email-verification"
    )
      return reply(null, 400);
    if (
      (path === "email-otp/reset-password" ||
        path === "email-otp/verify-email") &&
      (typeof body.otp !== "string" || !/^\d{6}$/.test(body.otp))
    )
      return reply(null, 400);
    if (
      path === "sign-in/social" &&
      (body.provider !== "google" ||
        body.idToken ||
        body.disableRedirect !== true)
    )
      return reply(null, 400);
    const blocked = await guard(request, path, body);
    if (blocked) return blocked;
    if (path === "sign-out") {
      const active = await accountSession(request);
      if (active instanceof Response) return active;
      if (!active) return reply(null, 401);
    }
    const response = await auth.handler(request);
    if (response.status >= 500) return unavailable();
    if (!response.ok) return reply(null, response.status);
    if (params["*"] === "sign-in/social") return response;
    // Keep session tokens in HttpOnly cookies, never in the browser's JSON.
    const result = reply({ ok: true });
    for (const cookie of response.headers.getSetCookie())
      result.headers.append("Set-Cookie", cookie);
    return result;
  } catch {
    return unavailable();
  }
}

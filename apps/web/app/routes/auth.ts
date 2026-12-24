import { getServices, isSameOrigin, reply } from "../auth.server.ts";
import type { Route } from "./+types/auth";

export async function loader({ request, params }: Route.LoaderArgs) {
  if (params["*"] !== "callback/google") return reply(null, 404);
  try {
    const { auth, baseURL } = getServices();
    const response = await auth.handler(request);
    if (!response.ok && !response.headers.get("Location"))
      return Response.redirect(baseURL + "/?error=login");
    return response;
  } catch {
    return reply(null, 503);
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  if (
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
    ].includes(params["*"] ?? "")
  )
    return reply(null, 404);
  try {
    const { auth, baseURL, methods } = getServices();
    const path = params["*"];
    if (
      (path === "sign-in/email" || path === "sign-up/email") &&
      !methods.passwordLogin
    )
      return reply(null, 404);
    if (path?.startsWith("email-otp/") && !methods.emailService)
      return reply(null, 404);
    if (!isSameOrigin(request, baseURL)) return reply(null, 403);
    if (
      request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
    )
      return reply(null, 415);
    if (Number(request.headers.get("content-length")) > 8192)
      return reply(null, 413);
    const body = await request
      .clone()
      .json()
      .catch(() => null);
    if (!body || typeof body !== "object") return reply(null, 400);
    if (
      path === "email-otp/send-verification-otp" &&
      body.type !== "email-verification"
    )
      return reply(null, 400);
    if (
      path === "sign-in/social" &&
      (body.provider !== "google" ||
        body.idToken ||
        body.disableRedirect !== true)
    )
      return reply(null, 400);
    const response = await auth.handler(request);
    if (!response.ok) return reply(null, response.status);
    if (params["*"] === "sign-in/social") return response;
    // Keep session tokens in HttpOnly cookies, never in the browser's JSON.
    const result = reply({ ok: true });
    for (const cookie of response.headers.getSetCookie())
      result.headers.append("Set-Cookie", cookie);
    return result;
  } catch {
    return reply(null, 503);
  }
}

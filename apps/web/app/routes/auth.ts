import { entries } from "@repo/knowledge-base";

import { readAuthBody } from "../auth-guard.server.ts";
import {
  getServices,
  isSameOrigin,
  reply,
  unavailable,
} from "../auth.server.ts";
import { linkState, readState } from "../journey.ts";
import { hostedOrigin } from "../origin.server.ts";
import { handlePasskey } from "../passkey.server.ts";
import { commonPassword, passwordRequest } from "../password.server.ts";
import { reportIncident } from "../report.server.ts";
import { setResponseHeaders } from "../response-headers.server.ts";
import type { Route } from "./+types/auth";

export async function loader(
  { request, params }: Route.LoaderArgs,
  services = getServices,
) {
  if (params["*"]?.startsWith("passkey/"))
    return handlePasskey(request, params["*"]);
  if (params["*"] !== "callback/google") return reply(null, 404);
  // This is a browser navigation. Route every failure back to the sign-in
  // dialog without forwarding provider error details or exposing JSON.
  const headers = new Headers({
    Location: (hostedOrigin(process.env.APP_ENV) ?? "") + "/?error=login",
  });
  setResponseHeaders(headers, "account");
  try {
    const { auth, baseURL, guard } = services();
    const blocked = await guard(request, params["*"]);
    if (!blocked) {
      const response = await auth.handler(request);
      for (const cookie of response.headers.getSetCookie())
        headers.append("Set-Cookie", cookie);
      const location = response.headers.get("Location");
      if (response.status >= 300 && response.status < 400 && location) {
        const destination = new URL(location, baseURL);
        if (destination.origin === baseURL && destination.pathname === "/") {
          // Keep the atlas view on cancellation, never a provider message,
          // fragment, quiz answer or caller-supplied return URL.
          const view = readState(destination.searchParams, entries);
          const params = linkState(view);
          if (destination.searchParams.has("error")) {
            params.delete("evidence");
            params.set("error", "login");
          }
          const target = new URL("/", baseURL);
          target.search = params.toString();
          headers.set("Location", target.href);
        }
      } else if (response.status >= 500)
        reportIncident("auth_service_error", "callback");
    }
  } catch (error) {
    reportIncident("auth_service_error", "callback", error);
  }
  return new Response(null, { status: 302, headers });
}

export async function action(
  { request, params }: Route.ActionArgs,
  services = getServices,
) {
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
    const { auth, accountSession, baseURL, guard, methods } = services();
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
        Object.keys(body).some(
          (key) =>
            ![
              "provider",
              "callbackURL",
              "errorCallbackURL",
              "disableRedirect",
            ].includes(key),
        ) ||
        body.disableRedirect !== true)
    )
      return reply(null, 400);
    const choosingPassword =
      path === "sign-up/email" || path === "email-otp/reset-password";
    if (
      choosingPassword &&
      typeof body.password === "string" &&
      typeof body.email === "string" &&
      commonPassword(body.password, body.email)
    ) {
      const rejected = reply(null, 422);
      rejected.headers.set("X-Password-Rejected", "common");
      return rejected;
    }
    const blocked = await guard(request, path, body);
    if (blocked) return blocked;
    if (path === "sign-out") {
      const active = await accountSession(request);
      if (active instanceof Response) return active;
      if (!active) return reply(null, 401);
    }
    const response =
      choosingPassword || path === "sign-in/email"
        ? await passwordRequest(() => auth.handler(request))
        : await auth.handler(request);
    if (response.status === 429) {
      const result = reply(null, 429);
      const retry = response.headers.get("Retry-After");
      if (retry && /^\d+$/.test(retry))
        result.headers.set("Retry-After", retry);
      return result;
    }
    if (response.status >= 500) return unavailable("auth");
    if (!response.ok) return reply(null, response.status);
    if (path === "sign-in/social") {
      const result = new Response(response.body, response);
      setResponseHeaders(result.headers, "account");
      return result;
    }
    // Keep session tokens in HttpOnly cookies, never in the browser's JSON.
    const result = reply({ ok: true });
    for (const cookie of response.headers.getSetCookie())
      result.headers.append("Set-Cookie", cookie);
    return result;
  } catch (error) {
    return unavailable("auth", error);
  }
}

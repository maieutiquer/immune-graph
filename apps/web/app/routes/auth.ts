import { entries, studies } from "@repo/knowledge-base";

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
          const view = readState(destination.searchParams, entries, studies);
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

const fields = new Map<string, string[]>([
  ["sign-up/email", ["name", "email", "password"]],
  ["sign-in/email", ["email", "password"]],
  [
    "sign-in/social",
    ["provider", "callbackURL", "errorCallbackURL", "disableRedirect"],
  ],
  ["sign-out", []],
  ["email-otp/send-verification-otp", ["email", "type"]],
  ["email-otp/verify-email", ["email", "otp", "password"]],
  ["email-otp/request-password-reset", ["email"]],
  ["email-otp/reset-password", ["email", "otp", "password"]],
]);

export async function action(
  { request, params }: Route.ActionArgs,
  services = getServices,
) {
  const path = params["*"];
  if (path?.startsWith("passkey/")) return handlePasskey(request, path);
  if (!path || request.method !== "POST") return reply(null, 404);
  const allowed = fields.get(path);
  if (!allowed) return reply(null, 404);
  const url = new URL(request.url);
  if (url.pathname !== "/api/auth/" + path || url.search)
    return reply(null, 400);
  let respondAfter = 0;
  try {
    const {
      auth,
      accountSession,
      baseURL,
      guard,
      hasCredential,
      methods,
      verifyEmail,
    } = services();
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
    if (Object.keys(body).some((key) => !allowed.includes(key)))
      return reply(null, 400);
    if (
      path === "sign-up/email" &&
      (typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.length > 80)
    )
      return reply(null, 400);
    const verifying = path === "email-otp/verify-email";
    const password = body.password;
    if (
      verifying &&
      (typeof password !== "string" ||
        password.length < 15 ||
        password.length > 128)
    )
      return reply(null, 400);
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
      (body.provider !== "google" || body.disableRedirect !== true)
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
    const sendsMail =
      methods.emailService &&
      (path === "sign-up/email" ||
        path === "email-otp/send-verification-otp" ||
        path === "email-otp/request-password-reset");
    const handle = async () => {
      const blocked = await guard(request, path, body);
      if (blocked) return blocked;
      // Start after throttling and before any account-dependent work. Allow
      // three seconds for delivery and another second for normal DB latency.
      if (sendsMail) respondAfter = performance.now() + 4000;
      // Invalid codes must also take comparable time when there is no
      // password to reset and we skip the OTP lookup.
      else if (path === "email-otp/reset-password")
        respondAfter = performance.now() + 1000;
      // Recovery can replace an existing password, never add one to a
      // Google-only account. Check again when consuming a previously issued code.
      if (
        path === "email-otp/request-password-reset" ||
        path === "email-otp/reset-password"
      ) {
        if (typeof body.email !== "string") return reply(null, 400);
        if (!(await hasCredential(body.email)))
          return sendsMail ? reply({ ok: true }) : reply(null, 400);
      }
      if (path === "sign-out") {
        const active = await accountSession(request);
        if (active instanceof Response) return active;
        if (!active) return reply(null, 401);
      }
      const response =
        verifying && typeof password === "string"
          ? await verifyEmail(request, password)
          : await auth.handler(request);
      if (response.status >= 500) return unavailable("auth");
      // An exhausted code must look like an absent or invalid code.
      // Keep origin failures and the shared guard's 429 separate.
      if (
        (verifying || path === "email-otp/reset-password") &&
        response.status === 403
      )
        return reply(null, 400);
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
    };
    // Shed excess password submissions before spending database and mail
    // budgets. All accepted submissions still pass through the shared guard.
    return await (choosingPassword || verifying || path === "sign-in/email"
      ? passwordRequest(handle)
      : handle());
  } catch (error) {
    return unavailable("auth", error);
  } finally {
    // Release the password slot before waiting. Keep delivery attached to
    // the request so Cloud Run cannot suspend it after responding.
    const delay = respondAfter - performance.now();
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { Pool } from "pg";

import { authSchema } from "./auth-config.server.ts";

function googleCredentials(raw: string | undefined, callback: string) {
  if (!raw) return;
  const { web } = JSON.parse(raw);
  if (
    !web?.client_id ||
    !web.client_secret ||
    (web.redirect_uris && !web.redirect_uris.includes(callback))
  ) {
    throw new Error("Check the OAuth Web client and redirect URI");
  }
  return {
    clientId: String(web.client_id),
    clientSecret: String(web.client_secret),
    requireEmailVerification: true,
  };
}

type Mail = { resendKey: string; from: string };

function hostedCredentials(raw: string | undefined) {
  const config: Partial<Mail & { secret: string }> = JSON.parse(raw || "{}");
  if (typeof config?.secret !== "string" || config.secret.length < 32)
    throw new Error("Missing session signing secret");
  if (!("resendKey" in config) && !("from" in config))
    return { secret: config.secret, mail: undefined };
  // A partial mail setup is a configuration error. Never skip verification.
  if (
    typeof config.resendKey !== "string" ||
    !config.resendKey.startsWith("re_") ||
    typeof config.from !== "string" ||
    !/^[^\s@<>]+@[^\s@<>]+$/.test(config.from)
  )
    throw new Error("Invalid email configuration");
  return {
    secret: config.secret,
    mail: {
      resendKey: config.resendKey,
      from: config.from,
    },
  };
}

function mailPlugin(mail: Mail) {
  return emailOTP({
    storeOTP: "hashed",
    allowedAttempts: 3,
    expiresIn: 300,
    overrideDefaultEmailVerification: true,
    async sendVerificationOTP({ email, otp, type }) {
      if (type !== "email-verification" && type !== "forget-password")
        throw new Error("Unsupported email request");
      const purpose =
        type === "forget-password"
          ? "Reset your password"
          : "Verify your email";
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + mail.resendKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `Immune Graph <${mail.from}>`,
          to: [email],
          subject: purpose + " · Immune Graph",
          text: `${purpose} using this code: ${otp}\n\nThe code expires in 5 minutes. Never share it with anyone. If you did not request this, ignore this email.`,
        }),
      });
      if (!result.ok) throw new Error("Account email delivery failed");
    },
  });
}

export function createServices(testMail?: Mail) {
  const local = process.env.APP_ENV === "local";
  const raw = process.env.BETTER_AUTH_SECRET;
  const { secret, mail } = local
    ? { secret: raw, mail: testMail }
    : hostedCredentials(raw);
  const baseURL = process.env.BETTER_AUTH_URL;
  const connectionString = process.env.DATABASE_URL;
  if (!secret || secret.length < 32 || !baseURL || !connectionString)
    throw new Error("Accounts are not configured");
  const url = new URL(connectionString);
  if (local) {
    if (
      !["127.0.0.1", "db"].includes(url.hostname) ||
      !/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(baseURL)
    )
      throw new Error("Expected local database and origin");
  } else if (
    !["production", "staging"].includes(process.env.APP_ENV ?? "") ||
    baseURL !==
      (process.env.APP_ENV === "staging"
        ? "https://staging.immuneroutes.org"
        : "https://immuneroutes.org") ||
    !url.password ||
    !url.hostname.split(".")[0].endsWith("-pooler") ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.username !== "immune_graph_" + process.env.APP_ENV ||
    url.search !== "?sslmode=verify-full&channel_binding=require" ||
    !url.hostname.endsWith(".neon.tech")
  )
    throw new Error("Invalid hosted account configuration");

  const google = googleCredentials(
    process.env.GOOGLE_OAUTH_JSON,
    baseURL + "/api/auth/callback/google",
  );
  if (!local && !google) throw new Error("Missing Google credentials");
  const pool = new Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
    query_timeout: 10000,
    enableChannelBinding: !local,
  });
  pool.on("error", () => console.error("Idle database connection closed"));
  const passwordLogin = local || Boolean(mail);
  const auth = betterAuth({
    ...authSchema,
    appName: "Immune Graph",
    onAPIError: { errorURL: baseURL + "/" },
    telemetry: { enabled: false },
    baseURL,
    secret,
    database: pool,
    plugins: mail ? [mailPlugin(mail)] : [],
    emailVerification: {
      sendOnSignUp: Boolean(mail),
      autoSignInAfterVerification: false,
    },
    emailAndPassword: {
      requireEmailVerification: Boolean(mail),
      revokeSessionsOnPasswordReset: true,
      enabled: passwordLogin,
      minPasswordLength: 15,
      maxPasswordLength: 128,
    },
    socialProviders: google ? { google } : {},
    account: { accountLinking: { enabled: false }, encryptOAuthTokens: true },
    advanced: { useSecureCookies: !local },
    // Auth errors can contain database details. Public responses stay generic.
    logger: { disabled: true },
  });
  return {
    auth,
    pool,
    baseURL,
    methods: {
      google: Boolean(google),
      passwordLogin,
      emailService: Boolean(mail),
    },
  };
}

let services: ReturnType<typeof createServices> | undefined;
export function getServices() {
  return (services ??= createServices());
}

export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function isSameOrigin(request: Request, baseURL: string) {
  return request.headers.get("Origin") === baseURL;
}

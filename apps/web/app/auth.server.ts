import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, timingSafeEqual } from "node:crypto";

import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { verifyPassword } from "better-auth/crypto";
import { emailOTP } from "better-auth/plugins/email-otp";
import { and, defineRelations, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { isRecord } from "./account-data.ts";
import { authFields, passkeyPlugin } from "./auth-config.server.ts";
import { createAuthGuard } from "./auth-guard.server.ts";
import { hostedOrigin } from "./origin.server.ts";
import { reportIdleDisconnect, reportIncident } from "./report.server.ts";
import { reply } from "./response-headers.server.ts";
import * as schema from "./schema.server.ts";

const relations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session(),
    accounts: r.many.account(),
    passkeys: r.many.passkey(),
  },
  session: {
    user: r.one.user({
      from: r.session.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  account: {
    user: r.one.user({
      from: r.account.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  passkey: {
    user: r.one.user({
      from: r.passkey.userId,
      to: r.user.id,
      optional: false,
    }),
  },
}));

function googleCredentials(raw: string | undefined, callback: string) {
  if (!raw) return;
  const config: unknown = JSON.parse(raw);
  const web = isRecord(config) ? config.web : undefined;
  if (
    !isRecord(web) ||
    typeof web.client_id !== "string" ||
    !web.client_id.trim() ||
    typeof web.client_secret !== "string" ||
    !web.client_secret.trim() ||
    ("redirect_uris" in web &&
      (!Array.isArray(web.redirect_uris) ||
        !web.redirect_uris.every((uri: unknown) => typeof uri === "string") ||
        !web.redirect_uris.includes(callback)))
  ) {
    throw new Error("Check the OAuth Web client and redirect URI");
  }
  return {
    clientId: web.client_id,
    clientSecret: web.client_secret,
    requireEmailVerification: true,
  };
}

type Mail = { resendKey: string; from: string };

function hostedCredentials(raw: string | undefined) {
  const config: unknown = JSON.parse(raw || "{}");
  if (
    !isRecord(config) ||
    typeof config.secret !== "string" ||
    config.secret.length < 32
  )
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

function mailPlugin(
  mail: Mail,
  environment: string,
  reserveDelivery: ReturnType<typeof createAuthGuard>["reserveDelivery"],
) {
  const subjectPrefix = environment === "staging" ? "[Staging] " : "";
  return emailOTP({
    storeOTP: "hashed",
    allowedAttempts: 3,
    expiresIn: 300,
    overrideDefaultEmailVerification: true,
    async sendVerificationOTP({ email, otp, type }) {
      if (type !== "email-verification" && type !== "forget-password")
        throw new Error("Unsupported email request");
      if (await reserveDelivery(type)) throw new APIError("TOO_MANY_REQUESTS");
      const purpose =
        type === "forget-password"
          ? "Reset your password"
          : "Verify your email";
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(3000),
        headers: {
          Authorization: "Bearer " + mail.resendKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `Immune Routes <${mail.from}>`,
          to: [email],
          subject: subjectPrefix + purpose + " · Immune Routes",
          text: `${purpose} using this code: ${otp}\n\nThe code expires in 5 minutes. Never share it with anyone. If you did not request this, ignore this email.`,
        }),
      }).catch(() => undefined);
      // Better Auth catches background errors. Report at dispatch without
      // logging the provider response or revealing which addresses exist.
      if (!result?.ok) reportIncident("email_delivery_error");
    },
  });
}

export function createServices(testMail?: Mail) {
  const environment = process.env.APP_ENV ?? "";
  const local = environment === "local";
  const passkeys = local || process.env.PASSKEYS_ENABLED === "true";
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
    baseURL !== hostedOrigin(process.env.APP_ENV) ||
    !url.password ||
    !url.hostname.split(".")[0]?.endsWith("-pooler") ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.username !== "immune_routes_" + process.env.APP_ENV ||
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
  pool.on("error", reportIdleDisconnect);
  const db = drizzle({ client: pool, relations, paramsInErrors: false });
  const passwordLogin = local || Boolean(mail);
  const { guard, reserveDelivery } = createAuthGuard(
    db,
    secret,
    environment,
    Boolean(mail),
  );
  // Only the route that checked this request's password may confirm an email.
  const confirmation = new AsyncLocalStorage<string>();
  const auth = betterAuth({
    ...authFields,
    appName: "Immune Routes",
    onAPIError: { errorURL: baseURL + "/" },
    telemetry: { enabled: false },
    baseURL,
    secret,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
      camelCase: true,
      transaction: true,
    }),
    plugins: [
      ...(mail ? [mailPlugin(mail, environment, reserveDelivery)] : []),
      ...(passkeys ? [passkeyPlugin(baseURL)] : []),
    ],
    session: { freshAge: 300 },
    emailVerification: {
      sendOnSignUp: Boolean(mail),
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      // Better Auth calls this after consuming the OTP and before activating
      // the credential. Never approve a password the mailbox owner cannot supply.
      async beforeEmailVerification(user) {
        const password = confirmation.getStore();
        if (!password || user.emailVerified) throw new APIError("BAD_REQUEST");
        const [credential] = await db
          .select({ hash: schema.account.password })
          .from(schema.account)
          .where(
            and(
              eq(schema.account.userId, user.id),
              eq(schema.account.accountId, user.id),
              eq(schema.account.providerId, "credential"),
            ),
          );
        if (
          !credential?.hash ||
          !(await verifyPassword({ hash: credential.hash, password }))
        )
          throw new APIError("BAD_REQUEST");
      },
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
    // This also turns off Better Auth's raw-IP limiter. The route guard below
    // owns the shared rateLimit table and stores only keyed hashes.
    advanced: {
      // Better Auth prepends __Secure- when useSecureCookies is on.
      // Set Secure explicitly instead so browsers enforce the __Host- rules.
      useSecureCookies: false,
      defaultCookieAttributes: { secure: !local, path: "/" },
      cookiePrefix: !local
        ? "__Host-immune-routes"
        : baseURL === "http://localhost:5173"
          ? undefined
          : "immune-routes-" + new URL(baseURL).port,
      database: { joins: true },
      ipAddress: { disableIpTracking: true },
    },
    // Auth errors can contain database details. Public responses stay generic.
    logger: { disabled: true },
  });
  return {
    auth,
    verifyEmail: (request: Request, password: string) =>
      confirmation.run(password, () => auth.handler(request)),
    // Match the identity accepted by password sign-in without loading
    // password hashes or any of the user's provider tokens.
    hasCredential: async (email: string) => {
      const { user, account } = schema;
      const [credential] = await db
        .select({ id: account.id })
        .from(user)
        .innerJoin(account, eq(account.userId, user.id))
        .where(
          and(
            eq(user.email, email.toLowerCase()),
            eq(account.providerId, "credential"),
            eq(account.accountId, user.id),
            isNotNull(account.password),
          ),
        )
        .limit(1);
      return Boolean(credential);
    },
    // The cookie remains the only credential. Bind dialog actions to the
    // session that opened it, even if another tab has since changed the cookie.
    accountSession: async (request: Request, checkTag = true) => {
      const active = await auth.api.getSession({ headers: request.headers });
      if (!active) return null;
      const sessionTag = createHmac("sha256", secret)
        .update("immune-routes:account:v1:" + active.session.id)
        .digest("base64url");
      if (checkTag) {
        const supplied = Buffer.from(
          request.headers.get("X-Account-Session") ?? "",
        );
        const expected = Buffer.from(sessionTag);
        if (
          supplied.length !== expected.length ||
          !timingSafeEqual(supplied, expected)
        )
          return reply(null, 412);
      }
      return {
        user: active.user,
        createdAt: active.session.createdAt,
        sessionTag,
      };
    },
    guard,
    db,
    pool,
    baseURL,
    methods: {
      google: Boolean(google),
      passwordLogin,
      emailService: Boolean(mail),
      ...(passkeys && { passkeys: true }),
    },
  };
}

let services: ReturnType<typeof createServices> | undefined;
export function getServices() {
  return (services ??= createServices());
}

export async function closeServices() {
  await services?.pool.end();
}

export { reply };

export function isSameOrigin(request: Request, baseURL: string) {
  return request.headers.get("Origin") === baseURL;
}

export function unavailable(
  route: "account" | "auth" | "passkey",
  error?: unknown,
) {
  reportIncident("auth_service_error", route, error);
  return reply(null, 503);
}

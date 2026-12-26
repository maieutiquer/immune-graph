import { createHmac } from "node:crypto";

import { isValidIP, normalizeIP } from "@better-auth/core/utils/ip";
import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { isRecord } from "./account-data.ts";
import { reportIncident } from "./report.server.ts";
import { reply } from "./response-headers.server.ts";
import { rateLimit, session } from "./schema.server.ts";

const minute = 60_000;
const day = 1440 * minute;
const challengeStarts = new Set([
  "sign-in/social",
  "passkey/generate-authenticate-options",
  "passkey/generate-register-options",
]);

// Direct Cloud Run ingress adds one hop. Earlier entries can be user-supplied.
// Revisit before adding a CDN or load balancer. Malformed tails share a bucket.
export function clientNetwork(headers: Headers) {
  const last = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return last && isValidIP(last)
    ? normalizeIP(last, { ipv6Subnet: 64 })
    : "unknown";
}

function destination(email: string) {
  const [name = "", domain] = email.trim().toLowerCase().split("@");
  // Collapse aliases for throttling only. Preserve the actual account address.
  if (domain === "gmail.com" || domain === "googlemail.com")
    return name.replace(/\+.*/, "").replaceAll(".", "") + "@gmail.com";
  return name + "@" + domain;
}

function reject(status: number) {
  return reply(null, status);
}

// Also bound chunked requests. Leave the original stream intact for Better Auth.
export async function readAuthBody(
  request: Request,
  limit = 8192,
): Promise<Record<string, unknown> | Response> {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !==
    "application/json"
  )
    return reject(415);
  if (Number(request.headers.get("content-length")) > limit) return reject(413);
  const reader = request.clone().body?.getReader();
  if (!reader) return reject(400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      void reader.cancel().catch(() => {});
      return reject(413);
    }
    chunks.push(value);
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (isRecord(parsed)) return parsed;
  } catch {
    return reject(400);
  }
  return reject(400);
}

type Scope = "ip" | "destination" | "global";

export function createAuthGuard(
  db: NodePgDatabase,
  secret: string,
  environment: string,
  mailEnabled: boolean,
) {
  // Keep the few global limits separate so rotating addresses cannot evict them.
  const blocked = new Map<string, number>();
  const globalBlocks = new Map<string, number>();
  const nextWarning = new Map<Scope, number>();
  const staging = environment === "staging";
  const dailyLimit = staging ? 20 : 75;
  const verificationLimit = staging ? 16 : 60;
  let nextPrune = 0;
  let nextIncident = 0;

  function denied(scope: Scope, until: number) {
    const now = Date.now();
    if (scope === "global" && now >= nextIncident) {
      nextIncident = now + 60 * minute;
      reportIncident("auth_budget_exhausted");
    }
    if ((nextWarning.get(scope) ?? 0) <= now) {
      nextWarning.set(scope, now + minute);
      console.warn(
        JSON.stringify({
          severity: "WARNING",
          event: "auth_rate_limited",
          scope,
        }),
      );
    }
    const response = reject(429);
    response.headers.set(
      "Retry-After",
      String(Math.max(1, Math.ceil((until - now) / 1000))),
    );
    return response;
  }

  async function consume(
    scope: Scope,
    group: string,
    value: string,
    max: number,
    window = minute,
    amount = 1,
    blockKey = group,
  ) {
    const now = Date.now();
    const start = now - (now % window);
    const key = createHmac("sha256", secret)
      .update("immune-routes:rate:v1:" + scope + ":" + group + ":" + value)
      .digest("hex");
    const cache = scope === "global" ? globalBlocks : blocked;
    const cacheKey = scope === "global" ? blockKey : key;
    const until = cache.get(cacheKey);
    if (until && until > now) return denied(scope, until);
    // Better Auth's rateLimit table already has a unique key and DML grants.
    // Atomic conditional increments work across all Cloud Run instances.
    const [result] = await db
      .insert(rateLimit)
      .values({
        id: crypto.randomUUID(),
        key,
        count: amount,
        lastRequest: start,
      })
      .onConflictDoUpdate({
        target: rateLimit.key,
        set: {
          count: sql`CASE WHEN ${rateLimit.lastRequest} < ${start} THEN excluded.count ELSE ${rateLimit.count} + excluded.count END`,
          lastRequest: sql`GREATEST(${rateLimit.lastRequest},excluded."lastRequest")`,
        },
        setWhere: sql`${rateLimit.lastRequest} < ${start} OR ${rateLimit.count} < ${max}`,
      })
      .returning({ count: rateLimit.count });
    if (result) {
      // Only the increment crossing the threshold emits an early warning.
      if (group === "delivery" && amount && result.count === verificationLimit)
        console.warn(
          JSON.stringify({ severity: "WARNING", event: "auth_mail_reserve" }),
        );
      if (group === "delivery" && amount && result.count === dailyLimit)
        console.warn(
          JSON.stringify({ severity: "WARNING", event: "auth_mail_exhausted" }),
        );
      return;
    }
    if (cache.size >= 1024) cache.clear();
    cache.set(cacheKey, start + window);
    return denied(scope, start + window);
  }

  // Check capacity before any account lookup. Debit the shared Resend budget
  // only at dispatch, so nonexistent recovery addresses cannot spend it.
  // Both purposes debit one atomic counter, but only resets may use the
  // final fifth. A cached verification denial must never block recovery.
  const mailBudget = (reset: boolean, amount: 0 | 1) =>
    consume(
      "global",
      "delivery",
      "",
      reset ? dailyLimit : verificationLimit,
      day,
      amount,
      reset ? "delivery" : "verification",
    );

  async function prune(now: number) {
    // Claim the slot before yielding. Concurrent requests on this instance
    // skip cleanup, and a failed statement gets a one-minute cooldown.
    nextPrune = Infinity;
    let delay = minute;
    try {
      const result = await db.execute<{ backlog: boolean }>(sql`
        WITH stale AS MATERIALIZED (
          SELECT id FROM ${rateLimit} WHERE "lastRequest" < ${now - day}
          ORDER BY "lastRequest" LIMIT 1000 FOR UPDATE SKIP LOCKED
        ), pruned AS (
          DELETE FROM ${rateLimit} WHERE id IN (SELECT id FROM stale)
        ), expired AS MATERIALIZED (
          SELECT id FROM ${session} WHERE "expiresAt" < now()
          ORDER BY "expiresAt" LIMIT 500 FOR UPDATE SKIP LOCKED
        ), revoked AS (
          DELETE FROM ${session} WHERE id IN (SELECT id FROM expired)
        )
        SELECT (SELECT count(*) FROM stale) = 1000
            OR (SELECT count(*) FROM expired) = 500 AS backlog`);
      // A full batch suggests more work. Leave it to a later request.
      delay = result.rows[0]?.backlog ? 5_000 : 60 * minute;
    } finally {
      nextPrune = Date.now() + delay;
    }
  }

  async function guard(
    request: Request,
    path: string,
    body?: Record<string, unknown>,
  ) {
    const now = Date.now();
    // Count before looking up the user, including unknown addresses. Sharing
    // budgets across signup, resend and recovery closes alternate send paths.
    const send =
      mailEnabled &&
      [
        "sign-up/email",
        "email-otp/send-verification-otp",
        "email-otp/request-password-reset",
      ].includes(path);
    const reset = path === "email-otp/request-password-reset";
    const emailRoute = path.endsWith("/email") || path.startsWith("email-otp/");
    const group = !emailRoute
      ? "challenge"
      : send
        ? "send"
        : path.startsWith("email-otp/")
          ? "otp"
          : "password";
    const challenge = challengeStarts.has(path);
    // Once a global budget is spent, skip even the IP and address upserts.
    // Don't prevent completing existing challenges or signing out.
    if (emailRoute || challenge) {
      const until = Math.max(
        globalBlocks.get(group) ?? 0,
        send && !reset ? (globalBlocks.get("verification") ?? 0) : 0,
        send ? (globalBlocks.get("delivery") ?? 0) : 0,
      );
      if (until > now) return denied("global", until);
    }
    if (now >= nextPrune) await prune(now);
    const ip =
      environment === "local" ? "local" : clientNetwork(request.headers);
    if (!emailRoute) {
      const limited = await consume(
        "ip",
        path.startsWith("passkey/") ? "passkey" : path,
        ip,
        30,
      );
      if (limited || !challenge) return limited;
      return consume("global", group, "", 120);
    }
    const email = body?.email;
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^@\s]+@[^@\s]+$/.test(email)
    )
      return reject(400);
    const minuteLimit = await consume("ip", group, ip, send ? 5 : 12);
    if (minuteLimit) return minuteLimit;
    if (send) {
      const networkLimit =
        (await consume("ip", "send-hour", ip, staging ? 6 : 10, 60 * minute)) ??
        (await consume("ip", "send-day", ip, staging ? 10 : 20, day));
      if (networkLimit) return networkLimit;
    }
    // A throttled network must not debit an unrelated recipient's quota.
    const recipientLimit = await consume(
      "destination",
      group,
      destination(email),
      send ? 3 : 8,
      send ? 15 * minute : 5 * minute,
    );
    if (recipientLimit) return recipientLimit;
    // Bound password hashing even across rotating networks and addresses.
    const busy = await consume("global", group, "", send ? 30 : 120);
    if (busy || !send) return busy;
    return mailBudget(reset, 0);
  }
  return {
    guard,
    reserveDelivery: (type: "email-verification" | "forget-password") =>
      mailBudget(type === "forget-password", 1),
  };
}

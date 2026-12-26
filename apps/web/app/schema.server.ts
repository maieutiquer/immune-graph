import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

// IDs and updatedAt on account/session are assigned by the auth adapter.
const instant = () => timestamp({ withTimezone: true });
const created = () => instant().defaultNow().notNull();

export const user = pgTable(
  "user",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull().unique("user_email_key"),
    emailVerified: boolean().notNull(),
    image: text(),
    createdAt: created(),
    updatedAt: created(),
    savedPlace: text(),
    studyProgress: text(),
    commentary: boolean().default(true).notNull(),
  },
  (t) => [
    check(
      "user_progress_length",
      sql`octet_length(${t.studyProgress}) <= 32768`,
    ),
    check("user_saved_place_length", sql`char_length(${t.savedPlace}) <= 512`),
  ],
);

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: instant().notNull(),
    token: text().notNull().unique("session_token_key"),
    createdAt: created(),
    updatedAt: instant().notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [
    index("session_userId_idx").on(t.userId),
    index("session_expiry_idx").on(t.expiresAt),
  ],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: instant(),
    refreshTokenExpiresAt: instant(),
    scope: text(),
    password: text(),
    createdAt: created(),
    updatedAt: instant().notNull(),
  },
  (t) => [
    index("account_userId_idx").on(t.userId),
    unique("account_provider_identity").on(t.providerId, t.accountId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: instant().notNull(),
    createdAt: created(),
    updatedAt: created(),
  },
  (t) => [
    index("verification_identifier_idx").on(t.identifier),
    // Better Auth periodically deletes all expired challenges.
    index("verification_expiry_idx").on(t.expiresAt),
  ],
);

export const rateLimit = pgTable(
  "rateLimit",
  {
    id: text().primaryKey(),
    key: text().notNull().unique("rateLimit_key_key"),
    count: integer().notNull(),
    lastRequest: bigint({ mode: "number" }).notNull(),
  },
  (t) => [
    index("rate_limit_last_request_idx").on(t.lastRequest),
    check("rate_limit_count_nonnegative", sql`${t.count} >= 0`),
    check("rate_limit_time_nonnegative", sql`${t.lastRequest} >= 0`),
  ],
);

export const passkey = pgTable(
  "passkey",
  {
    id: text().primaryKey(),
    name: text(),
    publicKey: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: text().notNull().unique("passkey_unique_credential"),
    // The WebAuthn signature counter is unsigned, unlike PostgreSQL integer.
    counter: bigint({ mode: "number" }).notNull(),
    deviceType: text().notNull(),
    backedUp: boolean().notNull(),
    transports: text(),
    createdAt: instant(),
    aaguid: text(),
  },
  (t) => [
    index("passkey_userId_idx").on(t.userId),
    check("passkey_counter_range", sql`${t.counter} BETWEEN 0 AND 4294967295`),
  ],
);

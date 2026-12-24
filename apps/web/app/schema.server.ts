import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Preserve the original Better Auth column names, defaults and timestamp types.
// IDs and updatedAt on account/session are assigned by the auth adapter.
const instant = () => timestamp({ withTimezone: true });
const created = () =>
  instant()
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull();

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique("user_email_key"),
  emailVerified: boolean().notNull(),
  image: text(),
  createdAt: created(),
  updatedAt: created(),
  savedPlace: text(),
});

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
    userId: text().notNull(),
  },
  (t) => [
    index("session_userId_idx").on(t.userId),
    foreignKey({
      name: "session_userId_fkey",
      columns: [t.userId],
      foreignColumns: [user.id],
    }).onDelete("cascade"),
  ],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text().notNull(),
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
    foreignKey({
      name: "account_userId_fkey",
      columns: [t.userId],
      foreignColumns: [user.id],
    }).onDelete("cascade"),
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
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const rateLimit = pgTable("rateLimit", {
  id: text().primaryKey(),
  key: text().notNull().unique("rateLimit_key_key"),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

export const passkey = pgTable(
  "passkey",
  {
    id: text().primaryKey(),
    name: text(),
    publicKey: text().notNull(),
    userId: text().notNull(),
    credentialID: text().notNull(),
    counter: integer().notNull(),
    deviceType: text().notNull(),
    backedUp: boolean().notNull(),
    transports: text(),
    createdAt: instant(),
    aaguid: text(),
  },
  (t) => [
    index("passkey_userId_idx").on(t.userId),
    index("passkey_credentialID_idx").on(t.credentialID),
    uniqueIndex("passkey_unique_credential").on(t.credentialID),
    foreignKey({
      name: "passkey_userId_fkey",
      columns: [t.userId],
      foreignColumns: [user.id],
    }).onDelete("cascade"),
  ],
);

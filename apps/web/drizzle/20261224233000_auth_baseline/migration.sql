-- The operator validates legacy tables in a savepoint before opting into
-- adoption. Otherwise create everything and fail on any conflicting object.
DO $baseline$
BEGIN
  IF coalesce(current_setting('atlas.auth_baseline', true), '') NOT IN ('core', 'complete') THEN
    CREATE TABLE "account" (
      "id" text PRIMARY KEY,
      "accountId" text NOT NULL,
      "providerId" text NOT NULL,
      "userId" text NOT NULL,
      "accessToken" text,
      "refreshToken" text,
      "idToken" text,
      "accessTokenExpiresAt" timestamp with time zone,
      "refreshTokenExpiresAt" timestamp with time zone,
      "scope" text,
      "password" text,
      "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updatedAt" timestamp with time zone NOT NULL
    );

    CREATE TABLE "rateLimit" (
      "id" text PRIMARY KEY,
      "key" text NOT NULL CONSTRAINT "rateLimit_key_key" UNIQUE,
      "count" integer NOT NULL,
      "lastRequest" bigint NOT NULL
    );

    CREATE TABLE "session" (
      "id" text PRIMARY KEY,
      "expiresAt" timestamp with time zone NOT NULL,
      "token" text NOT NULL CONSTRAINT "session_token_key" UNIQUE,
      "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updatedAt" timestamp with time zone NOT NULL,
      "ipAddress" text,
      "userAgent" text,
      "userId" text NOT NULL
    );

    CREATE TABLE "user" (
      "id" text PRIMARY KEY,
      "name" text NOT NULL,
      "email" text NOT NULL CONSTRAINT "user_email_key" UNIQUE,
      "emailVerified" boolean NOT NULL,
      "image" text,
      "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "savedPlace" text
    );

    CREATE TABLE "verification" (
      "id" text PRIMARY KEY,
      "identifier" text NOT NULL,
      "value" text NOT NULL,
      "expiresAt" timestamp with time zone NOT NULL,
      "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE INDEX "account_userId_idx" ON "account" ("userId");

    CREATE INDEX "session_userId_idx" ON "session" ("userId");

    CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");

    ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE;

    ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE;
  END IF;
END
$baseline$;
--> statement-breakpoint
DO $baseline$
BEGIN
  IF coalesce(current_setting('atlas.auth_baseline', true), '') IS DISTINCT FROM 'complete' THEN
    CREATE TABLE "passkey" (
      "id" text PRIMARY KEY,
      "name" text,
      "publicKey" text NOT NULL,
      "userId" text NOT NULL,
      "credentialID" text NOT NULL,
      "counter" integer NOT NULL,
      "deviceType" text NOT NULL,
      "backedUp" boolean NOT NULL,
      "transports" text,
      "createdAt" timestamp with time zone,
      "aaguid" text
    );

    CREATE INDEX "passkey_userId_idx" ON "passkey" ("userId");

    CREATE INDEX "passkey_credentialID_idx" ON "passkey" ("credentialID");

    CREATE UNIQUE INDEX "passkey_unique_credential" ON "passkey" ("credentialID");

    ALTER TABLE "passkey" ADD CONSTRAINT "passkey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE;
  END IF;
END
$baseline$;

import { passkey } from "@better-auth/passkey";
import type { BetterAuthOptions } from "better-auth";

// Google is used only for identity. Better Auth merges hook data into each
// write, so omitting a key would leave the original provider token intact.
async function withoutProviderTokens() {
  return {
    data: {
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
    },
  };
}

// Keep these Better Auth fields in sync with schema.server.ts.
export const authFields = {
  databaseHooks: {
    account: {
      create: { before: withoutProviderTokens },
      update: { before: withoutProviderTokens },
    },
  },
  user: {
    additionalFields: {
      savedPlace: { type: "string", required: false, input: false },
      commentary: { type: "boolean", required: false, input: false },
    },
  },
  rateLimit: { enabled: true, storage: "database" },
} satisfies BetterAuthOptions;

// Each environment gets its own relying party and exact origin.
export function passkeyPlugin(baseURL: string) {
  const url = new URL(baseURL);
  return passkey({
    rpName: "Immune Routes",
    rpID: url.hostname,
    origin: url.origin,
    registration: { requireSession: true },
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
  });
}

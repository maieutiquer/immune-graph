import { passkey } from "@better-auth/passkey";
import type { BetterAuthOptions } from "better-auth";

// Keep these Better Auth fields in sync with schema.server.ts.
export const authFields = {
  user: {
    additionalFields: {
      savedPlace: { type: "string", required: false, input: false },
    },
  },
  rateLimit: { enabled: true, storage: "database" },
} satisfies BetterAuthOptions;

// Each environment gets its own relying party and exact origin.
export function passkeyPlugin(baseURL: string) {
  const url = new URL(baseURL);
  return passkey({
    rpName: "Immune Graph",
    rpID: url.hostname,
    origin: url.origin,
    registration: { requireSession: true },
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
  });
}

import { passkey } from "@better-auth/passkey";
import type { BetterAuthOptions } from "better-auth";

// Use the same schema for the runtime and the operator-only migration command.
export const authSchema = {
  user: {
    additionalFields: {
      savedPlace: { type: "string", required: false, input: false },
    },
  },
  rateLimit: { enabled: true, storage: "database" },
} satisfies BetterAuthOptions;

// Each environment gets its own RP and exact origin. The migration only
// inspects the plugin schema and does not need a public hostname.
export function passkeyPlugin(baseURL?: string) {
  const url = baseURL ? new URL(baseURL) : undefined;
  return passkey({
    rpName: "Immune Graph",
    rpID: url?.hostname,
    origin: url?.origin,
    registration: { requireSession: true },
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
  });
}

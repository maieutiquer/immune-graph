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

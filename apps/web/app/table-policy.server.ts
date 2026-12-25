import { getTableName } from "drizzle-orm";

import * as schema from "./schema.server.ts";

type TablePolicy = {
  grants: readonly ("SELECT" | "INSERT" | "UPDATE" | "DELETE")[];
  updateColumns?: readonly string[];
  backup: "durable" | "ephemeral";
};

const crud = ["SELECT", "INSERT", "UPDATE", "DELETE"] as const;

// Durable tables are ordered for restore with foreign keys enabled.
const policies: Record<keyof typeof schema, TablePolicy> = {
  user: { grants: crud, backup: "durable" },
  account: { grants: crud, backup: "durable" },
  passkey: {
    grants: ["SELECT", "INSERT", "DELETE"],
    updateColumns: ["counter"],
    backup: "durable",
  },
  session: { grants: crud, backup: "ephemeral" },
  verification: { grants: crud, backup: "ephemeral" },
  rateLimit: { grants: crud, backup: "ephemeral" },
};

export const tablePolicies = Object.entries(policies).map(
  ([table, policy]) => ({
    table,
    grants: policy.grants,
    updateColumns: policy.updateColumns ?? [],
    backup: policy.backup,
  }),
);

const names = new Set<string>(Object.values(schema).map(getTableName));
for (const { table, updateColumns } of tablePolicies) {
  // Setup scripts interpolate these identifiers in SQL and pg_dump patterns.
  if (
    !names.has(table) ||
    ![table, ...updateColumns].every((id) =>
      /^[A-Za-z_][A-Za-z_0-9]*$/.test(id),
    )
  )
    throw new Error("Check table policy names against the database schema.");
}

export const durableTables = tablePolicies
  .filter(({ backup }) => backup === "durable")
  .map(({ table }) => table);

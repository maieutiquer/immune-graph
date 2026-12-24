import { defineConfig } from "drizzle-kit";

// Keep credentials out of code generation. Only scripts/migrate.ts connects as owner.
export default defineConfig({
  dialect: "postgresql",
  schema: "./app/schema.server.ts",
  out: "./drizzle",
});

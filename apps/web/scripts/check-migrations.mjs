import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

// "check" validates history, while "generate --explain" checks for uncommitted DDL.
for (const name of readdirSync("drizzle")) {
  for (const file of ["migration.sql", "snapshot.json"]) {
    if (!readFileSync(`drizzle/${name}/${file}`, "utf8").trim())
      throw new Error(`Empty ${file} for ${name}`);
  }
}
const plan = execFileSync(
  "drizzle-kit",
  ["generate", "--explain", "--output", "json"],
  {
    encoding: "utf8",
  },
);
if (JSON.parse(plan).status !== "no_changes")
  throw new Error(
    "Run pnpm run db:generate and review the SQL before committing.",
  );

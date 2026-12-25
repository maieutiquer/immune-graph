import assert from "node:assert/strict";
import test from "node:test";

import { Client } from "pg";

import { grantBackupAccess } from "../scripts/backup-grants.ts";

await test("backup grants reject other roles before issuing SQL", async (t) => {
  const client = new Client();
  const sql = t.mock.method(client, "query", () => {
    throw new Error("Unexpected SQL");
  });
  for (const role of [
    "immune_routes_app",
    "public",
    "immune_routes_backup_staging, public",
  ])
    await assert.rejects(
      grantBackupAccess(client, role),
      /Unexpected backup role/,
    );
  assert.equal(sql.mock.callCount(), 0);
});

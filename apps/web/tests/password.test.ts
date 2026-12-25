import assert from "node:assert/strict";
import test from "node:test";

import { commonPassword, passwordRequest } from "../app/password.server.ts";

await test("new password screening uses whole choices and account context", () => {
  const email = "samuel.example@example.org";
  for (const password of [
    email,
    "samuel.example123!",
    "Ｉｍｍｕｎｅ Routes12345",
    "000000000000000",
    "PasswordPassword",
    "correct horse battery staple",
  ])
    assert.equal(commonPassword(password, email), true);
  assert.equal(
    commonPassword("I like immune routes but prefer cats", email),
    false,
  );
  assert.equal(commonPassword("samuel.example goes sailing", email), false);
});

await test("concurrent password handlers shed excess work and release slots on failure", async () => {
  const occupied = Array.from({ length: 3 }, () =>
    passwordRequest(async () => {
      throw new Error("synthetic");
    }),
  );
  const limited = await passwordRequest(() => assert.fail("busy handler ran"));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "2");
  await Promise.all(occupied.map((job) => assert.rejects(job, /synthetic/)));
  const ok = await passwordRequest(async () => new Response());
  assert.equal(ok.status, 200);
});

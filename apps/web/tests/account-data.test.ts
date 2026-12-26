import assert from "node:assert/strict";
import test from "node:test";

import { isAccount, isPasskeyList } from "../app/account-data.ts";

await test("reject malformed account data and missing tab identity", () => {
  const guest = {
    google: false,
    passwordLogin: true,
    emailService: false,
    place: null,
    user: null,
  };
  const user = { name: "Test", email: "test@example.org", commentary: false };
  assert.ok(isAccount(guest));
  assert.ok(isAccount({ ...guest, user, sessionTag: "tag" }));
  for (const bad of [
    null,
    [],
    { ...guest, user },
    { ...guest, user, sessionTag: "" },
    { ...guest, user: { ...user, commentary: "false" }, sessionTag: "tag" },
    { ...guest, sessionTag: "tag" },
    { ...guest, place: "private" },
    { ...guest, passkeys: "false" },
  ])
    assert.equal(isAccount(bad), false);
  const key = { id: "id", createdAt: "date", label: "Passkey" };
  assert.ok(isPasskeyList([key]));
  assert.equal(isPasskeyList(key), false);
  assert.equal(isPasskeyList([key, { ...key, id: 1 }]), false);
});

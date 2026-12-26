import assert from "node:assert/strict";
import test from "node:test";

import { consentKey, createVisit } from "../app/analytics.ts";

await test("each dispatch rechecks consent, browser privacy signals and storage access", (t) => {
  const prefs = { doNotTrack: "0", globalPrivacyControl: false };
  let saved: string | null = null;
  let blocked = false;
  const store = {
    removeItem: (key: string) => {
      assert.equal(key, consentKey);
      saved = null;
    },
    getItem: () => {
      if (blocked) throw new Error("blocked");
      return saved;
    },
  };
  for (const [name, value] of Object.entries({
    navigator: prefs,
    localStorage: store,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const send = t.mock.method(globalThis, "fetch", () => {
    throw new Error("blocked");
  });
  const capture = createVisit({
    token: "phc_" + "b".repeat(40),
    environment: "staging",
  });
  capture("atlas_opened");
  saved = "true";
  prefs.doNotTrack = "1";
  capture("atlas_opened");
  assert.equal(saved, null);
  prefs.doNotTrack = "0";
  capture("atlas_opened");
  saved = "true";
  prefs.globalPrivacyControl = true;
  capture("atlas_opened");
  assert.equal(saved, null);
  prefs.globalPrivacyControl = false;
  saved = "true";
  blocked = true;
  capture("atlas_opened");
  assert.equal(send.mock.callCount(), 0);
  blocked = false;
  capture("atlas_opened");
  capture("atlas_opened");
  saved = null;
  capture("evidence_opened");
  assert.equal(send.mock.callCount(), 1);
  const init = send.mock.calls[0]?.arguments[1];
  assert.equal(init?.credentials, "omit");
  assert.equal(init?.referrerPolicy, "no-referrer");
  assert.equal(init?.redirect, "error");
});

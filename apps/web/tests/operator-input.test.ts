import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { text } from "node:stream/consumers";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

for (const [script, ...args] of [
  ["migrate", "migrate", "staging"],
  ["backup-role", "staging", "age1test", "create"],
] as const) {
  await test(`${script} waits for piped input and rejects a non-Neon URL privately`, async () => {
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL(`../scripts/${script}.ts`, import.meta.url)),
        ...args,
      ],
      { timeout: 10000 },
    );
    const result = once(child, "close");
    const stdout = text(child.stdout);
    const stderr = text(child.stderr);
    // The operator's credential helper can take longer to start than Node.
    await delay(1000);
    assert.equal(child.exitCode, null, "must wait for the credential producer");
    child.stdin.end("postgresql://test:synthetic@example.invalid/neondb\n");
    const [exit, signal] = await result;
    assert.equal(signal, null);
    assert.equal(exit, 1);
    assert.equal(await stdout, "");
    const error = await stderr;
    assert.match(error, /^(Database setup|Backup role provisioning) failed\./);
    assert.doesNotMatch(error, /synthetic|example\.invalid|postgresql:/);
  });
}

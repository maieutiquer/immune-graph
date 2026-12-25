import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

for (const [script, ...args] of [
  ["migrate", "migrate", "staging"],
  ["backup-role", "staging", "age1test", "create"],
] as const) {
  await test(`${script} waits for piped input and rejects a non-Neon URL privately`, () => {
    // The operator's credential helper can take longer to start than Node.
    // A premature exit breaks the producer's pipe before it can provide a URL.
    const result = spawnSync(
      "bash",
      [
        "-c",
        `(sleep 1; printf '%s\\n' 'postgresql://test:synthetic@example.invalid/neondb') | "$@"
         results=("\${PIPESTATUS[@]}")
         [[ "\${results[0]}" == 0 && "\${results[1]}" == 1 ]]`,
        "operator-input",
        process.execPath,
        fileURLToPath(new URL(`../scripts/${script}.ts`, import.meta.url)),
        ...args,
      ],
      { encoding: "utf8", timeout: 10000 },
    );
    assert.equal(
      result.status,
      0,
      "producer should finish before validation fails",
    );
    assert.equal(result.stdout, "");
    assert.match(
      result.stderr,
      /^(Database setup|Backup role provisioning) failed\./,
    );
    assert.doesNotMatch(
      result.stderr,
      /synthetic|example\.invalid|postgresql:/,
    );
  });
}

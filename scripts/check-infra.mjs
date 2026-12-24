import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Isolate provider and backend metadata from any initialized live working copy.
const root = "infrastructure/terraform";
const data = mkdtempSync(join(tmpdir(), "immune-graph-tf-"));
try {
  let workspace = "default";
  function terraform(dir, ...args) {
    execFileSync("terraform", ["-chdir=" + join(root, dir), ...args], {
      stdio: "inherit",
      env: {
        ...process.env,
        TF_IN_AUTOMATION: "1",
        TF_WORKSPACE: workspace,
        NEON_API_KEY: "",
        TF_DATA_DIR: join(data, dir),
      },
    });
  }
  terraform(".", "fmt", "-check", "-recursive", "-diff");
  for (const dir of ["bootstrap", "service", "neon"]) {
    terraform(
      dir,
      "init",
      "-backend=false",
      "-input=false",
      "-lockfile=readonly",
    );
    terraform(dir, "validate");
    for (workspace of dir === "neon" ? ["staging", "production"] : ["default"])
      terraform(dir, "test");
  }
} finally {
  rmSync(data, { recursive: true, force: true });
}

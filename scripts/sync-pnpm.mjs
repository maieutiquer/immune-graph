import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { pnpmVersion } from "./dependabot-policy.mjs";

/** @param {string} lock */
function applicationLock(lock) {
  const split = lock.indexOf("\n---\n");
  if (
    split < 0 ||
    !lock.slice(0, split).includes("packageManagerDependencies:")
  )
    throw new Error("Unrecognized pnpm lockfile layout");
  return lock.slice(split + 1);
}

/**
 * @param {string} root
 * @param {(args: string[]) => void} install
 */
export function syncPnpm(root, install) {
  const version = pnpmVersion(readFileSync(join(root, "Dockerfile"), "utf8"));
  if (!version) throw new Error("Expected an exact pnpm image tag and digest");
  const manifest = join(root, "package.json");
  const lockfile = join(root, "pnpm-lock.yaml");
  const original = readFileSync(manifest, "utf8");
  const lock = readFileSync(lockfile, "utf8");
  const app = applicationLock(lock);
  const pkg = JSON.parse(original);
  if (!/^pnpm@\d+\.\d+\.\d+$/.test(pkg.packageManager))
    throw new Error("Expected an exact pnpm packageManager version");
  pkg.packageManager = "pnpm@" + version;
  try {
    writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
    install([
      "install",
      "--lockfile-only",
      "--no-frozen-lockfile",
      "--ignore-scripts",
    ]);
    const updated = readFileSync(lockfile, "utf8");
    if (applicationLock(updated) !== app)
      throw new Error("Refusing unrelated application lockfile changes");
    const pin = `packageManagerDependencies:\n      pnpm:\n        specifier: ${version}\n        version: ${version}\n`;
    if (!updated.slice(0, -app.length).includes(pin))
      throw new Error("pnpm lockfile pin did not update");
    install(["install", "--frozen-lockfile"]);
  } catch (error) {
    writeFileSync(manifest, original);
    writeFileSync(lockfile, lock);
    throw error;
  }
}

if (import.meta.main)
  syncPnpm(process.cwd(), (args) => {
    execFileSync("pnpm", args, { stdio: "inherit" });
  });

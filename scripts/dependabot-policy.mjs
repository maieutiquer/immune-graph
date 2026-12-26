import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { object, text } from "./json.mjs";

export const repo = "maieutiquer/immune-routes";
const bot = 49699333;

/** @param {unknown} value */
export function sha(value) {
  const id = text(value);
  if (!/^[a-f0-9]{40}$/.test(id)) throw new Error("Invalid commit ID");
  return id;
}

/** @param {Record<string,unknown>} pr @param {string} [recordedSync] */
export function candidate(pr, recordedSync) {
  const head = object(pr.head);
  const base = object(pr.base);
  return (
    pr.state === "open" &&
    pr.draft === false &&
    (recordedSync === undefined
      ? pr.commits === 1
      : pr.commits === 2 && head.sha === sha(recordedSync)) &&
    object(pr.user).id === bot &&
    object(head.repo).full_name === repo &&
    object(base.repo).full_name === repo &&
    base.ref === "main" &&
    text(head.ref).startsWith("dependabot/")
  );
}

/** @param {Record<string,unknown>} commit */
export function signed(commit) {
  return (
    object(commit.author).id === bot &&
    object(commit.committer).login === "web-flow" &&
    object(object(commit.commit).verification).verified === true
  );
}

const jobs = ["Application", "Terraform", "Image and desktop Chrome"];
/** @param {Record<string,unknown>[]} checks @param {boolean} main */
export function green(checks, main) {
  const expected = jobs.map((name) => (main ? "checks / " + name : name));
  if (main)
    expected.push("Analyze (actions)", "Analyze (javascript-typescript)");
  return (
    expected.every((name) =>
      checks.some(
        (c) =>
          c.name === name &&
          object(c.app).id === 15368 &&
          c.conclusion === "success",
      ),
    ) &&
    (main ||
      checks.some(
        (c) =>
          c.name === "CodeQL" &&
          object(c.app).id === 57789 &&
          c.conclusion === "success",
      )) &&
    checks.every(
      (c) =>
        c.conclusion === "success" ||
        (main &&
          (c.conclusion === "skipped" ||
            (text(c.name).startsWith("production / ") &&
              c.conclusion === null))),
    )
  );
}

/** @param {string[]} files */
export function dependencyFiles(files) {
  const paths = [
    /^(?:(?:apps|packages)\/[\w-]+\/)?package\.json$/,
    /^(?:pnpm-lock\.yaml|Dockerfile|(?:\.github\/)?compose\.yaml)$/,
    /^\.github\/workflows\/(?:[\w-]+\.ya?ml|actions\.lock)$/,
    /^infrastructure\/terraform\/[\w-]+\/(?:[\w-]+\.tf|\.terraform\.lock\.hcl)$/,
  ];
  return (
    files.length > 0 &&
    files.every((file) => paths.some((pattern) => pattern.test(file)))
  );
}

/** @param {string} dockerfile */
export function pnpmVersion(dockerfile) {
  return /^FROM ghcr\.io\/pnpm\/pnpm:(\d+\.\d+\.\d+)@sha256:[a-f0-9]{64} AS pnpm$/m.exec(
    dockerfile,
  )?.[1];
}

/** @param {string} dockerfile @param {unknown} manifest */
export function aligned(dockerfile, manifest) {
  const version = pnpmVersion(dockerfile);
  return !!version && object(manifest).packageManager === "pnpm@" + version;
}

/** @param {Record<string,unknown>} pr @param {string} head @param {string} main @param {string} current @param {string} [recordedSync] */
export function ready(pr, head, main, current, recordedSync) {
  return (
    candidate(pr, recordedSync) &&
    pr.mergeable_state === "clean" &&
    object(pr.head).sha === head &&
    current === main
  );
}

const cooldownMs = 72 * 60 * 60 * 1000;

/** Only trust a local observation of an immutable image, never PR or tag dates.
 * @param {string} state @param {string} diff @param {number} now */
export function ghcrCooldown(state, diff, now) {
  const digests = new Set();
  for (const line of diff.split("\n")) {
    if (!line.startsWith("+")) continue;
    for (const match of line.matchAll(/\bghcr\.io\/[^\s"']*/gi)) {
      const pin =
        /^ghcr\.io\/[\w./-]+(?::[\w.-]+)?@sha256:([a-f0-9]{64})$/i.exec(
          match[0],
        );
      if (!pin) throw new Error("Unpinned or invalid GHCR image");
      digests.add(pin[1].toLowerCase());
    }
  }
  let until = 0;
  for (const digest of digests) {
    const file = join(state, "ghcr-" + digest + ".seen");
    if (!existsSync(file)) writeFileSync(file, String(now), { flag: "wx" });
    const seen = Number(readFileSync(file, "utf8"));
    if (!Number.isSafeInteger(seen) || seen <= 0 || seen > now)
      throw new Error("Invalid GHCR first-seen time");
    until = Math.max(until, seen + cooldownMs);
  }
  return { digests: [...digests], until };
}

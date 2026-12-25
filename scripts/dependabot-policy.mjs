import { object, text } from "./json.mjs";

export const repo = "maieutiquer/immune-routes";
const bot = 49699333;

/** @param {unknown} value */
export function sha(value) {
  const id = text(value);
  if (!/^[a-f0-9]{40}$/.test(id)) throw new Error("Invalid commit ID");
  return id;
}

/** @param {Record<string,unknown>} pr */
export function candidate(pr) {
  const head = object(pr.head);
  const base = object(pr.base);
  return (
    pr.state === "open" &&
    pr.draft === false &&
    pr.commits === 1 &&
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

/** @param {string} dockerfile @param {unknown} manifest */
export function aligned(dockerfile, manifest) {
  const pin =
    /^FROM ghcr\.io\/pnpm\/pnpm:([\d.]+)@sha256:[a-f0-9]{64} AS pnpm$/m.exec(
      dockerfile,
    );
  return !!pin && object(manifest).packageManager === "pnpm@" + pin[1];
}

/** @param {Record<string,unknown>} pr @param {string} head @param {string} main @param {string} current */
export function ready(pr, head, main, current) {
  return (
    candidate(pr) &&
    pr.mergeable_state === "clean" &&
    object(pr.head).sha === head &&
    current === main
  );
}

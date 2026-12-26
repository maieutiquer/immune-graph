import { pnpmVersion, repo, sha } from "./dependabot-policy.mjs";
import { object, text } from "./json.mjs";

/** Only accept a one-line, same-major upgrade of the existing pinned image.
 * @param {string} before @param {string} after @param {unknown} branch */
export function upgrade(before, after, branch) {
  const from = pnpmVersion(before);
  const to = pnpmVersion(after);
  if (!from || !to || branch !== "dependabot/docker/pnpm/pnpm-" + to) return;
  const [major, minor, patch] = from.split(".").map(Number);
  const [next, m, p] = to.split(".").map(Number);
  if (major !== next || m < minor || (m === minor && p <= patch)) return;
  const line =
    /^FROM ghcr\.io\/pnpm\/pnpm:\d+\.\d+\.\d+@sha256:[a-f0-9]{64} AS pnpm\n/;
  if (
    !line.test(before) ||
    !line.test(after) ||
    before.replace(line, "") !== after.replace(line, "")
  )
    return;
  return { from, to };
}

/** Treat registry data as values only. Preserve the trusted lock layout and
 * package set. CI independently regenerates the files with pnpm.
 * @param {{from:string,to:string}} versions
 * @param {string} manifest @param {string} lock
 * @param {(name:string)=>unknown} registry @param {number} now */
export function pins({ from, to }, manifest, lock, registry, now) {
  const pkg = JSON.parse(manifest);
  const split = lock.indexOf("\n---\n");
  if (
    pkg.packageManager !== "pnpm@" + from ||
    split < 0 ||
    !lock
      .slice(0, split)
      .includes(
        `packageManagerDependencies:\n      pnpm:\n        specifier: ${from}\n        version: ${from}\n`,
      )
  )
    throw new Error("Unrecognized pnpm pins");
  const names = new Set();
  let platforms = {};
  const section = lock
    .slice(0, split)
    .replace(
      /^( {2}'?(pnpm|@pnpm\/exe\.[a-z0-9-]+)@([\d.]+)'?:\n {4}resolution: \{integrity: )sha512-[A-Za-z0-9+/]{86}==\}$/gm,
      (_, prefix, name, version) => {
        if (version !== from || names.has(name))
          throw new Error("Unexpected pnpm lock entry");
        names.add(name);
        const data = object(registry(name));
        const release = object(object(data.versions)[to]);
        const age = now - Date.parse(text(object(data.time)[to]));
        const hash = text(object(release.dist).integrity);
        if (
          release.name !== name ||
          release.version !== to ||
          !(age >= 72 * 60 * 60 * 1000) ||
          !/^sha512-[A-Za-z0-9+/]{86}==$/.test(hash)
        )
          throw new Error("Missing, immature or invalid pnpm release: " + name);
        if (name === "pnpm") platforms = object(release.optionalDependencies);
        return prefix + hash + "}";
      },
    );
  if (
    !names.delete("pnpm") ||
    !names.size ||
    names.size !== Object.keys(platforms).length ||
    !Object.entries(platforms).every(([name, v]) => names.has(name) && v === to)
  )
    throw new Error("pnpm platform set changed");
  return {
    "package.json": manifest.replace(
      `"packageManager": "pnpm@${from}"`,
      `"packageManager": "pnpm@${to}"`,
    ),
    "pnpm-lock.yaml": section.replaceAll(from, to) + lock.slice(split),
  };
}

/** @param {string} branch @param {string} head @param {string} version
 * @param {ReturnType<typeof pins>} files */
export function mutation(branch, head, version, files) {
  return {
    query:
      "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
    variables: {
      input: {
        branch: { repositoryNameWithOwner: repo, branchName: branch },
        expectedHeadOid: sha(head),
        message: {
          headline: "build(deps): sync pnpm pins to " + version,
          body:
            "updated-dependencies:\n- dependency-name: pnpm\n  dependency-version: " +
            version,
        },
        fileChanges: {
          additions: Object.entries(files).map(([path, content]) => ({
            path,
            contents: Buffer.from(content).toString("base64"),
          })),
        },
      },
    },
  };
}

/** Require the actual regeneration step, even if the workflow gate is skipped.
 * @param {unknown} job @param {string} head */
export function reproduced(job, head) {
  const { name, head_sha, conclusion, steps } = object(job);
  return (
    name === "Application" &&
    head_sha === head &&
    conclusion === "success" &&
    Array.isArray(steps) &&
    steps.some(
      (step) =>
        object(step).name === "Reproduce pnpm pins from the base revision" &&
        object(step).conclusion === "success",
    )
  );
}

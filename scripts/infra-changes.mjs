import { execFileSync } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import { resolve } from "node:path";

/** @type {Record<string, string[]>} */
const targets = {
  bootstrap: ["bootstrap/staging", "bootstrap/production"],
  service: [],
  neon: ["neon/staging", "neon/production"],
  github: ["github"],
  porkbun: ["porkbun"],
};

export const roots = Object.keys(targets);

/** @param {...string} args */
export function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trimEnd();
}

/** @param {string} base */
export function changedRoots(base) {
  if (!/^[a-f0-9]{40}$/.test(base))
    throw new Error("Provide a full base commit SHA.");
  git("merge-base", "--is-ancestor", base, "HEAD");
  const files = git(
    "diff",
    "--name-only",
    "--no-renames",
    "-z",
    base,
    "HEAD",
    "--",
    "infrastructure/terraform",
  ).split("\0");
  /** @type {Set<string>} */
  const changed = new Set();
  for (const file of files) {
    if (!file || !/(?:\.tf(?:\.json)?|\/\.terraform\.lock\.hcl)$/.test(file))
      continue;
    const root = file.split("/")[2];
    if (!roots.includes(root))
      throw new Error(
        "Unrecognized Terraform root. Update the review workflow.",
      );
    changed.add(root);
  }
  return roots.filter((root) => changed.has(root));
}

/** @param {string[]} changed */
export function reviewTargets(changed) {
  return changed.flatMap((root) => targets[root]);
}

/**
 * @param {string} base
 * @param {string[]} changed
 */
export function summary(base, changed) {
  const lines = [
    "## Infrastructure review",
    "",
    `Compared \`${base}\` with \`${git("rev-parse", "HEAD")}\`.`,
  ];
  if (!changed.length)
    lines.push("No Terraform configuration or provider lock changes.");
  else
    lines.push(
      `Mock plans passed for ${changed.join(", ")}. No live state was accessed.`,
    );
  if (changed.includes("service"))
    lines.push("Deploy handles Cloud Run separately.");
  const commands = reviewTargets(changed);
  if (commands.length) {
    lines.push(
      "",
      "Review each live plan separately on the operator Mac from current main. DNS is read-only.",
      "",
    );
    for (const target of commands)
      lines.push(`- \`pnpm infra:review ${base} ${target}\``);
  }
  return lines.join("\n") + "\n";
}

// Both validation and the isolated scanner must see the same deployable
// configuration. Fail on variants that neither workflow supports.
export function terraformSources() {
  const sources = git("ls-files", "-z", "--", "infrastructure/terraform")
    .split("\0")
    .filter((file) =>
      /(?:\.tf(?:\.json)?|\.tftest\.(?:hcl|json)|\.terraform\.lock\.hcl|\.tfvars(?:\.json)?)$/.test(
        file,
      ),
    );
  for (const file of sources) {
    const [, , root, ...parts] = file.split("/");
    const path = parts.join("/");
    if (
      !roots.includes(root) ||
      !/^(?:[a-zA-Z0-9_-]+\.tf|\.terraform\.lock\.hcl|tests\/[a-zA-Z0-9_-]+\.tftest\.hcl)$/.test(
        path,
      ) ||
      /(?:^|_)override\.tf$/.test(path) ||
      !lstatSync(file).isFile() ||
      realpathSync(file) !== resolve(file)
    )
      throw new Error(
        "Unsupported Terraform source. Use a known root, regular HCL files and no overrides: " +
          file,
      );
  }
  return sources;
}

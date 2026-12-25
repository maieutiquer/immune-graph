import { execFileSync, spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

import {
  aligned,
  candidate,
  dependencyFiles,
  ghcrCooldown,
  green,
  ready,
  repo,
  sha,
  signed,
} from "./dependabot-policy.mjs";
import { npmReleases, review, verdict } from "./dependabot-review.mjs";
import { mainRulesMatch } from "./github-policy.mjs";
import { object, objects } from "./json.mjs";

const state = join(
  homedir(),
  "Library/Application Support/Immune Routes/Dependabot",
);
const url = "https://github.com/" + repo + ".git";
const merge = process.argv[2] === "--merge";
if (
  process.platform !== "darwin" ||
  process.argv.length !== 3 ||
  (!merge && process.argv[2] !== "--review")
)
  throw new Error("Use --review or --merge on the operator Mac");
process.umask(0o077);
mkdirSync(state, { recursive: true });

/** @param {string} command @param {string[]} args @param {string} [cwd] */
function run(command, args, cwd = state) {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout: 90_000,
    maxBuffer: 8_000_000,
    stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}
/** @param {string[]} args @returns {unknown} */
function github(...args) {
  return JSON.parse(run("gh", args));
}
/** @param {string} path */
function api(path) {
  return github("api", "repos/" + repo + "/" + path);
}
/** @param {string} ref */
function checks(ref) {
  const response = object(api("commits/" + ref + "/check-runs?per_page=100"));
  const rows = objects(response.check_runs);
  if (response.total_count !== rows.length)
    throw new Error("Incomplete checks");
  return rows;
}
/** @param {string} cwd @param {string[]} args */
function git(cwd, ...args) {
  return run("git", args, cwd);
}

/** A GitHub rebase drops the bot signature. Only accept an exact replay of the signed tree.
 * @param {number} number @param {string} cwd @param {string} head @param {string} parent */
function authentic(number, cwd, head, parent) {
  const commit = object(api("commits/" + head));
  if (signed(commit)) return true;
  if (object(commit.committer).login !== "maieutiquer") return false;
  const query = `query { repository(owner:"maieutiquer",name:"immune-routes"){
    pullRequest(number:${number}) { timelineItems(last:1,itemTypes:[HEAD_REF_FORCE_PUSHED_EVENT]){
      nodes { ... on HeadRefForcePushedEvent {actor{login} beforeCommit{oid} afterCommit{oid}} }
    } } } }`;
  const data = object(
    object(github("api", "graphql", "-f", "query=" + query)).data,
  );
  const pr = object(object(data.repository).pullRequest);
  const [event] = objects(object(pr.timelineItems).nodes);
  if (
    !event ||
    object(event.actor).login !== "maieutiquer" ||
    object(event.afterCommit).oid !== head
  )
    return false;
  const original = sha(object(event.beforeCommit).oid);
  if (!signed(object(api("commits/" + original)))) return false;
  git(cwd, "fetch", "-q", url, original);
  return (
    git(cwd, "merge-tree", "--write-tree", parent, original) ===
    git(cwd, "rev-parse", head + "^{tree}")
  );
}

/** @param {string} cwd @param {string} main @param {string} head @param {string[]} files */
function context(cwd, main, head, files) {
  const message = git(cwd, "log", "-1", "--format=%B", head);
  const names = Array.from(
    message.matchAll(/^- dependency-name: (.+)$/gm),
    (m) => m[1],
  );
  if (!names.length) throw new Error("Missing Dependabot metadata");
  const config = [
    "AGENTS.md",
    "README.md",
    "Dockerfile",
    "package.json",
    "pnpm-workspace.yaml",
    ".node-version",
    ".terraform-version",
    ".github/compose.yaml",
    ".github/workflows/actions.lock",
    ".github/workflows/ci.yml",
    "scripts/ci-terraform.sh",
  ];
  const terms = names.flatMap((name) => [
    "-e",
    name,
    "-e",
    name.split("/").pop()?.split("-")[0] || name,
  ]);
  const usage = git(
    cwd,
    "grep",
    "--no-color",
    "-n",
    "-F",
    "-C",
    "12",
    ...terms,
    "-e",
    "packageManager",
    main,
    "--",
    "*.ts",
    "*.tsx",
    "*.mjs",
    "*.css",
    "*.json",
    "*.tf",
    "*.yml",
    "Dockerfile",
    "*.yaml",
    ":!pnpm-lock.yaml",
  );
  return {
    message,
    registry: (files.includes("pnpm-lock.yaml")
      ? npmReleases(message)
      : []
    ).map(({ name, version }) => {
      const source =
        "https://registry.npmjs.org/" +
        encodeURIComponent(name) +
        "/" +
        version;
      const metadata = object(
        JSON.parse(
          run("/usr/bin/curl", ["-qfsS", "--max-time", "20", source], cwd),
        ),
      );
      const dist = object(metadata.dist);
      if (metadata.name !== name || metadata.version !== version)
        throw new Error("Unexpected registry response");
      return {
        source,
        name,
        version,
        license: metadata.license,
        scripts: metadata.scripts,
        engines: metadata.engines,
        peers: metadata.peerDependencies,
        integrity: dist.integrity,
        attestations: dist.attestations,
        signatures: dist.signatures,
      };
    }),
    config: config.map(
      (file) => file + "\n" + git(cwd, "show", main + ":" + file),
    ),
    usage: usage.slice(0, 100000),
    truncated: usage.length > 100000,
  };
}

/** @param {number} number @param {string} cwd */
function processPull(number, cwd) {
  const path = "pulls/" + number;
  const pr = object(api(path));
  if (!candidate(pr)) return "not a single Dependabot update";
  const head = sha(object(pr.head).sha);
  const file = join(state, number + "-" + head + ".json");
  const attempt = file + ".pending";
  if (existsSync(attempt)) return "interrupted review needs inspection";
  const saved = existsSync(file)
    ? object(JSON.parse(readFileSync(file, "utf8")))
    : undefined;
  if (saved && verdict(saved.review, head).decision === "hold")
    return "held (cached)";
  // This hint can only delay work. Recompute from the authenticated diff before review.
  const wake = file + ".wait";
  if (existsSync(wake) && Date.now() < Number(readFileSync(wake, "utf8")))
    return "cooling (cached)";
  const main = sha(object(object(api("git/ref/heads/main")).object).sha);
  if (saved && saved.main !== main) return "main changed after review";

  git(cwd, "init", "-q", "--bare", "--template=");
  git(cwd, "fetch", "-q", url, main, head);
  const parent = sha(git(cwd, "log", "-1", "--format=%P", head));
  git(cwd, "merge-base", "--is-ancestor", parent, main);
  if (!authentic(number, cwd, head, parent)) return "unverified commit";
  const files = git(cwd, "diff", "--name-only", parent, head).split("\n");
  if (!dependencyFiles(files) || files.length !== pr.changed_files)
    return "unexpected paths";
  const diff = git(
    cwd,
    "diff",
    "--no-color",
    "--no-renames",
    "--no-ext-diff",
    "--no-textconv",
    parent,
    head,
  );
  if (
    diff.length > 200000 ||
    /^(?:Binary files|new mode|old mode|rename |deleted file|new file)/m.test(
      diff,
    )
  )
    return "unexpected or oversized diff";
  const now = Date.now();
  const cooldown = ghcrCooldown(state, diff, now);
  if (cooldown.until > now) {
    writeFileSync(wake, String(cooldown.until));
    return "GHCR cooldown until " + new Date(cooldown.until).toISOString();
  }
  rmSync(wake, { force: true });
  const ci = checks(head);
  if (!ci.length || ci.some((c) => c.status !== "completed"))
    return "waiting for CI";
  const result = saved
    ? verdict(saved.review, head)
    : review(
        cwd,
        head,
        attempt,
        JSON.stringify({
          main,
          parent,
          diff,
          ghcrCooldownPassedFor: cooldown.digests,
          notes: pr.body,
          checks: ci.map((c) => [c.name, c.conclusion]),
          ...context(cwd, main, head, files),
        }),
      );
  if (!saved) {
    writeFileSync(
      file,
      JSON.stringify(
        {
          number,
          main,
          reviewedAt: new Date(),
          model: "gpt-6.3-astra",
          effort: "medium",
          review: result,
        },
        null,
        2,
      ),
      { flag: "wx" },
    );
    rmSync(attempt);
  }
  if (result.decision !== "merge") return "held";
  if (
    !aligned(
      git(cwd, "show", head + ":Dockerfile"),
      JSON.parse(git(cwd, "show", head + ":package.json")),
    )
  )
    return "inconsistent pnpm versions";
  if (!merge) return "recommended merge (review only)";
  if (git(cwd, "diff", "--name-only", parent, main, "--", ...files))
    return "rebase overlapping work";
  if (
    !mainRulesMatch(objects(api("rules/branches/main"))) ||
    !green(checks(main), true)
  )
    return "main policy or CI";
  if (!green(checks(head), false)) return "PR checks incomplete";
  const latest = object(api(path));
  if (
    !ready(
      latest,
      head,
      main,
      sha(object(object(api("git/ref/heads/main")).object).sha),
    )
  )
    return "PR or main changed";
  run("gh", [
    "pr",
    "merge",
    String(number),
    "--repo",
    repo,
    "--rebase",
    "--match-head-commit",
    head,
  ]);
  return "merged " + head;
}

// BSD lockf on inherited fd 3 keeps the lock until this process closes the file,
// including when launchd terminates the job during logout.
const lock = openSync(join(state, "watch.lock"), "a");
execFileSync("/usr/bin/lockf", ["-t", "0", "3"], {
  stdio: ["ignore", "ignore", "inherit", lock],
});
try {
  const pulls = objects(
    github(
      "pr",
      "list",
      "--repo",
      repo,
      "--state",
      "open",
      "--base",
      "main",
      "--app",
      "dependabot",
      "--limit",
      "100",
      "--json",
      "number",
    ),
  );
  for (const { number } of pulls) {
    if (typeof number !== "number" || !Number.isSafeInteger(number))
      throw new Error("Invalid PR");
    const cwd = mkdtempSync(join(tmpdir(), "dependency-review-"));
    try {
      const outcome = processPull(number, cwd);
      if (outcome === "held (cached)" || outcome === "cooling (cached)")
        continue;
      console.log(new Date().toISOString(), number, outcome);
      if (merge && outcome === "held")
        spawnSync("/usr/bin/osascript", [
          "-e",
          `display notification "Review needed for Dependabot #${number}" with title "Immune Routes"`,
        ]);
      if (outcome.startsWith("merged")) break;
    } catch (error) {
      console.error(
        new Date().toISOString(),
        number,
        error instanceof Error ? error.message : "failed",
      );
      process.exitCode = 1;
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }
} finally {
  closeSync(lock);
}

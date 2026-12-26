import { execFileSync } from "node:child_process";

const categories = [
  "breaking",
  "added",
  "changed",
  "deprecated",
  "removed",
  "fixed",
  "security",
];

/** @param {...string} args */
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" });
}

/** @param {string} ref */
function commit(ref) {
  return git(
    "rev-parse",
    "--verify",
    "--end-of-options",
    ref + "^{commit}",
  ).trim();
}

/** Read committed entries only, even when previewing an older release.
 * @param {string} base @param {string} head */
function changes(base, head) {
  const groups = new Map(
    categories.map((name) => [name, /** @type {string[]} */ ([])]),
  );
  const paths = git(
    "diff",
    "--no-renames",
    "--name-only",
    "--diff-filter=AMT",
    "-z",
    base,
    head,
    "--",
    "changes",
  );
  for (const path of paths.split("\0").filter(Boolean).sort()) {
    const match = /^changes\/[a-z0-9]+(?:-[a-z0-9]+)*\.([a-z]+)\.md$/.exec(
      path,
    );
    const group = match && groups.get(match[1]);
    if (
      !group ||
      !git("ls-tree", head, "--", path).startsWith("100644 blob ")
    ) {
      throw new Error(
        "Expected changes/<slug>.<category>.md (regular file). See docs/release.md",
      );
    }
    const note = git("cat-file", "blob", head + ":" + path).trim();
    if (
      !note ||
      note.length > 300 ||
      /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(note)
    ) {
      throw new Error(
        path + " needs one line of plain text (1–300 characters).",
      );
    }
    // Render reviewed prose literally in Markdown, including in Actions summaries.
    group.push(
      note
        .replace(/[\\`*_{}[\]()<>#|~!&]/g, "\\$&")
        .replace(/^([-+])/, "\\$1")
        .replace(/^(\d+)\./, "$1\\."),
    );
  }
  return groups;
}

/** @param {string} base @param {string} head */
function checkCommits(base, head) {
  const groups = changes(base, head);
  const hasNotes = [...groups.values()].some((entries) => entries.length);
  const ids = git("rev-list", "--no-merges", base + ".." + head)
    .split("\n")
    .filter(Boolean);
  for (const id of ids) {
    const message = git("show", "-s", "--format=%B", id);
    const header =
      /^(feat|fix|perf|revert|refactor|docs|style|test|build|ci|chore)(?:\([a-z0-9][a-z0-9./_-]*\))?(!)?: \S/.exec(
        message,
      );
    const prefix = id.slice(0, 10) + " ";
    if (!header) {
      throw new Error(
        prefix +
          "needs a Conventional Commit header, e.g. fix(atlas): preserve zoom",
      );
    }
    if (header[2] || /^BREAKING[ -]CHANGE: /m.test(message)) {
      if (!groups.get("breaking")?.length)
        throw new Error(prefix + "needs a changes/<slug>.breaking.md entry.");
    } else if (
      ["feat", "fix", "perf"].includes(header[1]) &&
      !hasNotes &&
      !/^Release-note: none$/m.test(message)
    ) {
      throw new Error(
        prefix +
          "needs a changes/ entry or a Release-note: none footer for internal work.",
      );
    }
  }
}

/** @param {string} base @param {string} head */
function notes(base, head) {
  git("merge-base", "--is-ancestor", base, head);
  const lines = [];
  for (const [name, entries] of changes(base, head)) {
    if (!entries.length) continue;
    lines.push(
      "### " + name[0].toUpperCase() + name.slice(1),
      "",
      ...entries.map((note) => "- " + note),
      "",
    );
  }
  if (!lines.length) return "No user-facing changes recorded.\n";
  return lines.join("\n");
}

const [mode, from, to = "HEAD", ...extra] = process.argv.slice(2);
if (!from || extra.length || !["check", "notes"].includes(mode)) {
  throw new Error(
    "Usage: node scripts/release-notes.mjs <check|notes> <base> [head]",
  );
}
const base = commit(from);
const head = commit(to);
if (mode === "check") {
  checkCommits(git("merge-base", base, head).trim(), head);
} else {
  process.stdout.write(notes(base, head));
}

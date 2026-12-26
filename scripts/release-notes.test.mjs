import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const script = resolve("scripts/release-notes.mjs");

/** @param {import("node:test").TestContext} t */
function repository(t) {
  const cwd = mkdtempSync(join(tmpdir(), "ir-notes-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = {
    cwd,
    env: { HOME: cwd, PATH: process.env.PATH },
    encoding: /** @type {const} */ ("utf8"),
    stdio: /** @type {const} */ ("pipe"),
  };
  /** @param {...string} args */
  const git = (...args) => execFileSync("git", args, options).trim();
  /** @param {...string} args */
  const run = (...args) =>
    execFileSync(process.execPath, [script, ...args], options);
  /** @param {string} subject */
  function commit(subject) {
    git("add", ".");
    git("commit", "-q", "--allow-empty", "-m", subject);
    return git("rev-parse", "HEAD");
  }
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  mkdirSync(join(cwd, "changes"));
  const base = commit("Legacy release");
  return { cwd, git, commit, run, base };
}

await test("CI checks all PR commits, excluding legacy main and the synthetic merge", (t) => {
  const { git, commit, run } = repository(t);
  git("switch", "-qc", "branch");
  const invalid = commit("Missing a type");
  commit("chore(deps): bump a dependency");
  git("switch", "-q", "main");
  commit("Unrelated main commit");
  git("merge", "-q", "--no-ff", "branch", "-m", "Merge PR");
  assert.throws(
    () => run("check", "HEAD^1", "HEAD^2"),
    new RegExp(invalid.slice(0, 10) + " needs a Conventional"),
  );
  run("check", invalid, "HEAD^2");
});

await test("internal fixes can opt out but both breaking markers require migration guidance", (t) => {
  const { commit, run, base, cwd } = repository(t);
  commit("fix(ci): retry the check\n\nRelease-note: none");
  run("check", base);
  commit("perf: load faster");
  assert.throws(() => run("check", base), /needs a changes\//);
  writeFileSync(join(cwd, "changes/load.changed.md"), "Pages load faster.");
  const start = commit("docs: describe the change");
  run("check", base);
  for (const message of [
    "refactor(api)!: drop v1",
    "feat: update links\n\nBREAKING CHANGE: replace old links",
    "fix: handle timeout\n\nBREAKING-CHANGE: update clients",
  ]) {
    commit(message + "\n\nRelease-note: none");
    assert.throws(() => run("check", "HEAD^"), /breaking\.md/);
  }
  writeFileSync(join(cwd, "changes/api.breaking.md"), "Use v2.");
  commit("docs: explain migration");
  run("check", start);
});

await test("notes use the serving tree, skip reverted entries and ignore checkout edits", (t) => {
  const { cwd, commit, run, base } = repository(t);
  const old = join(cwd, "changes/old.fixed.md");
  writeFileSync(old, "Old fix.");
  const serving = commit("fix: restore navigation");
  const pending = join(cwd, "changes/idea.added.md");
  writeFileSync(pending, "Unshipped.");
  commit("feat: experiment");
  rmSync(pending);
  commit("revert: remove experiment");
  const fix = join(cwd, "changes/quiz.fixed.md");
  writeFileSync(fix, "Retry <quiz> [safely](url).");
  const first = commit("fix(quiz): enable retry");
  writeFileSync(join(cwd, "changes/zoom.added.md"), "Zoom in.");
  const head = commit("feat(atlas): support zoom");
  writeFileSync(fix, "Uncommitted.");
  run("check", serving);
  const fixed = "### Fixed\n\n- Retry \\<quiz\\> \\[safely\\]\\(url\\).\n";
  assert.equal(
    run("notes", serving, head),
    "### Added\n\n- Zoom in.\n\n" + fixed,
  );
  assert.equal(run("notes", serving, first), fixed);
  assert.match(run("notes", base), /Old fix/);
  assert.equal(run("notes", head), "No user-facing changes recorded.\n");
  assert.throws(() => run("notes", head, serving));
});

await test("reject invalid entries and links", (t) => {
  const { cwd, commit, run, base } = repository(t);
  const path = join(cwd, "changes/links.fixed.md");
  for (const note of [" ", "two\nlines", "a".repeat(301)]) {
    writeFileSync(path, note);
    commit("fix: links");
    assert.throws(() => run("check", base), /one line/);
  }
  rmSync(path);
  symlinkSync("../private", path);
  commit("chore: link");
  assert.throws(() => run("check", base), /regular file/);
  rmSync(path);
  const unexpected = join(cwd, "changes/README.md");
  writeFileSync(unexpected, "Missing category.");
  commit("chore: missing category");
  assert.throws(() => run("check", base), /category/);
  rmSync(unexpected);
  writeFileSync(join(cwd, "changes/wrong.misc.md"), "Unknown.");
  commit("chore: invalid");
  assert.throws(() => run("check", base), /category/);
});

await test("edits republish in filename order, but replacing a shipped entry with a link fails", (t) => {
  const { cwd, commit, run, base } = repository(t);
  const shipped = join(cwd, "changes/zoom.added.md");
  writeFileSync(shipped, "Original.");
  const serving = commit("feat: zoom");
  writeFileSync(shipped, "- Corrected.");
  writeFileSync(join(cwd, "changes/atlas.added.md"), "1. New.");
  writeFileSync(join(cwd, "changes/view.added.md"), "---");
  commit("docs: correct notes");
  assert.equal(
    run("notes", serving),
    "### Added\n\n- 1\\. New.\n- \\---\n- \\- Corrected.\n",
  );
  rmSync(shipped);
  symlinkSync("atlas.added.md", shipped);
  commit("chore: replace a note");
  assert.throws(() => run("notes", serving), /regular file/);
  assert.throws(() => run("notes"), /Usage/);
  assert.throws(() => run("publish", base), /Usage/);
  assert.throws(() => run("notes", base, "HEAD", "extra"), /Usage/);
  assert.throws(() => run("notes", "--help"), /rev-parse/);
});

await test("a CRLF internal footer is accepted", (t) => {
  const { git, run, base } = repository(t);
  git(
    "commit",
    "-q",
    "--allow-empty",
    "--cleanup=verbatim",
    "-m",
    "fix: internal\r\n\r\nRelease-note: none\r\n",
  );
  assert.match(git("show", "-s", "--format=%B"), /\r\n/);
  run("check", base);
});

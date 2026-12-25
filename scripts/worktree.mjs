import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import { once } from "node:events";
import { statSync } from "node:fs";
import { createServer } from "node:net";

// Git's private directory survives branch switches, detached HEAD and worktree moves.
// Fail closed if Git cannot identify this checkout.
export function worktreeId() {
  const [dir, common] = execFileSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"],
    { encoding: "utf8" },
  )
    .trimEnd()
    .split("\n");
  if (!dir || !common) throw new Error("Cannot identify Git worktree");
  if (dir === common) return "";
  // Renaming the repository changes the path but preserves the private
  // directory's filesystem identity, even after git worktree repair.
  const { dev, ino } = statSync(dir, { bigint: true });
  return hash("sha256", `${dev}:${ino}`).slice(0, 16);
}

// The exact origin must be known before starting Better Auth. Servers must
// reject a busy port instead of silently switching to a different origin.
export async function freePort() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const address = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  if (!address || typeof address === "string")
    throw new Error("Cannot determine loopback port");
  return address.port;
}

/**
 * @param {string | undefined} override
 * @param {number} primaryPort
 */
export async function localPort(override, primaryPort) {
  if (!override) return worktreeId() ? freePort() : primaryPort;
  const port = Number(override);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Expected a port between 1 and 65535");
  return port;
}

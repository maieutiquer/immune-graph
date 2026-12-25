import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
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
  return dir === common ? "" : hash("sha256", dir).slice(0, 16);
}

// The exact origin must be known before starting Better Auth. Servers must
// reject a busy port instead of silently switching to a different origin.
export async function freePort() {
  const socket = createServer();
  await new Promise((resolve, reject) =>
    socket.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

export async function localPort(override, primaryPort) {
  if (!override) return worktreeId() ? freePort() : primaryPort;
  const port = Number(override);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Expected a port between 1 and 65535");
  return port;
}

import { execFileSync } from "node:child_process";

import { localPort } from "./worktree.mjs";

const port = await localPort(process.env.IR_PREVIEW_PORT, 4173);
execFileSync("pnpm", ["start"], {
  stdio: "inherit",
  env: {
    ...process.env,
    APP_ENV: process.env.APP_ENV ?? "local",
    NODE_ENV: "production",
    HOST: "127.0.0.1",
    PORT: String(port),
  },
});

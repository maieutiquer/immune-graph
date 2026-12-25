import { getServices, reply } from "../auth.server.ts";
import { databaseReady } from "../database-ready.server.ts";

let checking: Promise<boolean> | undefined;
let readyUntil = 0;

async function check() {
  const { auth, pool } = getServices();
  await auth.$context;
  if (!(await databaseReady(pool))) return false;
  readyUntil = Date.now() + 2000;
  return true;
}

// The first request on each process always checks the database. Share the
// in-flight check and briefly reuse successes, but retry failures immediately.
export async function loader() {
  try {
    if (Date.now() >= readyUntil) {
      checking ??= check().finally(() => {
        checking = undefined;
      });
      if (!(await checking)) return reply({ status: "unavailable" }, 503);
    }
    return reply({ status: "ready" });
  } catch {
    return reply({ status: "unavailable" }, 503);
  }
}

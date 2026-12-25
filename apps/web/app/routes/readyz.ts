import { getServices, reply } from "../auth.server.ts";
import { databaseReady } from "../database-ready.server.ts";
import { allowedProbe } from "../readiness.server.ts";
import { reportIncident } from "../report.server.ts";

let checking: Promise<boolean> | undefined;
let readyUntil = 0;

async function check() {
  const { auth, pool } = getServices();
  await auth.$context;
  if (!(await databaseReady(pool))) {
    reportIncident("readiness_error", "schema");
    return false;
  }
  readyUntil = Date.now() + 2000;
  return true;
}

// The first authorized request on each process always checks the database. Share the
// in-flight check and briefly reuse successes, but retry failures immediately.
export async function loader(args?: { request: Request }) {
  if (!(await allowedProbe(args?.request))) return reply(null, 403);
  if (Date.now() >= readyUntil) {
    checking ??= check()
      .catch((error) => {
        reportIncident("readiness_error", "readyz", error);
        return false;
      })
      .finally(() => {
        checking = undefined;
      });
    if (!(await checking)) return reply({ status: "unavailable" }, 503);
  }
  return reply({ status: "ready" });
}

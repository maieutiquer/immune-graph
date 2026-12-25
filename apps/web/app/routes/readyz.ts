import { getServices, reply } from "../auth.server.ts";
import { databaseReady } from "../database-ready.server.ts";

// Explicit deployment check. Liveness probes must not keep a sleeping database awake.
export async function loader() {
  try {
    const { auth, pool } = getServices();
    await auth.$context;
    if (!(await databaseReady(pool)))
      return reply({ status: "unavailable" }, 503);
    return reply({ status: "ready" });
  } catch {
    return reply({ status: "unavailable" }, 503);
  }
}

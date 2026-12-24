import { getServices, reply } from "../auth.server";

// Explicit deployment check. Liveness probes must not keep a sleeping database awake.
export async function loader() {
  try {
    const { pool } = getServices();
    await pool.query('SELECT "savedPlace" FROM "user" LIMIT 0');
    return reply({ status: "ready" });
  } catch {
    return reply({ status: "unavailable" }, 503);
  }
}

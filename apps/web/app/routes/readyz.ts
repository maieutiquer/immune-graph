import { getServices, reply } from "../auth.server";

// Explicit deployment check. Liveness probes must not keep a sleeping database awake.
export async function loader() {
  try {
    const { auth, methods, pool } = getServices();
    await auth.$context;
    await pool.query('SELECT "savedPlace" FROM "user" LIMIT 0');
    if (methods.passkeys)
      await pool.query("SELECT counter FROM public.passkey LIMIT 0");
    return reply({ status: "ready" });
  } catch {
    return reply({ status: "unavailable" }, 503);
  }
}

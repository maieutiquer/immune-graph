import { getServices, reply } from "../auth.server";
import { passkey, user } from "../schema.server";

// Explicit deployment check. Liveness probes must not keep a sleeping database awake.
export async function loader() {
  try {
    const { auth, methods, db } = getServices();
    await auth.$context;
    await db.select({ place: user.savedPlace }).from(user).limit(0);
    if (methods.passkeys)
      await db.select({ counter: passkey.counter }).from(passkey).limit(0);
    return reply({ status: "ready" });
  } catch {
    return reply({ status: "unavailable" }, 503);
  }
}

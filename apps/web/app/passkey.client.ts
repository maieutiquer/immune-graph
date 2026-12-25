import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/client";

// Load the browser ceremony only when someone explicitly asks for a passkey.
export async function performPasskey(
  enroll: boolean,
  signal: AbortSignal,
  sessionTag?: string,
) {
  signal.throwIfAborted();
  const client = createAuthClient({
    baseURL: window.location.origin,
    plugins: [passkeyClient()],
    fetchOptions: {
      signal,
      headers: sessionTag ? { "X-Account-Session": sessionTag } : {},
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
    },
  });
  const result = enroll
    ? await client.passkey.addPasskey()
    : await client.signIn.passkey();
  return result.error?.status;
}

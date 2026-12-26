import { publicOrigin } from "./discovery.ts";

// Fixed deployment origins. Never infer these from Host or forwarded headers.
export function hostedOrigin(environment: string | undefined) {
  if (environment === "staging") return "https://staging.immuneroutes.org";
  if (environment === "production") return publicOrigin;
  return undefined;
}

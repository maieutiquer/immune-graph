import type { Analytics } from "./analytics.ts";

export function commentaryAvailable(value: string | undefined) {
  if (value === undefined || value === "true") return true;
  if (value === "false") return false;
  throw new Error("COMMENTARY_ENABLED must be true or false");
}

// Only public capture tokens may appear in loader data. A personal API
// key or an unknown deployment must leave all analytics disabled.
export function analyticsConfig(
  token: string | undefined,
  environment: string | undefined,
): Analytics | null {
  if (
    !token ||
    !/^phc_[a-zA-Z0-9]{20,128}$/.test(token) ||
    (environment !== "production" &&
      environment !== "staging" &&
      environment !== "local")
  )
    return null;
  return { token, environment };
}

export const features = {
  analytics: analyticsConfig(
    process.env.POSTHOG_PROJECT_TOKEN,
    process.env.APP_ENV,
  ),
  commentary: commentaryAvailable(process.env.COMMENTARY_ENABLED),
};

export const captureURL = "https://us.i.posthog.com/i/v0/e/";

export type Analytics = {
  token: string;
  environment: "production" | "staging" | "local";
};
type EventName =
  | "atlas_opened"
  | "journey_started"
  | "quiz_viewed"
  | "quiz_submitted"
  | "evidence_opened"
  | "browser_error";

export const consentKey = "immune-routes:usage-v1";

export function privacySignal() {
  return (
    navigator.doNotTrack === "1" ||
    navigator.doNotTrack === "yes" ||
    ("globalPrivacyControl" in navigator &&
      navigator.globalPrivacyControl === true)
  );
}

export function optedIn() {
  try {
    if (privacySignal()) {
      // A privacy signal withdraws an earlier choice, even if later disabled.
      localStorage.removeItem(consentKey);
      return false;
    }
    return localStorage.getItem(consentKey) === "true";
  } catch {
    return false;
  }
}

// One funnel per consenting document lifetime. The random ID never goes to
// storage. Only bounded event names cross this boundary, never user input.
export function createVisit({ token, environment }: Analytics) {
  const sent = new Set<EventName>();
  let id: string | undefined;
  return (event: EventName) => {
    if (sent.has(event) || !optedIn()) return;
    sent.add(event);
    try {
      id ??= crypto.randomUUID();
      void fetch(captureURL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        body: JSON.stringify({
          api_key: token,
          distinct_id: id,
          event,
          properties: {
            environment,
            $process_person_profile: false,
            $geoip_disable: true,
          },
        }),
      }).catch(() => {});
    } catch {
      // A blocked browser API must never interrupt the lesson or cause retries.
    }
  };
}

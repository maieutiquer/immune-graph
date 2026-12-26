import { useEffect, useState } from "react";

import {
  type Analytics,
  consentKey,
  createVisit,
  optedIn,
  privacySignal,
} from "./analytics";

import { Switch } from "./components/ui/switch";

type Visit = ReturnType<typeof createVisit> | null;

export function useUsage(
  config: Analytics | null,
  accountOpen: boolean,
  quizVisible: boolean,
) {
  const [visit, setVisit] = useState<Visit>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!config) return;
    const sync = () => {
      const allowed = optedIn();
      setBlocked(privacySignal());
      setVisit((current: Visit) =>
        allowed ? (current ?? createVisit(config)) : null,
      );
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("focus", sync);
    };
  }, [config]);

  useEffect(() => {
    if (!visit || accountOpen) return;
    visit("atlas_opened");
    const error = () => visit("browser_error");
    window.addEventListener("error", error);
    window.addEventListener("unhandledrejection", error);
    return () => {
      window.removeEventListener("error", error);
      window.removeEventListener("unhandledrejection", error);
    };
  }, [visit, accountOpen]);

  useEffect(() => {
    if (quizVisible) visit?.("quiz_viewed");
  }, [visit, quizVisible]);

  function toggle() {
    if (!config) return;
    try {
      if (visit) localStorage.removeItem(consentKey);
      else localStorage.setItem(consentKey, "true");
      setVisit(() => (optedIn() ? createVisit(config) : null));
    } catch {
      setVisit(null);
      setBlocked(true);
    }
  }

  return {
    visit,
    setting: config && (
      <>
        <Switch
          checked={Boolean(visit)}
          aria-describedby="usage-details"
          disabled={blocked}
          onClick={toggle}
        >
          <strong>Share usage data</strong>
        </Switch>
        <p id="usage-details">
          {blocked
            ? "Your browser blocks usage sharing."
            : "Share when you open the atlas or evidence, start a journey, view or submit a quiz, or hit a browser error. PostHog in the US receives your IP address and a random ID that changes on reload. Topics, answers and account details stay private. This browser remembers your choice. Turn sharing off here at any time."}
        </p>
      </>
    ),
  };
}

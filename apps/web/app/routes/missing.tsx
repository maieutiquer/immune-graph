import { useEffect, useState } from "react";
import { data } from "react-router";

import { getAccount } from "../account-request";
import { BookIcon } from "../AtlasBook";
import { features } from "../features.server";
import { readGuestCommentary } from "../guest-commentary";
import type { Route } from "./+types/missing";

export function meta() {
  return [{ title: "View not found | Immune Routes" }];
}

export function loader() {
  return data(
    { features, accountsEnabled: Boolean(process.env.DATABASE_URL) },
    404,
  );
}

// Unmatched submissions are missing URLs too, not application errors.
export function action() {
  throw new Response(null, { status: 404 });
}

export default function Missing({ loaderData }: Route.ComponentProps) {
  const [commentary, setCommentary] = useState(false);
  useEffect(() => {
    if (!loaderData.features.commentary) return;
    const controller = new AbortController();
    async function loadPreference() {
      const account = loaderData.accountsEnabled
        ? await getAccount(controller.signal)
        : null;
      if (!controller.signal.aborted)
        setCommentary(account?.user?.commentary ?? readGuestCommentary());
    }
    void loadPreference().catch(() => {
      // Keep the recovery page plain when the preference is unknown.
    });
    return () => controller.abort();
  }, [loaderData]);

  return (
    <main className="error-view">
      {commentary && <BookIcon size={72} />}
      <h1>View not found</h1>
      <p>Check the link or start from the first view.</p>
      <a href="/">Open Immune Routes</a> ·{" "}
      <a href="/guide">Find a journey in the study guide</a>
      {commentary && (
        <details>
          <summary>Ask Atlas what happened</summary>
          <p>“Ah. I was holding myself upside down.”</p>
        </details>
      )}
    </main>
  );
}

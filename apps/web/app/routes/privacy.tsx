import { Card } from "@/components/ui/card";

import { pageMeta } from "../discovery";
import { features } from "../features.server";
import { Notice } from "../Notices";
import { useUsageSetting } from "../Usage";
import type { Route } from "./+types/privacy";

export function meta() {
  return pageMeta(
    "/privacy",
    "Privacy Policy · Immune Routes",
    "Learn what Immune Routes stores, how optional usage sharing works and how to change your cookie settings.",
  );
}

export function loader() {
  return { analytics: features.analytics };
}

export default function Privacy({ loaderData }: Route.ComponentProps) {
  const { setting } = useUsageSetting(loaderData.analytics);
  return (
    <Notice title="Privacy Policy">
      <p>
        You can study and take quizzes without an account. Usage sharing is
        optional and off by default.{" "}
        <a href="#storage">Change cookie settings</a> or{" "}
        <a href="#rights">request your data</a>.
      </p>
      <p>
        The <a href="/contact">operator in Bulgaria</a> controls how Immune
        Routes uses your personal data. This preview notice is incomplete while
        we verify operator details, retention periods and international transfer
        arrangements.
      </p>
      <h2>Visits and quizzes</h2>
      <p>
        Google Cloud serves the atlas. Hosting logs can include your IP address,
        browser, time and the requested URL, including topic or journey choices.
        We rely on our legitimate interests in keeping the atlas available,
        diagnosing faults and preventing abuse. We use hashed identifiers to
        limit repeated requests.
      </p>
      <p>
        The server checks your quiz choice to provide feedback without saving an
        answer history. Shared links can reveal what you are studying. Only
        share views you are comfortable disclosing.
      </p>
      <h2>Optional learning progress</h2>
      <p>
        Saving progress is off by default and separate from usage sharing. When
        enabled, we remember the topics and revisions you read, your latest
        journey, your position in each journey and which journeys you finish.
        Quiz choices are never included. Progress can reveal what you study.
      </p>
      <p>
        Guest progress stays in this browser’s local storage and is visible to
        other guests using it. Signing in does not import it. Signed-in readers
        can separately request account sync in Neon across devices. In{" "}
        <a href="/guide">Study guide</a>, choose Stop and clear progress to
        erase the current guest or account history. Clear site data to remove
        guest progress if you cannot use the setting. Account progress remains
        until you clear it or delete the account, subject to the backup periods
        below.
      </p>
      <h2>Optional accounts</h2>
      <p>
        To provide the account you request, we store your name, email, sign-in
        details, commentary preference and any saved bookmark in Neon. Without
        sign-in details we cannot save your place across devices.
      </p>
      <p>
        Depending on how you sign in, we use a password hash, passkey public
        keys and device information, or your Google account ID, name, email and
        profile image URL from Google. We use Google data for sign-in and your
        profile. Older records may still contain Google tokens. Resend delivers
        verification and recovery codes.
      </p>
      <p>
        We keep verification records and sessions that can include browser and
        device information. During Google sign-in, a temporary verification
        record in Neon includes the atlas view to return to, even if you have
        not bookmarked it.
      </p>
      <h2>Cookies and browser storage</h2>
      <p>
        Immune Routes uses the following storage for features you request.
        Clearing site data can sign you out and reset preferences.
      </p>
      <dl className="grid gap-2 text-secondary-foreground [&_dd]:m-0 [&_dt]:mt-2 [&_dt]:font-semibold [&_dt]:text-foreground">
        <dt>Sign-in cookies</dt>
        <dd>
          The session cookie keeps you signed in for up to seven days between
          renewals. Temporary Google sign-in and passkey cookies protect the
          sign-in process and expire within ten minutes.
        </dd>
        <dt>Session storage</dt>
        <dd>
          This tab remembers scroll positions and a pending Google sign-in.
          These values normally disappear when you close the tab.
        </dd>
        <dt>Local storage</dt>
        <dd>
          Your guest commentary preference stays in this browser until changed
          or cleared. If you opt in to analytics, this browser saves that choice
          until you turn it off, clear site data or a recognised privacy signal
          withdraws it.
        </dd>
      </dl>
      <Card id="storage" className="my-6 p-5">
        <strong className="mb-2 text-primary">Optional analytics</strong>
        {setting ?? (
          <p>
            Usage sharing is unavailable on this site. No analytics events are
            sent. Clear site data to remove any earlier choice.
          </p>
        )}
        {setting && (
          <noscript>
            Enable JavaScript to change this browser’s setting, or clear site
            data.
          </noscript>
        )}
      </Card>
      <p>
        With your consent, PostHog receives up to six kinds of events from the
        atlas, each at most once per opt-in visit. A random visit ID stays in
        memory. The US endpoint receives your IP address and browser headers. We
        configure PostHog to discard IP addresses. Its{" "}
        <a href="https://posthog.com/pricing">free plan</a> retains events for
        one year. We do not send page URLs, error messages or quiz choices in
        these events. We honour Global Privacy Control and Do Not Track.
        Withdrawing consent stops future sharing and does not undo earlier
        processing.
      </p>
      <h2>Storage and transfers</h2>
      <p>
        We keep account details while your account is active. After verifying a
        deletion request, the operator removes the account manually. We keep
        seven daily encrypted backups locally and in iCloud. Earlier records can
        remain until rotation. Separate upgrade backups may last longer.
      </p>
      <p>
        Email codes expire after five minutes. Expired sessions and rate limits
        are cleaned up periodically. We are still confirming how long providers
        keep hosting logs and mail records.
      </p>
      <p>
        Google Cloud hosts the atlas and Neon stores account data in the US,
        outside the European Economic Area. Optional analytics also go to the
        US. See{" "}
        <a href="https://posthog.com/dpa">PostHog’s data processing terms</a>.
        Our review of transfer safeguards is pending.
      </p>
      <h2 id="rights">Your rights</h2>
      <p>
        You can{" "}
        <a href="/contact#privacy">request access, correction or deletion</a>.
        Where applicable, you can ask for a portable copy, restrict processing
        or object to processing based on legitimate interests. We verify
        ownership before handling account requests.
      </p>
      <p>
        You can complain to your local data protection authority or{" "}
        <a href="https://cpdp.bg/en/lodging-complaints-and-alerts/">
          Bulgaria’s Commission for Personal Data Protection
        </a>
        .
      </p>
    </Notice>
  );
}

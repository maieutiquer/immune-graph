import { Card } from "@/components/ui/card";

import { pageMeta } from "../discovery";
import { Notice } from "../Notices";
import type { Route } from "./+types/contact";

export function meta() {
  return pageMeta(
    "/contact",
    "Contact · Immune Routes",
    "Contact the Immune Routes operator for support, privacy requests or scientific corrections.",
  );
}

export function loader() {
  return {
    operator: process.env.PUBLIC_OPERATOR_DETAILS?.trim(),
    email: process.env.PUBLIC_CONTACT_EMAIL?.trim(),
  };
}

export default function Contact({ loaderData }: Route.ComponentProps) {
  const { operator, email } = loaderData;
  return (
    <Notice title="Contact">
      <p>
        Immune Routes is an independent educational project based in Bulgaria.
      </p>
      <Card className="mt-6 p-5">
        <strong className="text-primary">Operator and data controller</strong>
        <p className="whitespace-pre-line">
          {operator ||
            "Legal name, business address, phone and registration details pending."}
        </p>
        <strong>Support and privacy</strong>
        {email ? (
          <p>
            <a href={"mailto:" + email}>{email}</a>
          </p>
        ) : (
          <p>Private email address pending.</p>
        )}
      </Card>
      <h2 id="privacy">Privacy and account deletion</h2>
      {email ? (
        <p>
          Email us to request a copy of your data, correct it or delete your
          account. We verify ownership before acting on an account.
        </p>
      ) : (
        <p>
          Until a private address is published, you can{" "}
          <a href="https://github.com/maieutiquer/immune-routes/issues/new?title=Private%20contact%20requested">
            request a private contact channel
          </a>{" "}
          on GitHub. This request is public and shows your GitHub username.
          Leave the description empty and wait for a private channel.
        </p>
      )}
      <p>
        Never post account or health information publicly. We will never ask for
        your password or a sign-in code. Read about{" "}
        <a href="/privacy#rights">your privacy rights</a>.
      </p>
      <h2 id="corrections">Scientific corrections and feedback</h2>
      <p>
        <a href="https://github.com/maieutiquer/immune-routes/issues/new">
          Open a public issue
        </a>{" "}
        with the topic, the diagram or wording in question and a source if
        available. Omit personal information, patient data and private
        screenshots.
      </p>
      <h2>Security reports</h2>
      <p>
        Use the{" "}
        <a href="https://github.com/maieutiquer/immune-routes/security/advisories/new">
          private vulnerability form
        </a>{" "}
        for security flaws. If unavailable, follow the{" "}
        <a href="https://github.com/maieutiquer/immune-routes/blob/main/SECURITY.md">
          security reporting instructions
        </a>
        .
      </p>
    </Notice>
  );
}

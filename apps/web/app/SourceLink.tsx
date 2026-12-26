import type { Claim } from "@repo/knowledge-base";
import { ExternalLink } from "lucide-react";

// Include the passage in the link name so a reader's links list can
// distinguish chapters that share a book title.
export function SourceLink({ claim }: { claim: Claim }) {
  return (
    <a
      className="my-2 block text-sm text-primary hover:underline"
      href={claim.url}
      target="_blank"
      rel="noreferrer"
    >
      {claim.source} <ExternalLink className="w-3.5 align-middle" />
      <small className="mt-2 block text-caption text-secondary-foreground">
        {claim.locator}
      </small>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

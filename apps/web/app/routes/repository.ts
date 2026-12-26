import type { Route } from "./+types/repository";

// Keep account URLs out of atlas documents and bundles. Each outbound
// destination is fixed. Never forward a query string or a caller-supplied path.
const destinations = new Map([
  ["journey", "/blob/main/apps/web/app/journey.ts"],
  ["links", "/blob/main/apps/web/tests/journey.test.ts"],
  ["index", "/blob/main/apps/web/app/evidence.server.ts"],
  ["coverage", "/blob/main/apps/web/tests/evidence.test.ts"],
  ["navigation", "/blob/main/apps/web/tests/navigation.spec.ts"],
  ["accessibility", "/blob/main/docs/accessibility.md"],
  ["ci", "/actions/workflows/ci.yml"],
  ["release", "/blob/main/docs/release.md"],
  ["deployments", "/actions/workflows/deploy.yml"],
  ["contact", "/issues/new?title=Private%20contact%20requested"],
  ["issues", "/issues/new"],
  ["security", "/security/advisories/new"],
  ["policy", "/blob/main/SECURITY.md"],
  ["reading", "/blob/main/packages/knowledge-base/README.md"],
  ["history", "/commits/main/packages/knowledge-base/"],
  ["51903102138", "/actions/runs/51903102138"],
  ["51894908085", "/actions/runs/51894908085"],
  ["51877720808", "/actions/runs/51877720808"],
]);

export function loader({ params }: Route.LoaderArgs) {
  const path = destinations.get(params.resource);
  if (!path) return new Response(null, { status: 404 });
  return new Response(null, {
    status: 302,
    headers: {
      Location: "https://github.com/maieutiquer/immune-routes" + path,
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}

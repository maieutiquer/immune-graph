import type { Claim, Entry } from "./model.ts";

/** Checks traceability, not scientific correctness. Run on the register and test fixtures. */
export function validateContent(
  catalog: Record<string, Entry>,
  evidence: Record<string, Claim>,
): string[] {
  const issues: string[] = [];
  const labels = new Map<string, string>();
  const cited = new Set<string>();

  for (const [id, entry] of Object.entries(catalog)) {
    if (!entry.kind.trim() || !entry.description.trim())
      issues.push(`${id}: incomplete entry`);
    if (!entry.claims.length) issues.push(`${id}: missing evidence`);
    for (const ref of entry.claims) {
      if (!Object.hasOwn(evidence, ref))
        issues.push(`${id}: unknown claim ${ref}`);
      cited.add(ref);
    }
    for (const label of [entry.title, ...entry.aliases]) {
      const key = label
        .trim()
        .toLowerCase()
        .replace(/[-–\s]+/g, " ");
      const owner = labels.get(key);
      if (!key) issues.push(`${id}: empty label`);
      if (owner && owner !== id)
        issues.push(`${id}: "${label}" also names ${owner}`);
      labels.set(key, id);
    }
  }

  for (const [id, claim] of Object.entries(evidence)) {
    if (!cited.has(id)) issues.push(`${id}: unused claim`);
    if (!/^C-\d{3,}$/.test(id)) issues.push(`${id}: invalid claim ID`);
    for (const field of ["text", "source", "locator", "limit"] as const) {
      if (!claim[field]?.trim()) issues.push(`${id}: missing ${field}`);
    }
    if (!URL.canParse(claim.url) || new URL(claim.url).protocol !== "https:") {
      issues.push(`${id}: invalid source URL`);
    }
  }
  return issues;
}

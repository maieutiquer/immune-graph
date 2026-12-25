export function normalizeLabel(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[-–\s]+/g, " ");
}

export type Entry = {
  title: string;
  kind: string;
  description: string;
  claims: string[];
  aliases: string[];
};

export type Claim = {
  text: string;
  source: string;
  locator: string;
  url: string;
  limit: string;
};

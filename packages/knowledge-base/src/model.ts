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

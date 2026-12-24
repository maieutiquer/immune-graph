import type { Config } from "@react-router/dev/config";

// Cloud Run terminates HTTPS before forwarding the request to Node over HTTP.
// React Router compares the public Origin with the server URL for action POSTs.
export function actionHosts(host?: string): string[] {
  if (!host) return [];
  const labels = host.split(".");
  const dnsLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  if (
    host.length > 253 ||
    labels.length < 2 ||
    !labels.every((label) => dnsLabel.test(label)) ||
    !/[a-z]/i.test(labels.at(-1)!)
  ) {
    throw new Error(
      "PUBLIC_HOST must be one DNS hostname, e.g. atlas.example.com",
    );
  }
  return [host.toLowerCase()];
}

export default {
  ssr: true,
  allowedActionOrigins: actionHosts(process.env.PUBLIC_HOST),
} satisfies Config;

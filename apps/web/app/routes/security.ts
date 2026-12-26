import { publicOrigin } from "../discovery";
import { hostedOrigin } from "../origin.server";

export function loader() {
  const origin = hostedOrigin(process.env.APP_ENV) ?? publicOrigin;
  return new Response(
    [
      "Contact: " + origin + "/repository/security",
      "Expires: 2027-12-01T00:00:00Z",
      "Preferred-Languages: en",
      "Policy: " + origin + "/repository/policy",
      "",
    ].join("\n"),
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}

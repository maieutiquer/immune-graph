export function loader() {
  return new Response(
    [
      "Contact: https://github.com/maieutiquer/immune-routes/security/advisories/new",
      "Expires: 2027-12-01T00:00:00Z",
      "Preferred-Languages: en",
      "Policy: https://github.com/maieutiquer/immune-routes/blob/main/SECURITY.md",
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

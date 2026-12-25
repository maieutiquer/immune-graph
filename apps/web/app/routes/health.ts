export function loader() {
  return Response.json(
    {
      status: "ok",
      revision: process.env.K_REVISION,
      source: process.env.RELEASE_SHA,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

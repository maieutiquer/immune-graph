export function loader() {
  return Response.json(
    { status: "ok", revision: process.env.K_REVISION },
    { headers: { "Cache-Control": "no-store" } },
  );
}

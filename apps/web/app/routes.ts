import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("api/auth/*", "routes/auth.ts"),
  route("api/account", "routes/account.ts"),
  route("readyz", "routes/readyz.ts"),
  index("routes/home.tsx"),
  route("healthz", "routes/healthz.ts"),
] satisfies RouteConfig;

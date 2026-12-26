import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("api/auth/*", "routes/auth.ts"),
  route("api/account", "routes/account.ts"),
  route("readyz", "routes/readyz.ts"),
  route(".well-known/security.txt", "routes/security.ts"),
  index("routes/home.tsx"),
  route("health", "routes/health.ts"),
  route("*", "routes/missing.tsx"),
] satisfies RouteConfig;

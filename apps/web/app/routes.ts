import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("api/auth/*", "routes/auth.ts"),
  route("api/account", "routes/account.ts"),
  route("readyz", "routes/readyz.ts"),
  route(".well-known/security.txt", "routes/security.ts"),
  route("privacy", "routes/privacy.tsx"),
  route("terms", "routes/terms.tsx"),
  route("contact", "routes/contact.tsx"),
  route("science", "routes/science.tsx"),
  route("evidence", "routes/evidence.tsx"),
  route("robots.txt", "routes/robots.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("repository/:resource", "routes/repository.ts"),
  route("engineering", "routes/engineering.tsx"),
  route("releases", "routes/releases.tsx"),
  route("guide", "routes/guide.tsx"),
  index("routes/home.tsx"),
  route("health", "routes/health.ts"),
  route("*", "routes/missing.tsx"),
] satisfies RouteConfig;

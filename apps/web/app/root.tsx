import { ArtworkProvider } from "@repo/visualisations/Artwork";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";

import "./app.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Immune Routes — Interactive immune atlas</title>
        <link rel="icon" type="image/svg+xml" href="/mark.svg" />
        <meta
          name="description"
          content="Explore how B cells and helper T cells recognise a protein in a lymph node. Follow the molecular interactions and inspect the evidence."
        />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <ArtworkProvider>
      <Outlet />
    </ArtworkProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main style={{ maxWidth: "38rem", margin: "15vh auto", padding: "1.5rem" }}>
      <h1>{missing ? "View not found" : "Couldn’t load the atlas"}</h1>
      <p>
        {missing
          ? "Check the link or start from the first view."
          : "Try reloading the page."}
      </p>
      <a href="/">Open Immune Routes</a>
    </main>
  );
}

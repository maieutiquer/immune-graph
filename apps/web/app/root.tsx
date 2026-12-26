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
import { PlaybackSettings } from "./Playback";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";

import "./app.css";
import "./motion.css";
import "./web-network.css";
import "./sites.css";
import "./mechanisms.css";
import "./explore.css";

export function meta() {
  return [{ title: "Immune Routes — Interactive immune atlas" }];
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/mark.svg" />
        <meta
          name="description"
          content="Explore innate and adaptive immunity, from barrier defences to immune memory and disease. Follow guided journeys, check your understanding and inspect the evidence."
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
      <PlaybackSettings>
        <Outlet />
      </PlaybackSettings>
    </ArtworkProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="error-view">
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

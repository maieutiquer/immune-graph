import { type Entry, normalizeLabel } from "@repo/knowledge-base/model";
import { edges } from "@repo/knowledge-base/network";
import { Artwork, hasArtwork, KindIcon } from "@repo/visualisations/Artwork";
import { ArrowRight, CornerUpLeft, Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { requiredItem } from "./catalog";
import { SearchStatus, SkipLink } from "./Controls";
import type { Layout } from "./graph-layout.server";
import { NetworkGlyph } from "./WebNetwork";

type MapProps = {
  catalog: Record<string, Entry>;
  inspect: (id: string) => void;
  highlight: string;
  hover: (id: string) => void;
};

function tint(kind: string) {
  if (kind === "Cell") return "#58e3cf";
  if (["Organ", "Tissue", "Location"].includes(kind)) return "#ffbd72";
  if (["Receptor", "Molecule", "Complex", "Structure"].includes(kind))
    return "#c89cff";
  return "#80bcff";
}

export function AtlasMap({
  catalog,
  layout,
  inspect,
  highlight,
  hover,
}: MapProps & { layout: Layout }) {
  const adjacent = new Set<string>();
  const lines = edges.map(({ from, to }, i) => {
    const a = requiredItem(layout, from),
      b = requiredItem(layout, to);
    const hot = highlight === from || highlight === to;
    if (hot) {
      adjacent.add(from);
      adjacent.add(to);
    }
    return (
      <line
        key={i}
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        className={hot ? "emphasis" : undefined}
      />
    );
  });
  const ids = Object.keys(catalog);
  return (
    <svg
      className="atlas-map"
      role="img"
      aria-label="All immune connections"
      viewBox="0 0 840 560"
      width="100%"
      height="100%"
    >
      <desc>
        Each line connects two related topics. Choose a topic to see named
        relationships and sources. Positions are schematic. Use the directory
        for keyboard access to every topic.
      </desc>
      <g className={highlight ? "tracing" : undefined} aria-hidden="true">
        {lines}
      </g>
      {ids.map((id) => {
        const { x, y, r } = requiredItem(layout, id);
        const entry = requiredItem(catalog, id);
        const active = highlight === id;
        const colour = tint(entry.kind);
        return (
          <g
            key={id}
            transform={`translate(${x} ${y})`}
            data-inspect={id}
            aria-hidden="true"
            className="map-node"
            color={colour}
            opacity={highlight && !adjacent.has(id) ? 0.35 : 1}
            onMouseEnter={() => hover(id)}
            onMouseLeave={() => hover("")}
            onClick={() => inspect(id)}
          >
            <circle
              r={r + 5}
              fill="#0b1626"
              stroke={colour}
              strokeOpacity={active ? 1 : 0.65}
              strokeWidth={active ? 3 : 1}
            />
            {entry.kind === "Cell" ? (
              <g transform="scale(.39)">
                <NetworkGlyph id={id} kind={entry.kind} />
              </g>
            ) : (
              <g pointerEvents="none">
                <circle r={r + 4} fill="currentColor" fillOpacity=".12" />
                <g transform="translate(-10 -10) scale(.5)">
                  {hasArtwork(id) ? (
                    <Artwork name={id} size={40} />
                  ) : (
                    <KindIcon kind={entry.kind} />
                  )}
                </g>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function Directory({
  catalog,
  inspect,
  highlight,
  hover,
  showEdge,
  resume,
}: MapProps & { showEdge: (index: number) => void; resume: () => void }) {
  const [filter, setFilter] = useState("");
  const [tab, setTab] = useState("Cells");
  const query = normalizeLabel(filter);
  const matches = (e: Entry) =>
    [e.title, e.kind, ...e.aliases].some((s) =>
      normalizeLabel(s).includes(query),
    );
  const all = Object.entries(catalog);
  const cells = all.filter(([, entry]) => entry.kind === "Cell");
  const topics = (tab === "Cells" ? cells : all)
    .filter(([, entry]) => matches(entry))
    .sort(([, a], [, b]) => a.title.localeCompare(b.title, "en"));
  const links = edges
    .map((edge, index) => ({ ...edge, index }))
    .filter(
      ({ from, to, label }) =>
        matches(requiredItem(catalog, from)) ||
        matches(requiredItem(catalog, to)) ||
        normalizeLabel(label).includes(query),
    );
  const count = tab === "Links" ? links.length : topics.length;
  return (
    <Card
      as="aside"
      aria-label="Network directory"
      className="directory atlas-panel"
    >
      <div className="journey-head">
        <span className="eyebrow">Explore the atlas</span>
        <h1 id="reading" tabIndex={-1}>
          Immune network
        </h1>
        <div className="mb-3 flex gap-2">
          {(
            [
              ["Cells", cells.length],
              ["Topics", all.length],
              ["Links", edges.length],
            ] as const
          ).map(([name, n]) => (
            <Button
              variant="tab"
              className="min-h-9 flex-1 gap-1 bg-muted p-1 text-caption text-secondary-foreground"
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                setTab(name);
                setFilter("");
                hover("");
              }}
            >
              {name} <small className="text-xs">{n}</small>
            </Button>
          ))}
        </div>
        <label
          htmlFor="network-filter"
          className="flex items-center rounded-lg border border-input bg-field pl-3 text-muted-foreground"
        >
          <Search />
          <Input
            className="my-0 border-0 bg-transparent p-2.5 text-foreground"
            id="network-filter"
            aria-label="Filter network"
            aria-controls="network-results"
            type="search"
            placeholder={"Find " + tab.toLowerCase()}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
        <SearchStatus
          heading="h2"
          id="network-results"
          count={count}
          empty={`No matches in ${tab.toLowerCase()}.`}
        />
        {count > 0 && (
          <SkipLink target="resume">Skip to Resume journey</SkipLink>
        )}
      </div>
      <div className="body" key={tab + query}>
        <div className="index-items" onMouseLeave={() => hover("")}>
          {tab === "Links"
            ? links.map(({ from, to, label, index }) => (
                <Button
                  variant="index"
                  key={index}
                  onClick={() => showEdge(index)}
                  onFocus={() => hover(from)}
                  onBlur={() => hover("")}
                  onMouseEnter={() => hover(from)}
                >
                  <span>
                    {requiredItem(catalog, from).title} <em>{label}</em>{" "}
                    {requiredItem(catalog, to).title}
                  </span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              ))
            : topics.map(([id, e]) => (
                <Button
                  variant="index"
                  key={id}
                  onClick={() => inspect(id)}
                  onFocus={() => hover(id)}
                  onBlur={() => hover("")}
                  onMouseEnter={() => hover(id)}
                  data-lit={id === highlight}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="-58 -58 116 116"
                    width="42"
                    height="42"
                  >
                    <NetworkGlyph id={id} kind={e.kind} />
                  </svg>
                  <span>
                    {e.title}
                    <small>
                      {
                        edges.filter(
                          (edge) => edge.from === id || edge.to === id,
                        ).length
                      }{" "}
                      connections
                    </small>
                  </span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              ))}
        </div>
      </div>
      <div className="footer flex items-center gap-2.5">
        <Button id="resume" variant="action" onClick={resume}>
          <CornerUpLeft />
          Resume journey
        </Button>
      </div>
    </Card>
  );
}

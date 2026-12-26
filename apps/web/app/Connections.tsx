import type { Entry } from "@repo/knowledge-base";
import { normalizeLabel } from "@repo/knowledge-base/model";
import { edges } from "@repo/knowledge-base/network";
import { ChevronRight, List } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { requiredItem } from "./catalog";
import { Dialog, SearchStatus } from "./Controls";
import { maxNeighbours, type Neighbours } from "./neighbourhood";

export function Connections({
  links,
  catalog,
  focus,
  inspect,
  highlight,
  toggle,
}: {
  links: Neighbours;
  catalog: Record<string, Entry>;
  focus: string;
  inspect: (id: string) => void;
  highlight: boolean;
  toggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const query = normalizeLabel(filter);
  const shown = links.filter(({ id, index }) => {
    const entry = requiredItem(catalog, id);
    return [entry.title, ...entry.aliases, edges[index]!.label].some((text) =>
      normalizeLabel(text).includes(query),
    );
  });
  const previous = links[0]?.previous ? edges[links[0].index] : undefined;
  const dense = links.length > maxNeighbours;
  return (
    <div className="network-actions flex flex-wrap items-center justify-center gap-x-3 text-caption">
      {previous && (
        <div className="hidden basis-full text-center text-sm text-secondary-foreground mobile:block">
          {requiredItem(catalog, previous.from).title}{" "}
          <strong className="text-primary">{previous.label}</strong>{" "}
          {requiredItem(catalog, previous.to).title}
        </div>
      )}
      <Button
        variant="link"
        aria-haspopup="dialog"
        className="min-h-11"
        onClick={() => {
          setFilter("");
          setOpen(true);
        }}
      >
        <List data-icon="inline-start" />
        {dense
          ? maxNeighbours + " of " + links.length + " · See all connections"
          : links.length +
            " " +
            (links.length === 1 ? "connection" : "connections")}
      </Button>
      {links.some((link) => link.lesson && !link.previous) && (
        <Button
          variant="tab"
          className="min-h-11 px-2 text-caption"
          aria-pressed={highlight}
          onClick={toggle}
        >
          Lesson links
        </Button>
      )}
      {open && (
        <Dialog
          title={requiredItem(catalog, focus).title + " connections"}
          close={() => setOpen(false)}
        >
          <p>
            Choose a connection to explore the other topic. Select the arrow
            label on the map for evidence.
          </p>
          <Input
            type="search"
            aria-label="Filter connections"
            aria-controls="direct-results"
            placeholder="Filter connections"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <div className="index-items">
            <SearchStatus
              id="direct-results"
              count={shown.length}
              empty="No matching connections."
            />
            {shown.map(({ index, id }) => {
              const edge = edges[index]!;
              return (
                <Button
                  variant="index"
                  key={index}
                  onClick={() => {
                    setOpen(false);
                    inspect(id);
                  }}
                >
                  <span>
                    {requiredItem(catalog, edge.from).title}{" "}
                    <em>{edge.label}</em> {requiredItem(catalog, edge.to).title}
                  </span>
                  <ChevronRight data-icon="inline-end" />
                </Button>
              );
            })}
          </div>
        </Dialog>
      )}
    </div>
  );
}

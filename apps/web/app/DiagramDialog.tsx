import type { Claim, Entry } from "@repo/knowledge-base";
import { mechanisms } from "@repo/knowledge-base/mechanisms";
import { normalizeLabel } from "@repo/knowledge-base/model";
import { edges } from "@repo/knowledge-base/network";
import { sites } from "@repo/knowledge-base/sites";
import {
  ArrowRight,
  ChevronRight,
  Dna,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { requiredItem } from "./catalog";
import { Dialog, SearchStatus, Topics } from "./Controls";
import { diagramClaims, type Visual } from "./explore";

type Catalog = Record<string, Entry>;
type Evidence = Record<string, Claim>;

export function Sources({
  ids,
  evidence,
}: {
  ids: readonly string[];
  evidence: Evidence;
}) {
  return (
    <>
      <p>Source passages checked. Independent scientific review pending.</p>
      {[...new Set(ids)].map((id) => {
        const c = requiredItem(evidence, id);
        return (
          <article
            key={id}
            className="border-t pt-4.5 pb-1.5 text-caption text-secondary-foreground"
          >
            <div className="eyebrow">{id}</div>
            <h3 className="my-2 text-body leading-normal font-bold tracking-normal text-foreground normal-case">
              {c.text}
            </h3>
            <a
              className="my-2 block text-sm text-primary hover:underline"
              href={c.url}
              target="_blank"
              rel="noreferrer"
            >
              {c.source} <ExternalLink className="w-3.5 align-middle" />
              <small className="mt-2 block text-caption text-secondary-foreground">
                {c.locator}
              </small>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <p className="text-caption">{c.limit}</p>
            <a
              className="inline-block py-1 text-primary hover:underline"
              href={"/evidence?claim=" + id}
            >
              Where {id} is used
            </a>
          </article>
        );
      })}
    </>
  );
}

export type Sheet =
  | "anatomy"
  | "mechanism"
  | "sources"
  | number
  | { label: string; ids: string[] };

export function DiagramDialog({
  sheet,
  close,
  catalog,
  visual,
  focus,
  pick,
  evidence,
  inspect,
  refs,
  mascot,
}: {
  sheet: Sheet;
  close: () => void;
  catalog: Catalog;
  visual: Visual;
  focus: string;
  pick: (view: "anatomy" | "mechanism", topic: string, site?: string) => void;
  evidence: Evidence;
  inspect: (id: string) => void;
  refs: string[];
  mascot: boolean;
}) {
  const [filter, setFilter] = useState("");
  if (typeof sheet === "object") {
    return (
      <Dialog title={sheet.label} mascot={mascot} close={close}>
        <p>Choose a topic shown in this region.</p>
        <Topics catalog={catalog} ids={sheet.ids} select={inspect} />
      </Dialog>
    );
  }
  if (typeof sheet === "number") {
    const edge = edges[sheet]!;
    return (
      <Dialog
        title="Connection evidence"
        describedBy="connection"
        mascot={mascot}
        close={close}
      >
        <div id="connection" className="edge-summary">
          <Button variant="ghost" onClick={() => inspect(edge.from)}>
            {requiredItem(catalog, edge.from).title} <ArrowRight />
          </Button>
          <span>{edge.label}</span>
          <Button variant="ghost" onClick={() => inspect(edge.to)}>
            {requiredItem(catalog, edge.to).title} <ArrowRight />
          </Button>
        </div>
        <Sources ids={edge.claims} evidence={evidence} />
      </Dialog>
    );
  }
  if (sheet === "sources") {
    const adjacent =
      visual.kind === "network"
        ? edges.filter((e) => e.from === focus || e.to === focus)
        : [];
    const description =
      visual.kind === "site"
        ? visual.place.description
        : visual.kind === "mechanism"
          ? visual.mechanism.caption
          : null;
    return (
      <Dialog title="Diagram sources" mascot={mascot} close={close}>
        {description && <p>{description}</p>}
        {visual.kind === "site" && (
          <p>
            The marker gives an example setting. Nearby topics may involve
            different cells or different times.
          </p>
        )}
        {adjacent.length > 0 && (
          <p>
            References cover the selected topic and its connections. Choose a
            link in the drawing to see its specific evidence.
          </p>
        )}
        <Sources
          ids={[
            ...diagramClaims(visual),
            ...adjacent.flatMap((e) => e.claims),
            ...refs,
          ]}
          evidence={evidence}
        />
      </Dialog>
    );
  }
  const places = sheet === "anatomy";
  const choices = places ? sites : mechanisms;
  const query = normalizeLabel(filter);
  const items = choices.flatMap((item) => {
    const labels = (id: string) => {
      const entry = requiredItem(catalog, id);
      return [entry.title, ...entry.aliases].map(normalizeLabel);
    };
    const exact = query && item.topics.find((id) => labels(id).includes(query));
    const match =
      exact ||
      (query &&
        item.topics.find((id) =>
          labels(id).some((label) => label.includes(query)),
        ));
    if (!match && !normalizeLabel(item.title).includes(query)) return [];
    const id = match || (item.topics.includes(focus) ? focus : item.topics[0]!);
    return [{ item, id }];
  });
  const Icon = places ? MapPin : Dna;
  return (
    <Dialog
      title={places ? "Explore locations" : "Explore mechanisms"}
      mascot={mascot}
      close={close}
    >
      <Input
        type="search"
        aria-label="Filter scenes"
        aria-describedby="scene-results"
        placeholder={
          places ? "Find a place or topic" : "Find a process or topic"
        }
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <div className="index-items">
        <SearchStatus
          id="scene-results"
          count={items.length}
          empty="No scenes match. Try a topic name."
        />
        {items.map(({ item, id }) => {
          const open = (topic: string) =>
            pick(sheet, topic, places ? item.id : undefined);
          const count =
            item.topics.length +
            (item.topics.length === 1 ? " topic" : " topics");
          return (
            <div className="scene-choice" key={item.id}>
              <Button variant="index" onClick={() => open(id)}>
                <Icon data-icon="inline-start" />
                <span>
                  {item.title}
                  <small>
                    {id === focus ? "Keep " : "Show "}
                    {requiredItem(catalog, id).title}
                  </small>
                </span>
                <ChevronRight data-icon="inline-end" />
              </Button>
              <details>
                <summary aria-label={`${count} in ${item.title}`}>
                  {count}
                </summary>
                {item.topics.map((topic) => (
                  <Button
                    variant="index"
                    key={topic}
                    onClick={() => open(topic)}
                  >
                    {requiredItem(catalog, topic).title}
                  </Button>
                ))}
              </details>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}

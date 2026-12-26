import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { citation, pageMeta } from "../discovery";
import { type RecordItem, search, searchable } from "../evidence-search";
import { evidenceIndex } from "../evidence.server";
import { PublicPage } from "../Notices";
import { SourceLink } from "../SourceLink";
import type { Route } from "./+types/evidence";

export function meta({ loaderData, location }: Route.MetaArgs) {
  if (!loaderData) return [];
  const claimId = new URLSearchParams(location.search).get("claim");
  const visible =
    claimId === null
      ? loaderData.slice(0, pageSize)
      : loaderData.filter((item) => item.id === claimId);
  const sources = visible.flatMap((item) =>
    item.category === "Claims" ? [citation(item.claim)] : [],
  );
  return pageMeta(
    "/evidence",
    "Scientific evidence index · Immune Routes",
    "Search the sources behind atlas topics and diagrams. Follow each claim to the supporting passage and see where it appears in the atlas.",
    {
      "@type": "CollectionPage",
      citation: [
        ...new Map(sources.map((source) => [source.url, source])).values(),
      ],
    },
  );
}

export function loader() {
  return evidenceIndex();
}

// Only the selected claim goes in the URL. Search terms stay in the browser.
export function shouldRevalidate() {
  return false;
}

type Category = RecordItem["category"] | "All";
const pageSize = 20;
const linkStyle =
  "inline-flex items-center gap-1 py-1 text-sm font-semibold text-primary hover:underline";

function Citation({
  item,
  expanded = false,
}: {
  item: Extract<RecordItem, { category: "Claims" }>;
  expanded?: boolean;
}) {
  const { claim, id } = item;
  return (
    <>
      {!expanded && (
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-mono text-sm font-semibold tracking-normal text-primary">
            {id}
          </h2>
          <Link
            className={linkStyle}
            id={"view-" + id}
            to={"?claim=" + id}
            aria-label={"View claim " + id + " and where it is used"}
          >
            View claim <ChevronRight className="size-4" />
          </Link>
        </div>
      )}
      <p className="mt-2 mb-3 text-base font-semibold text-foreground">
        {claim.text}
      </p>
      <div className="border-t pt-3">
        <SourceLink claim={claim} />
      </div>
      <p className="mb-0 text-sm">
        <strong className="text-foreground">Scope</strong> · {claim.limit}
      </p>
    </>
  );
}

const relations: Record<string, [string, string]> = {
  ">": ["→", "can lead to"],
  "<": ["←", "can follow"],
  "+": ["+", "together with"],
  "·": ["·", "another example"],
};

function Reading({
  item,
  current,
}: {
  item: Exclude<RecordItem, { category: "Claims" }>;
  current: string | null;
}) {
  return (
    <>
      <div className="eyebrow">
        {item.category}
        {item.category === "Topics" && " · " + item.kind}
      </div>
      <h2 className="mt-2 text-lg">{item.title}</h2>
      {"description" in item && <p>{item.description}</p>}
      {item.category === "Topics" && item.aliases.length > 0 && (
        <div className="text-sm text-muted-foreground">
          Search terms · {item.aliases.join(", ")}
        </div>
      )}
      {item.category === "Quizzes" && (
        <>
          <p>{item.prompt}</p>
          <details>
            <summary className="cursor-pointer py-1 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring">
              Show answer and alternatives
            </summary>
            <ul className="my-2 pl-5 text-sm text-secondary-foreground">
              {item.options.map((option, i) => (
                <li className="py-1" key={option}>
                  {option === item.correct ? (
                    <strong className="text-primary">Correct · {option}</strong>
                  ) : (
                    <>
                      {option}
                      <span className="block text-muted-foreground">
                        Hint · {item.hints[i]}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <p>{item.explanation}</p>
            <p>{item.summary}</p>
          </details>
        </>
      )}
      {item.category === "Anatomy" && (
        <dl className="my-0 grid gap-2 text-sm">
          {item.regions.map((region) => (
            <div key={region.label}>
              <dt className="font-semibold">
                {region.label}{" "}
                <span className="font-normal text-muted-foreground">
                  <span className="sr-only">Diagram position </span>({region.x},{" "}
                  {region.y})
                </span>
              </dt>
              <dd className="m-0 flex flex-wrap gap-x-3">
                {region.topics.map((topic) => (
                  <a
                    key={topic.href}
                    href={topic.href}
                    className="py-1 text-primary hover:underline"
                  >
                    {topic.title}
                  </a>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {item.category === "Mechanisms" && (
        <div className="flex gap-2 text-sm max-md:flex-col">
          {item.actors.map((actor) => (
            <div
              key={actor.title}
              className="flex min-w-0 flex-1 items-center gap-2 max-md:flex-col"
            >
              <div className="min-w-0 flex-1 rounded-lg bg-secondary p-3 max-md:w-full">
                <a
                  className="inline-block py-1 font-semibold text-primary hover:underline"
                  href={actor.href}
                >
                  {actor.name}
                </a>
                {actor.title !== actor.name && <div>{actor.title}</div>}
                <div className="text-secondary-foreground">{actor.detail}</div>
              </div>
              {actor.link && (
                <span className="text-lg text-primary max-md:rotate-90">
                  <span aria-hidden="true">{relations[actor.link]![0]}</span>
                  <span className="sr-only">{relations[actor.link]![1]}</span>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div className="flex flex-wrap gap-1.5">
          {item.claims.map((id) =>
            id === current ? (
              <span
                key={id}
                aria-current="page"
                className="rounded-md border bg-selected px-2 py-1 font-mono text-sm text-selected-foreground"
              >
                {id}
              </span>
            ) : (
              <Link
                key={id}
                id={item.category + "-" + item.id + "-" + id}
                to={"?claim=" + id}
                className="rounded-md border bg-secondary px-2 py-1 font-mono text-sm text-primary hover:border-primary"
              >
                {id}
              </Link>
            ),
          )}
        </div>
        {item.category === "Connections" ? (
          <div className="flex flex-wrap gap-x-4">
            <a className={linkStyle} href={"/?map=focus&topic=" + item.from}>
              {item.fromTitle} <ArrowUpRight />
            </a>
            <a className={linkStyle} href={"/?map=focus&topic=" + item.to}>
              {item.toTitle} <ArrowUpRight />
            </a>
          </div>
        ) : (
          <a className={linkStyle} href={item.href}>
            {item.category === "Quizzes" ? "Take quiz" : "Open in atlas"}{" "}
            <ArrowUpRight />
          </a>
        )}
      </div>
    </>
  );
}

function Result({
  item,
  current = null,
}: {
  item: RecordItem;
  current?: string | null;
}) {
  return (
    <article
      tabIndex={-1}
      className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Card className="rounded-xl p-5 mobile:p-4">
        {item.category === "Claims" ? (
          <Citation item={item} expanded={item.id === current} />
        ) : (
          <Reading item={item} current={current} />
        )}
      </Card>
    </article>
  );
}

export default function Evidence({ loaderData: items }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const { key } = useLocation();
  const claimId = params.get("claim");
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const lastLink = useRef(new Map<string, string>());
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("All");
  const [limit, setLimit] = useState(pageSize);
  const index = useMemo(() => searchable(items), [items]);
  const matches = useMemo(() => search(index, query), [index, query]);
  const counts = new Map<Category, number>([["All", matches.length]]);
  for (const item of items) counts.set(item.category, 0);
  for (const item of matches)
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  const sources = useMemo(
    () =>
      new Set(
        items.flatMap((item) =>
          item.category === "Claims" ? [item.claim.url] : [],
        ),
      ),
    [items],
  );
  const selected = items.find(
    (item) => item.category === "Claims" && item.id === claimId,
  );
  const results =
    claimId !== null
      ? items.filter(
          (item) => "claims" in item && item.claims.includes(claimId),
        )
      : matches.filter(
          (item) => category === "All" || item.category === category,
        );
  const detail = claimId !== null;
  useEffect(() => {
    // The router restores scroll by history entry. Restore the corresponding
    // keyboard target too, including when tracing a chain of related claims.
    const id = lastLink.current.get(key);
    const target = id && document.getElementById(id);
    if (target) target.focus();
    else if (claimId !== null) heading.current?.focus({ preventScroll: true });
  }, [claimId, key]);
  useEffect(() => {
    if (limit > pageSize)
      list.current?.querySelectorAll("article")[limit - pageSize]?.focus();
  }, [limit]);

  function choose(name: Category) {
    setCategory(name);
    setLimit(pageSize);
    input.current?.scrollIntoView({ block: "nearest" });
  }

  function clearSearch() {
    setQuery("");
    setLimit(pageSize);
    input.current?.focus();
  }

  return (
    <PublicPage>
      <div
        className="relative mx-auto max-w-5xl px-5 py-10 wrap-anywhere mobile:py-6"
        onFocusCapture={(event) => {
          if (event.target.id) lastLink.current.set(key, event.target.id);
        }}
      >
        {detail ? (
          <div className="mx-auto max-w-[48rem]">
            <Link to="/evidence" className={linkStyle}>
              <ArrowLeft /> Evidence index
            </Link>
            <h1 ref={heading} className="outline-none" tabIndex={-1}>
              {selected?.id ?? "Claim not found"}
            </h1>
            {selected ? (
              <>
                <p className="text-sm text-secondary-foreground">
                  Independent scientific review is pending.{" "}
                  <a className="text-primary underline" href="/science">
                    Read our standards
                  </a>
                </p>
                <Result item={selected} current={selected.id} />
                <h2 className="mt-8 mb-4">
                  Where this claim is used ({results.length})
                </h2>
                <div className="grid gap-4">
                  {results.map((item) => (
                    <Result
                      key={item.category + item.id}
                      item={item}
                      current={selected.id}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p>Check the claim ID or search the evidence index.</p>
            )}
          </div>
        ) : (
          <>
            <div className="eyebrow">
              <BookOpen /> Immune Routes · {sources.size} sources
            </div>
            <h1 className="text-4xl mobile:text-3xl">
              Scientific evidence index
            </h1>
            <p>
              Search by topic, author or claim ID. Results include individual
              claims and the lessons, diagrams and quizzes that use them.
            </p>
            <a className="text-sm text-primary hover:underline" href="/science">
              Independent scientific review is pending
            </a>
            <div className="relative mt-6 mb-6">
              <Search className="absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={input}
                type="search"
                aria-label="Search evidence"
                placeholder="Search evidence"
                className="m-0 h-13 px-12 [&::-webkit-search-cancel-button]:hidden"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLimit(pageSize);
                }}
              />
              {query && (
                <Button
                  className="absolute top-1/2 right-2 -translate-y-1/2"
                  variant="icon"
                  aria-label="Clear search"
                  onClick={clearSearch}
                >
                  <X />
                </Button>
              )}
            </div>
            <div className="grid items-start gap-4 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-7">
              <label className="flex items-center gap-3 text-sm text-secondary-foreground md:hidden">
                Show
                <select
                  className="min-w-0 flex-1 rounded-lg border border-solid border-input bg-card p-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  value={category}
                  onChange={(event) => choose(event.target.value as Category)}
                >
                  {[...counts].map(([name, count]) => (
                    <option key={name} value={name}>
                      {name} ({count})
                    </option>
                  ))}
                </select>
              </label>
              <fieldset
                aria-label="Filter results"
                className="hidden flex-col gap-1.5 md:sticky md:top-4 md:flex"
              >
                {[...counts].map(([name, count]) => (
                  <Button
                    variant="tab"
                    className="justify-between gap-2 px-3 py-2.5 text-left"
                    key={name}
                    aria-pressed={name === category}
                    onClick={() => choose(name)}
                  >
                    {name}{" "}
                    <span className="text-caption tabular-nums">{count}</span>
                  </Button>
                ))}
              </fieldset>
              <div className="min-w-0">
                <output
                  className="mb-3 block text-sm text-secondary-foreground"
                  aria-atomic="true"
                >
                  {results.length} {results.length === 1 ? "result" : "results"}
                </output>
                <div className="grid gap-4" ref={list}>
                  {results.slice(0, limit).map((item) => (
                    <Result key={item.category + item.id} item={item} />
                  ))}
                  {!results.length && (
                    <Card className="items-start p-5">
                      <h2>No matches</h2>
                      <p>Try a shorter term or choose another category.</p>
                      <Button
                        variant="link"
                        onClick={() => {
                          choose("All");
                          clearSearch();
                        }}
                      >
                        Reset search
                      </Button>
                    </Card>
                  )}
                </div>
                {limit < results.length && (
                  <Button
                    variant="outline"
                    className="mt-5"
                    onClick={() => setLimit(limit + pageSize)}
                  >
                    Show more results
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
        <p className="mt-7 border-t pt-5 text-sm">
          {detail && "Independent scientific review is pending. "}Drawings are
          schematic.{" "}
          <a className="text-primary underline" href="/science">
            Scientific standards
          </a>{" "}
          ·{" "}
          <a className="text-primary underline" href="/contact#corrections">
            Report a correction
          </a>
        </p>
      </div>
    </PublicPage>
  );
}

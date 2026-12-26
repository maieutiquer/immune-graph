import { claims, entries, normalizeLabel } from "@repo/knowledge-base";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Compass,
  CornerUpLeft,
  ExternalLink,
  Info,
  Library,
  List,
  MapPin,
  Menu,
  Microscope,
  RotateCcw,
  Route as RouteIcon,
  Search,
  Share2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  useFetcher,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";

import { Account } from "../Account";
import { isRecord } from "../account-data.ts";
import { Canvas } from "../Canvas";
import { Cast } from "../Cast";
import { requiredItem } from "../catalog";
import { Dialog, Share, Topics } from "../Controls";
import {
  answers,
  type AtlasState,
  defaultScene,
  journeyStep,
  linkState,
  readState,
  steps,
} from "../journey";
import { hostedOrigin } from "../origin.server";
import { readQuizAnswer } from "../quiz.server";
import type { Route } from "./+types/home";

export function loader() {
  return {
    entries,
    claims,
    accountsEnabled: Boolean(process.env.DATABASE_URL),
  };
}
// Atlas content is immutable within a build. Panning and navigating never need a refetch.
export function shouldRevalidate() {
  return false;
}

export async function action({ request }: Route.ActionArgs) {
  // React Router compares hosts. Require the exact HTTPS origin as well.
  const origin = hostedOrigin(process.env.APP_ENV);
  if (origin && request.headers.get("Origin") !== origin)
    throw new Response("Bad Request", { status: 400 });
  if (
    request.method !== "POST" ||
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
      "application/x-www-form-urlencoded"
  )
    return { correct: false, text: "Use the quiz form to submit an answer." };
  const answer = await readQuizAnswer(request);
  if (answer === "1")
    return {
      correct: true,
      text: requiredItem(entries, "comparison").description,
    };
  if (answer === "0")
    return {
      correct: false,
      text: "Compare the folded protein with the fragment shown on MHC II. Do both receptors bind the intact protein?",
    };
  if (answer === "2")
    return {
      correct: false,
      text: "Look at the B-cell surface again. What holds the peptide in place for the helper T cell?",
    };
  return { correct: false, text: "Choose an answer before checking." };
}

export async function clientAction({
  request,
  serverAction,
}: Route.ClientActionArgs) {
  try {
    return await serverAction();
  } catch (error) {
    if (request.signal.aborted) throw error;
    return {
      correct: null,
      text: "We couldn’t check your answer. Please try again.",
    };
  }
}

type Panel =
  | "account"
  | "journeys"
  | "library"
  | "search"
  | "share"
  | "help"
  | "menu"
  | null;

const related: Record<string, string[]> = {
  bcell: ["bcr", "capture", "processing"],
  tcell: ["tcr", "recognition", "priming"],
  antigen: ["capture", "peptide"],
  recognition: ["tcr", "mhc", "comparison"],
  processing: ["peptide", "mhc", "recognition"],
  capture: ["bcr", "processing"],
  location: ["priming", "recognition"],
  comparison: ["capture", "recognition"],
  priming: ["location", "tcell"],
  bcr: ["capture", "antigen"],
  mhc: ["peptide", "recognition"],
  peptide: ["processing", "mhc"],
  tcr: ["tcell", "recognition"],
};
function Quiz({ restart }: { restart: () => void }) {
  const fetcher = useFetcher<typeof clientAction>();
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState("");
  const result =
    submitted === answer && fetcher.state === "idle" && fetcher.data;
  return (
    <fetcher.Form method="post" onSubmit={() => setSubmitted(answer)}>
      <fieldset disabled={fetcher.state !== "idle"}>
        <legend>What does each cell recognise?</legend>
        {answers.map((option, i) => (
          <label className="option" key={option}>
            <input
              type="radio"
              name="answer"
              value={i}
              checked={answer === String(i)}
              onChange={() => setAnswer(String(i))}
            />
            {option}
          </label>
        ))}
      </fieldset>
      {result && (
        <output className="result">
          {result.correct !== null && (
            <strong>{result.correct ? "Correct! " : "Try again "}</strong>
          )}
          {result.text}
        </output>
      )}
      {result && result.correct ? (
        <button className="primary" type="button" onClick={restart}>
          <RotateCcw />
          Restart journey
        </button>
      ) : (
        <button
          className="primary"
          disabled={!answer || fetcher.state !== "idle"}
        >
          {result && result.correct === null ? "Retry" : "Check answer"}
          <ArrowRight />
        </button>
      )}
    </fetcher.Form>
  );
}

export default function Atlas({ loaderData }: Route.ComponentProps) {
  const { entries: catalog, claims: evidence } = loaderData;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const historyState: unknown = location.state;
  const state = readState(params, catalog);
  const { step, view, topic } = state;
  const current = journeyStep(step);
  const [panel, setPanel] = useState<Panel>(() =>
    loaderData.accountsEnabled && params.has("error") && !state.evidence
      ? "account"
      : null,
  );
  const [filter, setFilter] = useState("");
  const [commentary, setCommentary] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const show = (next: Panel) => {
    setFilter("");
    setPanel(next);
  };
  const change = (next: Partial<AtlasState>, replace = false) => {
    show(null);
    const target = linkState({ ...state, evidence: false, ...next });
    if (target.toString() !== params.toString())
      setParams(target, {
        preventScrollReset: true,
        replace,
        state: { openedEvidence: next.evidence },
      });
    if (!next.evidence && !state.evidence && (next.step || next.view))
      window.scrollTo(0, 0);
  };
  const go = (n: number) => {
    setExpanded(false);
    change({
      step: n,
      scene: defaultScene(n),
      view: journeyStep(n).view,
      topic: "",
    });
  };
  const inspect = (id: string) => {
    setExpanded(false);
    change({ topic: id });
  };
  const selected = catalog[topic];
  const anatomy = ["location", "priming"].includes(topic);
  const targetScene = ["capture", "antigen", "bcr"].includes(topic)
    ? 2
    : ["processing", "peptide", "mhc"].includes(topic)
      ? 3
      : 4;
  const sceneVisible = anatomy
    ? view === "anatomy"
    : view === "mechanism" && state.scene === targetScene;
  const ids = selected ? requiredItem(related, topic) : current.items;
  const alternateView =
    view !== current.view ||
    (view === "mechanism" && state.scene !== defaultScene(step));
  const contextTopic =
    view === "anatomy"
      ? "location"
      : view === "network"
        ? "comparison"
        : state.scene === 2
          ? "capture"
          : state.scene === 3
            ? "processing"
            : "recognition";
  const refs = [
    ...new Set(
      (selected
        ? [topic]
        : [
            ...current.concepts,
            ...current.items,
            ...(view === "network"
              ? ["capture", "processing", "recognition"]
              : []),
            contextTopic,
          ]
      ).flatMap((id) => requiredItem(catalog, id).claims),
    ),
  ];
  const last = step === steps.length;
  const query = normalizeLabel(filter);
  const matching = Object.entries(catalog)
    .filter(([, entry]) =>
      [entry.title, entry.kind, ...entry.aliases].some((s) =>
        normalizeLabel(s).includes(query),
      ),
    )
    .map(([id]) => id);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [step, topic, view]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (state.evidence || panel) return;
      if (e.key === "Escape") setExpanded(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show("search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [state.evidence, panel]);
  const viewEvidence = (
    <button className="evidence" onClick={() => change({ evidence: true })}>
      <BookOpen />
      View evidence
      <ChevronRight />
    </button>
  );
  const menu = (
    <>
      <button
        className="active"
        onClick={() => {
          setExpanded(false);
          change({ view: "network", topic: "" });
        }}
      >
        <Compass />
        Explore
      </button>
      <button onClick={() => show("journeys")}>
        <RouteIcon />
        Journeys
      </button>
      <button onClick={() => show("library")}>
        <Library />
        Library
      </button>
    </>
  );
  return (
    <>
      <header>
        <a className="brand" href="/">
          <img src="/mark.svg" alt="" width="34" height="34" />
          Immune Routes
        </a>
        <nav>{menu}</nav>
        <div className="tools">
          <div className="search-control">
            <button
              className="search"
              aria-label="Search atlas..."
              aria-keyshortcuts="Meta+k Control+k"
              onClick={() => show("search")}
            >
              <Search />
              <span>Search atlas...</span>
            </button>
            <kbd aria-hidden="true">⌘ K</kbd>
          </div>
          <button
            className="share"
            aria-label="Share"
            onClick={() => show("share")}
          >
            <Share2 />
            <span>Share</span>
          </button>
          <button
            className="square help"
            aria-label="Help and about"
            onClick={() => show("help")}
          >
            <CircleHelp />
          </button>
          <Account
            enabled={loaderData.accountsEnabled}
            callbackError={params.has("error")}
            open={panel === "account"}
            show={() => show("account")}
            close={() => show(null)}
            state={state}
            catalog={catalog}
            resume={(saved) => {
              setExpanded(false);
              change(saved);
            }}
          />
          <button
            className="square hamburger"
            aria-label="Menu"
            onClick={() => show("menu")}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main className={expanded ? "expanded" : ""}>
        <Canvas
          state={state}
          change={change}
          expanded={expanded}
          toggle={() => setExpanded(!expanded)}
        />
        {!expanded && (
          <aside aria-label="Guided journey">
            <div className="journey-head">
              <div className="between">
                <span className="eyebrow">
                  <RouteIcon />
                  Guided journey
                </span>
                <button
                  className="square list"
                  title="All steps"
                  aria-label="All steps"
                  onClick={() => show("journeys")}
                >
                  <List />
                </button>
              </div>
              <h1>Linked recognition</h1>
              <div className="progress">
                {steps.map(({ title }, i) => (
                  <button
                    title={title}
                    key={title}
                    className={step > i ? "filled" : ""}
                    aria-label={"Step " + (i + 1) + ": " + title}
                    aria-current={step === i + 1 ? "step" : undefined}
                    onClick={() => go(i + 1)}
                  />
                ))}
                <span>Step {step} of 5</span>
              </div>
            </div>
            <div ref={body} className="body">
              {selected && <span className="eyebrow">{selected.kind}</span>}
              {!selected && alternateView && !last && (
                <button className="subaction" onClick={() => go(step)}>
                  <CornerUpLeft />
                  Return to step {step}
                </button>
              )}
              <div className="step-heading">
                <h2 aria-live="polite">{selected?.title || current.title}</h2>
                {!selected && !alternateView && current.concepts[0] && (
                  <Cast
                    concept={current.concepts[0]}
                    enabled={commentary}
                    toggle={() => setCommentary(!commentary)}
                  />
                )}
              </div>
              {last && !selected ? (
                <>
                  <Quiz restart={() => go(1)} />
                  {viewEvidence}
                </>
              ) : (
                <>
                  {alternateView && !selected && (
                    <h3 className="context-heading">
                      {requiredItem(catalog, contextTopic).title}
                    </h3>
                  )}
                  <p>
                    {selected?.description ||
                      (alternateView
                        ? requiredItem(catalog, contextTopic).description
                        : step === 1
                          ? "How do a B cell and a helper T cell work together? Follow one protein to find out."
                          : step === 4
                            ? requiredItem(catalog, "comparison").description
                            : requiredItem(catalog, current.concepts[0])
                                .description)}
                  </p>
                  {selected && !sceneVisible && (
                    <button
                      className="subaction"
                      onClick={() =>
                        change(
                          anatomy
                            ? { view: "anatomy" }
                            : { view: "mechanism", scene: targetScene },
                        )
                      }
                    >
                      {anatomy ? (
                        <>
                          <MapPin />
                          See anatomy
                        </>
                      ) : (
                        <>
                          <Microscope />
                          See mechanism
                        </>
                      )}
                      <ArrowRight />
                    </button>
                  )}
                  <div className="between topic-heading">
                    <h3>
                      {selected
                        ? "Related concepts"
                        : step === 1 && view === "network"
                          ? "In this view"
                          : "Explore further"}
                    </h3>
                    {viewEvidence}
                  </div>
                  <Topics ids={ids} catalog={catalog} select={inspect} />
                </>
              )}
            </div>
            <div className="footer">
              {selected ? (
                <button className="primary" onClick={() => go(step)}>
                  <CornerUpLeft />
                  Resume journey
                </button>
              ) : (
                <>
                  {step > 1 && (
                    <button
                      className="back"
                      aria-label="Previous step"
                      onClick={() => go(step - 1)}
                    >
                      <ArrowLeft />
                      {last ? "Previous step" : ""}
                    </button>
                  )}
                  {!last && (
                    <button className="primary" onClick={() => go(step + 1)}>
                      Next step
                      <ArrowRight />
                    </button>
                  )}
                </>
              )}
            </div>
          </aside>
        )}
      </main>
      {state.evidence && (
        <Dialog
          title="Evidence"
          close={() =>
            isRecord(historyState) && historyState.openedEvidence === true
              ? void navigate(-1)
              : change({ evidence: false }, true)
          }
        >
          <p>Source passages checked. Independent scientific review pending.</p>
          {refs.map((id) => {
            const c = requiredItem(evidence, id);
            return (
              <article key={id}>
                <div className="eyebrow">{id}</div>
                <strong>{c.text}</strong>
                <a href={c.url} target="_blank" rel="noreferrer">
                  {c.source} <ExternalLink />
                </a>
                <small>{c.locator}</small>
                <p>{c.limit}</p>
              </article>
            );
          })}
        </Dialog>
      )}
      {panel && panel !== "account" && (
        <Dialog
          key={panel}
          title={
            {
              search: "Search atlas",
              share: "Share this view",
              help: "About Immune Routes",
              library: "Atlas library",
              journeys: "Guided journeys",
              menu: "Menu",
            }[panel]
          }
          close={() => show(null)}
        >
          {panel === "share" && <Share state={state} />}
          {panel === "menu" && (
            <div className="mobile-menu">
              {menu}
              <button onClick={() => show("help")}>
                <CircleHelp />
                Help and about
              </button>
            </div>
          )}
          {(panel === "search" || panel === "library") && (
            <>
              <input
                type="search"
                aria-label="Search terms"
                placeholder="Search cells, molecules, interactions..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              {matching.length ? (
                <Topics ids={matching} catalog={catalog} select={inspect} />
              ) : (
                <p>No results. Try “B cell” or “MHC”.</p>
              )}
            </>
          )}
          {panel === "journeys" && (
            <>
              <h3>Linked recognition · 5 steps</h3>
              {steps.map((s, i) => (
                <button
                  className="step-link"
                  key={s.title}
                  onClick={() => go(i + 1)}
                >
                  <span>{i + 1}</span>
                  {s.title}
                  {i + 1 === step ? <CircleCheck /> : <ChevronRight />}
                </button>
              ))}
            </>
          )}
          {panel === "help" && (
            <>
              <div className="eyebrow">
                <Info />
                Educational prototype
              </div>
              <p>
                Explore one example of a T-dependent response to a protein in a
                lymph node. Independent scientific review is pending.
              </p>
              <p>
                Select any cell, label or connection for details. Use View
                evidence for sources. The library lists every concept in text.
                Use Tab and Enter to explore with a keyboard.
              </p>
              <p>
                Network arrows describe relationships. They don’t show movement,
                timing or physical distances. Colours and receptor counts are
                illustrative. Anatomy shows the meeting place and Mechanism
                shows molecular contacts.
              </p>
              <button className="primary" onClick={() => show("library")}>
                Open library
                <ArrowRight />
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

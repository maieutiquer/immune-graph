import { claims, entries, type Entry, studies } from "@repo/knowledge-base";
import { mechanismClaims } from "@repo/knowledge-base/mechanisms";
import { normalizeLabel } from "@repo/knowledge-base/model";
import { networkClaims } from "@repo/knowledge-base/network";
import { siteClaims } from "@repo/knowledge-base/sites";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Compass,
  CornerUpLeft,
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
  Trophy,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  useFetcher,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";

import { useAccount } from "../Account";
import { isRecord } from "../account-data.ts";
import { BookIcon } from "../AtlasBook";
import { Directory } from "../AtlasMap";
import { Canvas } from "../Canvas";
import { AtlasAside, Cast } from "../Cast";
import { relatedTopics, requiredItem } from "../catalog";
import { Dialog, Share, Topics } from "../Controls";
import { DiagramDialog, type Sheet, Sources } from "../DiagramDialog";
import { isLinked, visualFor } from "../explore";
import { features } from "../features.server";
import { layout } from "../graph-layout.server";
import {
  answers,
  type AtlasState,
  defaultScene,
  journeyStep,
  linkState,
  readState,
  steps,
  type Study,
} from "../journey";
import { panelLines, searchAside } from "../margins";
import { hostedOrigin } from "../origin.server";
import { readQuizAnswer } from "../quiz.server";
import { Example, Review, StudyList, StudyMap } from "../Studies";
import type { Route } from "./+types/home";

export function loader() {
  return {
    entries,
    claims: { ...claims, ...networkClaims, ...siteClaims, ...mechanismClaims },
    layout,
    studies: studies.map(({ quiz, ...study }) => ({
      ...study,
      quiz: { prompt: quiz.prompt, options: quiz.options },
    })),
    features,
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
  if (answer?.includes("/")) {
    const study = studies.find((item) => answer.startsWith(item.id + "/"));
    if (
      !study ||
      !study.quiz.options.some((_, i) => answer === study.id + "/" + i)
    )
      return { correct: false, text: "Choose an answer before checking." };
    const entry = requiredItem(entries, study.quiz.topic);
    const correct = answer === study.id + "/" + study.quiz.answer;
    return {
      correct,
      review: correct ? study.quiz.topic : undefined,
      text: correct
        ? entry.description
        : "Revisit “" + entry.title + "” and try another answer.",
    };
  }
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
  | "steps"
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
function Quiz({
  catalog,
  restart,
  study,
}: {
  catalog: Record<string, Entry>;
  restart: () => void;
  study: Study | undefined;
}) {
  const fetcher = useFetcher<typeof clientAction>();
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState("");
  const result =
    submitted === answer && fetcher.state === "idle" && fetcher.data;
  return (
    <>
      <fetcher.Form method="post" onSubmit={() => setSubmitted(answer)}>
        <fieldset disabled={fetcher.state !== "idle"}>
          <legend>
            {study?.quiz.prompt ?? "What does each cell recognise?"}
          </legend>
          {(study?.quiz.options ?? answers).map((option, i) => (
            <label className="option" key={option}>
              <input
                type="radio"
                name="answer"
                value={study ? study.id + "/" + i : i}
                checked={answer === String(i)}
                onChange={() => setAnswer(String(i))}
              />
              {option}
            </label>
          ))}
        </fieldset>
        {result && (
          <output className="result">
            {result.correct && (
              <span className="award" aria-hidden="true">
                <Trophy />
              </span>
            )}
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
      {result && result.correct && (
        <Review
          study={study}
          catalog={catalog}
          answer={"review" in result ? result.review : undefined}
          quiz
        />
      )}
    </>
  );
}

export default function Atlas({ loaderData }: Route.ComponentProps) {
  const { entries: catalog, claims: evidence, studies: routes } = loaderData;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const historyState: unknown = location.state;
  const state = readState(params, catalog, routes);
  const { step, view, topic } = state;
  const study = routes.find((route) => route.id === state.journey);
  const studyTopic = study?.topics[step - 1];
  const overview = topic
    ? routes.find((route) => route.topics.includes(topic))
    : study;
  const titles = study
    ? [
        ...study.topics.map((id) => requiredItem(catalog, id).title),
        "Check your understanding",
      ]
    : steps.map((item) => item.title);
  const last = step === titles.length;
  const current = study ? undefined : journeyStep(step);
  const [panel, setPanel] = useState<Panel>(() =>
    loaderData.accountsEnabled && params.has("error") && !state.evidence
      ? "account"
      : null,
  );
  const [filter, setFilter] = useState("");
  const [scriptIndex, setScriptIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [highlight, hover] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const canvasExpanded = expanded;
  const body = useRef<HTMLDivElement>(null);
  const show = (next: Panel) => {
    setFilter("");
    setPanel(next);
  };
  const change = (next: Partial<AtlasState>, replace = false) => {
    show(null);
    setSheet(null);
    hover("");
    const target = linkState({ ...state, evidence: false, ...next });
    if (target.toString() !== params.toString())
      setParams(target, {
        preventScrollReset: true,
        replace,
        state: { openedEvidence: next.evidence },
      });
    if (
      !next.evidence &&
      !state.evidence &&
      (next.step || next.view || next.topic)
    )
      window.scrollTo(0, 0);
  };
  const {
    controls,
    commentary: voice,
    commentaryError,
  } = useAccount({
    enabled: loaderData.accountsEnabled,
    commentaryAvailable: loaderData.features.commentary,
    callbackError: params.has("error"),
    open: panel === "account",
    show: () => show("account"),
    close: () => show(null),
    state,
    catalog,
    studies: routes,
    resume: (saved) => {
      setExpanded(false);
      change({
        ...saved,
        journey: saved.journey,
        site: saved.site,
        map: saved.map,
      });
    },
  });
  const commentary = voice?.enabled ?? false;
  const go = (n: number, route: Study | null | undefined = study) => {
    setExpanded(false);
    change({
      journey: route?.id,
      step: n,
      scene: defaultScene(n),
      view: route
        ? route === study && !topic
          ? view
          : "network"
        : journeyStep(n).view,
      map: undefined,
      site: undefined,
      topic: "",
    });
  };
  const focus = topic || studyTopic;
  const sceneTopic = focus || "";
  const visual = visualFor(state, sceneTopic);
  const all = state.map === "all";
  const openMap = () => {
    setExpanded(false);
    change({ view: "network", map: "all", site: undefined, topic: "" });
  };
  const inspect = (id: string, fromCanvas = false) => {
    setExpanded(false);
    const keepSite =
      fromCanvas && visual.kind === "site" && visual.place.topics.includes(id);
    const follow =
      visual.kind === "all" ||
      state.map === "focus" ||
      visual.kind === "network" ||
      visual.kind === "site" ||
      visual.kind === "mechanism";
    change({
      view: visual.kind === "all" ? "network" : view,
      topic: id,
      site: keepSite ? visual.place.id : undefined,
      map: isLinked(id) && follow ? "focus" : undefined,
    });
  };
  const selectTopic = (id: string) => {
    setExpanded(false);
    // Library routes use a centred neighbourhood for older topics too.
    change({
      view: visual.kind === "all" ? "network" : view,
      topic: id,
      site: undefined,
      map: isLinked(id) ? "focus" : undefined,
    });
  };
  const choose = (mode: "anatomy" | "mechanism", id: string, site?: string) => {
    setExpanded(false);
    change({
      view: mode,
      topic: id === focus ? topic : id,
      map: isLinked(id) ? "focus" : undefined,
      site,
    });
  };
  const mapProps = {
    catalog,
    highlight,
    hover,
    inspect: (id: string) => inspect(id, true),
    showEdge: (index: number) => setSheet(index),
  };
  const selected = catalog[topic];
  const anatomy = ["location", "priming"].includes(topic);
  const targetScene = ["capture", "antigen", "bcr"].includes(topic)
    ? 2
    : ["processing", "peptide", "mhc"].includes(topic)
      ? 3
      : 4;
  const sceneVisible =
    state.map !== "focus" &&
    (anatomy
      ? view === "anatomy"
      : view === "mechanism" && state.scene === targetScene);
  const detail = focus ? requiredItem(catalog, focus) : undefined;
  const ids = focus
    ? relatedTopics(focus, overview?.topics ?? requiredItem(related, focus))
    : (current?.items ?? []);
  const alternateView =
    current &&
    (view !== current.view ||
      (view === "mechanism" && state.scene !== defaultScene(step)));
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
      (focus
        ? [focus]
        : study
          ? study.topics
          : current
            ? [
                ...current.concepts,
                ...current.items,
                ...(view === "network"
                  ? ["capture", "processing", "recognition"]
                  : []),
                contextTopic,
              ]
            : []
      ).flatMap((id) => requiredItem(catalog, id).claims),
    ),
  ];

  const lesson = focus || `${study?.id ?? contextTopic}-${step}`;
  const query = normalizeLabel(filter);
  const matching = Object.entries(catalog)
    .filter(
      ([id, entry]) =>
        [entry.title, entry.kind, ...entry.aliases].some((s) =>
          normalizeLabel(s).includes(query),
        ) ||
        routes.some(
          (route) =>
            route.topics.includes(id) &&
            normalizeLabel(route.title).includes(query),
        ),
    )
    .map(([id]) => id);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [step, topic, view, study]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (state.evidence || panel || sheet !== null) return;
      if (e.key === "Escape") setExpanded(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) show("search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [state.evidence, panel, sheet]);
  const viewEvidence = (
    <button className="evidence" onClick={() => change({ evidence: true })}>
      <BookOpen />
      View evidence
      <ChevronRight />
    </button>
  );
  const menu = (
    <>
      <button className={!study || all ? "active" : ""} onClick={openMap}>
        <Compass />
        Explore
      </button>
      <button
        className={study && !all ? "active" : ""}
        onClick={() => show("journeys")}
      >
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
          {controls}
          <button
            className="square hamburger"
            aria-label="Menu"
            onClick={() => show("menu")}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main className={canvasExpanded ? "expanded" : ""}>
        <Canvas
          {...mapProps}
          quiz={last && !topic}
          visual={visual}
          layout={loaderData.layout}
          focus={sceneTopic}
          mascot={commentary}
          state={state}
          expanded={expanded}
          toggle={() => setExpanded(!expanded)}
          sources={() => setSheet("sources")}
          browse={() =>
            visual.kind === "all" || view === "network"
              ? all
                ? go(step)
                : openMap()
              : setSheet(view)
          }
          switchView={(mode) => {
            if (visual.kind === "all" && mode !== "network") setSheet(mode);
            else change({ view: mode });
          }}
        >
          {overview && !all && !expanded && (
            <StudyMap
              study={overview}
              catalog={catalog}
              active={focus}
              browse={() => show("journeys")}
              select={(id) => {
                if (study === overview) go(overview.topics.indexOf(id) + 1);
                else inspect(id);
              }}
            />
          )}
        </Canvas>
        {all && !canvasExpanded && (
          <Directory {...mapProps} resume={() => go(step)} />
        )}
        {!all && !canvasExpanded && (
          <aside aria-label="Guided journey">
            <div className="journey-head">
              <div className="between">
                <button className="eyebrow" onClick={() => show("journeys")}>
                  <RouteIcon />
                  All {routes.length + 1} journeys <ChevronRight />
                </button>
                <button
                  className="square list"
                  title="All steps"
                  aria-label="All steps"
                  onClick={() => show("steps")}
                >
                  <List />
                </button>
              </div>
              <h1>{study?.title ?? "Linked recognition"}</h1>
              <div className="progress">
                {titles.map((title, i) => (
                  <button
                    title={title}
                    key={title}
                    className={step > i ? "filled" : ""}
                    aria-label={"Step " + (i + 1) + ": " + title}
                    aria-current={step === i + 1 ? "step" : undefined}
                    onClick={() => go(i + 1)}
                  />
                ))}
                <span>
                  Step {step} of {titles.length}
                </span>
              </div>
            </div>
            <div ref={body} className="body">
              {detail && <span className="eyebrow">{detail.kind}</span>}
              {!selected && alternateView && !last && (
                <button className="subaction" onClick={() => go(step)}>
                  <CornerUpLeft />
                  Return to step {step}
                </button>
              )}
              <div className="step-heading">
                <h2 aria-live="polite">
                  <span key={lesson}>{detail?.title || titles[step - 1]}</span>
                </h2>
                {voice &&
                  (focus ? (
                    <AtlasAside topic={focus} {...voice} />
                  ) : last ? (
                    <AtlasAside quiz={study?.id ?? "linked"} {...voice} />
                  ) : !alternateView && current?.speaker ? (
                    <Cast
                      key={location.key}
                      speaker={current.speaker}
                      scriptIndex={scriptIndex}
                      setScriptIndex={setScriptIndex}
                      {...voice}
                    />
                  ) : (
                    <AtlasAside topic={contextTopic} {...voice} />
                  ))}
              </div>
              {commentaryError && panel !== "account" && (
                <p role="alert">{commentaryError}</p>
              )}
              {last && !selected ? (
                <>
                  <Quiz
                    key={study?.id}
                    study={study}
                    catalog={catalog}
                    restart={() => go(1)}
                  />
                  {viewEvidence}
                  <button
                    className="subaction browse-all"
                    onClick={() => show("journeys")}
                  >
                    <RouteIcon /> Choose another journey <ArrowRight />
                  </button>
                </>
              ) : (
                <>
                  {alternateView && !selected && (
                    <h3 className="context-heading">
                      {requiredItem(catalog, contextTopic).title}
                    </h3>
                  )}
                  <p key={lesson}>
                    {detail?.description ||
                      (alternateView
                        ? requiredItem(catalog, contextTopic).description
                        : step === 1
                          ? "How do a B cell and a helper T cell work together? Follow one protein to find out."
                          : step === 4
                            ? requiredItem(catalog, "comparison").description
                            : requiredItem(catalog, current!.concepts[0])
                                .description)}
                  </p>
                  {overview && focus && (
                    <div className="study">
                      <Example
                        id={focus}
                        catalog={catalog}
                        inspecting={!!topic}
                      />
                    </div>
                  )}
                  {selected && overview && overview !== study && (
                    <button
                      className="subaction"
                      onClick={() =>
                        go(overview.topics.indexOf(topic) + 1, overview)
                      }
                    >
                      <RouteIcon /> Join {overview.title} <ArrowRight />
                    </button>
                  )}
                  {selected && !overview && !sceneVisible && (
                    <button
                      className="subaction"
                      onClick={() =>
                        change(
                          anatomy
                            ? {
                                view: "anatomy",
                                map: undefined,
                                site: undefined,
                              }
                            : {
                                view: "mechanism",
                                scene: targetScene,
                                map: undefined,
                                site: undefined,
                              },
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
                      {detail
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
      {sheet !== null && !state.evidence && (
        <DiagramDialog
          sheet={sheet}
          mascot={commentary}
          close={() => setSheet(null)}
          visual={visual}
          catalog={catalog}
          refs={refs}
          evidence={evidence}
          inspect={mapProps.inspect}
          focus={sceneTopic}
          pick={choose}
        />
      )}
      {state.evidence && (
        <Dialog
          title="Evidence"
          mascot={commentary}
          close={() =>
            isRecord(historyState) && historyState.openedEvidence === true
              ? void navigate(-1)
              : change({ evidence: false }, true)
          }
        >
          <Sources ids={refs} evidence={evidence} />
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
              steps: study?.title ?? "Linked recognition",
              menu: "Menu",
            }[panel]
          }
          close={() => show(null)}
        >
          {commentary && (
            <div className="book-note">
              <BookIcon />
              <span
                aria-live={
                  panel === "search" || panel === "library"
                    ? "polite"
                    : undefined
                }
              >
                {panel === "search" || panel === "library"
                  ? (searchAside(filter) ?? panelLines[panel])
                  : panelLines[panel]}
              </span>
            </div>
          )}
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
                <Topics ids={matching} catalog={catalog} select={selectTopic} />
              ) : (
                <p>No results. Try “B cell” or “MHC”.</p>
              )}
            </>
          )}
          {panel === "steps" && (
            <>
              {titles.map((title, i) => (
                <button
                  className="step-link"
                  key={title}
                  aria-current={step === i + 1 ? "step" : undefined}
                  onClick={() => go(i + 1)}
                >
                  <span className="step-number">{i + 1}</span>
                  {title}
                  <ChevronRight />
                </button>
              ))}
              <button
                className="subaction browse-all"
                onClick={() => show("journeys")}
              >
                <RouteIcon /> All journeys <ArrowRight />
              </button>
            </>
          )}
          {panel === "journeys" && (
            <StudyList
              studies={routes}
              current={study}
              start={(route) => go(1, route ?? null)}
            />
          )}
          {panel === "help" && (
            <>
              <div className="eyebrow">
                <Info />
                Educational prototype
              </div>
              <p>
                Explore immune organs, innate defence, adaptive immunity and
                immune disorders. Journeys group related topics in reading
                order. Independent scientific review is pending.
              </p>
              <p>
                Choose Explore for the whole network. Select a cell or a topic
                to zoom into its neighbourhood. Switch views to see an example
                location or mechanism. The menu beside the views lets you browse
                other scenes.
              </p>
              <p>
                Lines on the map link related topics. Select a labelled
                connection in the close-up to read the evidence. Positions in
                Network have no anatomical meaning. Colours, sizes, timing and
                counts are illustrative. Use Tab and Enter for controls or
                browse the directory by keyboard.
              </p>
              <p>
                The loops show one example at a time. Playback speed sets the
                reading pace. Select a segment to hold that frame, or use Pause,
                Replay and the speed control. Reduced motion starts each
                sequence paused. Topic tours follow reading order.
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

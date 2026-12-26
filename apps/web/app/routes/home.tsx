import { entries, type Entry, studies } from "@repo/knowledge-base";
import { normalizeLabel } from "@repo/knowledge-base/model";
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
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  useFetcher,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { useAccount } from "../Account";
import { isRecord } from "../account-data.ts";
import { BookIcon } from "../AtlasBook";
import { Directory } from "../AtlasMap";
import { Canvas } from "../Canvas";
import { AtlasAside, Cast } from "../Cast";
import { relatedTopics, requiredItem } from "../catalog";
import { Dialog, SearchStatus, Share, SkipLink, Topics } from "../Controls";
import { DiagramDialog, type Sheet, Sources } from "../DiagramDialog";
import {
  journeyPath,
  learningResource,
  pageMeta,
  publicOrigin,
} from "../discovery";
import { allClaims } from "../evidence.server";
import { isLinked, visualFor } from "../explore";
import { features } from "../features.server";
import { layout } from "../graph-layout.server";
import {
  answers,
  type AtlasState,
  defaultScene,
  journeyStep,
  linkedPrompt,
  linkState,
  readState,
  steps,
  type Study,
} from "../journey";
import { checkpoint, discovery, revisions } from "../learning";
import { ContinueReading } from "../LearningStatus";
import { panelLines, searchAside } from "../margins";
import { NoticeLinks } from "../Notices";
import { hostedOrigin } from "../origin.server";
import { gradeQuiz, readQuizAnswer } from "../quiz.server";
import { Example, Review, StudyList, StudyMap } from "../Studies";
import { useUsage } from "../Usage";
import type { Route } from "./+types/home";

export function meta({ loaderData, location }: Route.MetaArgs) {
  if (!loaderData) return [];
  const id = new URLSearchParams(location.search).get("journey");
  const study = loaderData.studies.find((item) => item.id === id);
  if (study)
    return pageMeta(
      journeyPath(study.id),
      study.title + " · Immune Routes",
      study.question +
        " Explore the evidence and test your understanding with a quiz.",
      learningResource(study.topics, loaderData.entries),
    );
  return [
    ...pageMeta(
      "/",
      "Immune Routes — Interactive immunology atlas",
      "Explore innate and adaptive immunity, from barrier defences to immune memory and disease. Follow guided journeys, check your understanding and inspect the evidence.",
      learningResource(
        [...new Set(steps.flatMap((step) => step.items))],
        loaderData.entries,
      ),
    ),
    ...(loaderData.verifyBing
      ? [{ name: "msvalidate.01", content: "7B5289C14F78632859C8F0DEDF694559" }]
      : []),
  ];
}

export function loader({ request }: Route.LoaderArgs) {
  return {
    verifyBing:
      process.env.APP_ENV === "production" &&
      new URL(request.url).host === new URL(publicOrigin).host,
    entries,
    claims: allClaims,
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
    return {
      correct: false,
      text: "Use the quiz form to submit an answer.",
    } as const;
  return gradeQuiz(await readQuizAnswer(request));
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

type Destination = "reading" | "atlas";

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
  visit,
  restart,
  study,
  startNext,
  finish,
}: {
  catalog: Record<string, Entry>;
  visit: ReturnType<typeof useUsage>["visit"];
  restart: () => void;
  startNext: (id: string) => void;
  finish?: ReactNode;
  study: Study | undefined;
}) {
  const fetcher = useFetcher<typeof clientAction>();
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState<{
    answer: string;
    previous: typeof fetcher.data;
    keyboard: boolean;
  } | null>(null);
  const feedback = useRef<HTMLOutputElement>(null);
  const keyboardSubmitter = useRef<Element | null>(null);
  const pendingVisit = useRef<typeof visit>(null);
  // Register before the disabled submit button paints. Keyboard users can
  // move focus immediately, before a passive effect has a chance to run.
  useLayoutEffect(() => {
    if (fetcher.state === "idle" || !submitted?.keyboard) return;
    // If the reader moves on, switch to a polite status before the reply
    // arrives. Never pull focus back from another control.
    function moved(event: FocusEvent) {
      if (event.target === keyboardSubmitter.current) return;
      keyboardSubmitter.current = null;
      setSubmitted((current) => current && { ...current, keyboard: false });
    }
    document.addEventListener("focusin", moved);
    return () => document.removeEventListener("focusin", moved);
  }, [fetcher.state, submitted?.keyboard]);
  useEffect(() => {
    if (fetcher.state !== "idle") return;
    if (
      visit &&
      pendingVisit.current === visit &&
      fetcher.data?.correct != null
    )
      visit("quiz_submitted");
    // A fast response may keep the button focused. Disabling it while
    // waiting can also move focus to the body. Respect a move elsewhere.
    const submitter = keyboardSubmitter.current;
    if (
      submitter &&
      (document.activeElement === document.body ||
        document.activeElement === submitter)
    )
      feedback.current?.focus();
    keyboardSubmitter.current = null;
    pendingVisit.current = null;
  }, [fetcher.data, fetcher.state, visit]);
  // The fetcher retains its last response until the next request finishes.
  // Never announce it as feedback for a newly submitted answer.
  const result =
    submitted?.answer === answer &&
    submitted.previous !== fetcher.data &&
    fetcher.state === "idle" &&
    fetcher.data;
  return (
    <>
      <fetcher.Form
        method="post"
        onSubmit={(event) => {
          keyboardSubmitter.current =
            event.currentTarget.querySelector(":focus-visible");
          pendingVisit.current = visit;
          setSubmitted({
            answer,
            previous: fetcher.data,
            keyboard: !!keyboardSubmitter.current,
          });
        }}
      >
        <fieldset disabled={fetcher.state !== "idle"}>
          <legend>{study?.quiz.prompt ?? linkedPrompt}</legend>
          {(study?.quiz.options ?? answers).map((option, i) => (
            <label
              className="option clear-both mb-2 flex cursor-pointer gap-2 rounded-lg border p-3 text-sm has-checked:border-primary has-checked:bg-selected"
              key={option}
            >
              <input
                type="radio"
                className="mx-0 my-1 self-start accent-primary"
                name="answer"
                value={study ? study.id + "/" + i : i}
                checked={answer === String(i)}
                onChange={() => {
                  setSubmitted(null);
                  setAnswer(String(i));
                }}
              />
              {option}
            </label>
          ))}
        </fieldset>
        <output
          ref={feedback}
          aria-live={submitted?.keyboard ? "off" : "polite"}
          tabIndex={-1}
          className={
            result
              ? "result my-3.5 block text-sm [&>strong]:text-primary"
              : "sr-only"
          }
        >
          {result && (
            <>
              {result.correct && (
                <span className="award" aria-hidden="true">
                  <Trophy />
                </span>
              )}
              {result.correct !== null && (
                <strong>{result.correct ? "Correct! " : "Try again "}</strong>
              )}
              {result.text}
            </>
          )}
        </output>
        {(!result || !result.correct) && (
          <Button disabled={!answer || fetcher.state !== "idle"}>
            {result && result.correct === null ? "Retry" : "Check answer"}
            <ArrowRight />
          </Button>
        )}
      </fetcher.Form>
      {result && result.correct && (
        <>
          <div className="mb-3 text-sm text-secondary-foreground">
            <h3 className="mb-1 text-primary">Takeaway</h3>
            {result.summary}
          </div>
          {finish}
          <Button
            variant="row"
            className="mt-3"
            onClick={() => startNext(result.next.id)}
          >
            <span>
              <strong className="block text-primary">
                Next · {result.next.title}
              </strong>
              {result.next.question}
            </span>
            <ArrowRight data-icon="inline-end" />
          </Button>
          <div className="flex flex-wrap gap-x-4">
            <Review
              study={study}
              catalog={catalog}
              answer={result.review}
              quiz
            />
            <Button type="button" variant="action" onClick={restart}>
              <RotateCcw />
              Restart journey
            </Button>
          </div>
        </>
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
  const [scope, setScope] = useState<"All" | "Unvisited" | "New & updated">(
    "All",
  );
  const [filter, setFilter] = useState("");
  const [scriptIndex, setScriptIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [highlight, hover] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const all = state.map === "all";
  const canvasExpanded = expanded;
  const body = useRef<HTMLDivElement>(null);
  const [announceHeading, setAnnounceHeading] = useState(true);
  const pendingFocus = useRef<{ query: string; id: Destination } | null>(null);
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target || target.query !== params.toString()) return;
    pendingFocus.current = null;
    document.getElementById(target.id)?.focus();
  }, [params, panel, sheet, expanded]);
  const { visit, setting } = useUsage(
    loaderData.features.analytics,
    panel === "account",
    last &&
      !topic &&
      !all &&
      sheet === null &&
      !canvasExpanded &&
      !panel &&
      !state.evidence,
  );
  const show = (next: Panel) => {
    setScope("All");
    setFilter("");
    setPanel(next);
  };
  // Only keep the path followed in this tab. The public link still describes
  // a single view and its lesson return point, without personal history.
  const trail: string[] =
    isRecord(historyState) && Array.isArray(historyState.trail)
      ? historyState.trail
          .filter((item): item is string => typeof item === "string")
          .slice(-30)
      : [];
  const previous = trail.at(-1);
  const prior =
    previous !== undefined
      ? readState(new URLSearchParams(previous), catalog, routes)
      : undefined;
  const previousTopic = prior && (prior.topic || study?.topics[prior.step - 1]);
  const change = (
    next: Partial<AtlasState>,
    {
      replace = false,
      destination = "reading",
      path,
    }: { replace?: boolean; destination?: Destination; path?: string[] } = {},
  ) => {
    show(null);
    setSheet(null);
    hover("");
    const target = linkState({ ...state, evidence: false, ...next });
    const query = target.toString();
    const navigating = query !== params.toString();
    // Keyboard selections can replace their own button. Follow them to
    // the requested content. Diagram actors and persistent controls
    // manage their own focus, as do the evidence dialogs.
    const active = document.querySelector(":focus-visible");
    const follow =
      !next.evidence &&
      !state.evidence &&
      !!active &&
      !active.closest(".diagram, .switch, .study-grid");
    // A heading that receives focus is already announced by the reader.
    setAnnounceHeading(!(follow && destination === "reading"));
    pendingFocus.current = follow ? { query, id: destination } : null;
    if (follow && !navigating && !panel && sheet === null && !expanded) {
      pendingFocus.current = null;
      document.getElementById(destination)?.focus();
    }
    if (navigating)
      setParams(target, {
        preventScrollReset: true,
        replace,
        state: {
          openedEvidence: next.evidence,
          trail:
            path ??
            (next.step || next.map === "all"
              ? []
              : next.topic && next.topic !== focus && focus && !all
                ? [
                    ...trail.slice(-29),
                    linkState({ ...state, evidence: false }).toString(),
                  ]
                : trail),
        },
      });
    if (
      !(follow && destination === "reading") &&
      !next.evidence &&
      !state.evidence &&
      (next.step || next.view || next.topic)
    )
      window.scrollTo(0, 0);
  };
  const {
    controls,
    progress,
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
  const { data: learning, record, reader } = progress;
  const journeyId = study?.id ?? "linked";
  const focus = topic || studyTopic;
  // A shared page can mark a topic read but must never replace a checkpoint.
  // A cookie refresh, opt-in or another tab changing accounts must not
  // replay an already displayed topic into a different reader's history.
  const observed = useRef<{
    topic: string | undefined;
    reader: string;
    recorded: boolean;
  } | null>(null);
  const showingReading =
    !all && !canvasExpanded && !state.evidence && !panel && sheet === null;
  useEffect(() => {
    if (!reader) return;
    if (!observed.current || observed.current.topic !== focus)
      observed.current = { topic: focus, reader, recorded: false };
    const visit = observed.current;
    if (!focus || !showingReading || visit.reader !== reader || visit.recorded)
      return;
    const topicId = focus;
    function visible() {
      if (document.hidden || visit.recorded) return;
      visit.recorded = true;
      record({ topic: topicId, revision: revisions[topicId]?.revised ?? 1 });
    }
    visible();
    if (visit.recorded) return;
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [focus, reader, record, showingReading]);
  const go = (
    n: number,
    route: Study | null | undefined = study,
    explicitStep = false,
  ) => {
    visit?.("journey_started");
    setExpanded(false);
    const next = route?.topics[n - 1];
    if (explicitStep || n !== step || route !== study || (!topic && !all)) {
      record({
        journey: route?.id ?? "linked",
        step: n,
        ...(next && { topic: next, revision: revisions[next]?.revised ?? 1 }),
      });
    }
    const keepSite =
      explicitStep &&
      visual.kind === "site" &&
      next &&
      visual.place.topics.includes(next);
    change({
      journey: route?.id,
      step: n,
      scene: defaultScene(n),
      view: route
        ? route === study && (!topic || explicitStep)
          ? view
          : "network"
        : journeyStep(n).view,
      map: undefined,
      site: keepSite ? visual.place.id : undefined,
      topic: "",
    });
  };
  const selectStep = (n: number) => go(n, study, true);
  const resumeStudy = (id: string, n: number) =>
    go(n, routes.find((route) => route.id === id) ?? null, true);
  const sceneTopic = focus || "";
  const visual = visualFor(state, sceneTopic);
  const openMap = () => {
    setExpanded(false);
    change({ view: "network", map: "all", site: undefined, topic: "" });
  };
  const inspect = (id: string, fromCanvas = false) => {
    // Restoring the panel would clip the start of a neighbour's path.
    // Selecting the centre still opens the reading panel.
    const neighbour =
      fromCanvas &&
      sheet === null &&
      visual.kind === "network" &&
      id !== sceneTopic;
    if (!neighbour) setExpanded(false);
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
    change(
      {
        view: mode,
        topic: id === focus ? topic : id,
        map: isLinked(id) ? "focus" : undefined,
        site,
      },
      { destination: "atlas" },
    );
  };
  const mapProps = {
    catalog,
    highlight,
    hover,
    inspect: (id: string) => inspect(id, true),
    showEdge: (index: number) => setSheet(index),
    showRegion: (label: string, ids: string[]) => setSheet({ label, ids }),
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
    .map(([id]) => id)
    .filter((id) => {
      if (!learning || panel !== "library" || scope === "All") return true;
      const status = discovery(id, learning);
      return scope === "Unvisited"
        ? status === "New" || status === "Unvisited"
        : status === "New" || status === "Updated";
    });
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [step, topic, view, study]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (state.evidence || panel || sheet !== null) return;
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        setExpanded(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) show("search");
      }
    }
    // Browser history bypasses change() and does not request heading focus.
    const historyNavigation = () => setAnnounceHeading(true);
    window.addEventListener("popstate", historyNavigation);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("popstate", historyNavigation);
      window.removeEventListener("keydown", shortcut);
    };
  }, [state.evidence, panel, sheet]);
  const viewEvidence = (
    <Button
      variant="ghost"
      className="evidence mt-4 min-h-9 text-sm font-[550] text-secondary-foreground hover:text-accent-foreground"
      onClick={() => {
        visit?.("evidence_opened");
        change({ evidence: true });
      }}
    >
      <BookOpen />
      View evidence
      <ChevronRight />
    </Button>
  );
  const menu = (
    <>
      <Button variant="ghost" className={all ? "active" : ""} onClick={openMap}>
        <Compass />
        Explore
      </Button>
      <Button
        variant="ghost"
        className={!all ? "active" : ""}
        onClick={() => show("journeys")}
      >
        <RouteIcon />
        Journeys
      </Button>
      <Button variant="ghost" onClick={() => show("library")}>
        <Library />
        Library
      </Button>
    </>
  );
  return (
    <>
      <header className="relative z-10 flex h-(--header) items-center border-b bg-header px-[2.45vw] mobile:px-4">
        {!canvasExpanded && (
          <SkipLink target="reading">
            {all ? "Skip to network directory" : "Skip to current step"}
          </SkipLink>
        )}
        <SkipLink target="atlas">Skip to interactive atlas</SkipLink>
        <a
          className="brand flex items-center gap-2.5 font-title text-[21px] font-extrabold tracking-tight whitespace-nowrap mobile:gap-2 mobile:text-[19px] mobile:[&>img]:size-7.25"
          href="/"
        >
          <img src="/mark.svg" alt="" width="34" height="34" />
          Immune Routes
        </a>
        <nav className="flex h-full items-center mobile:hidden">{menu}</nav>
        <div className="tools ml-auto flex items-center gap-4 mobile:gap-0.75">
          <div className="relative flex items-center">
            <Button
              variant="toolbar"
              className="w-[clamp(175px,18vw,340px)] justify-start bg-field px-3 text-caption font-normal text-muted-foreground compact:w-9 compact:justify-center compact:p-0 compact:[&>span]:hidden"
              aria-label="Search atlas..."
              aria-keyshortcuts="Meta+k Control+k"
              onClick={() => show("search")}
            >
              <Search />
              <span>Search atlas...</span>
            </Button>
            <kbd
              className="pointer-events-none absolute right-3 rounded-sm border bg-card px-1.25 py-px font-sans text-xs text-muted-foreground compact:hidden"
              aria-hidden="true"
            >
              ⌘ K
            </kbd>
          </div>
          <Button
            variant="toolbar"
            aria-label="Share"
            onClick={() => show("share")}
          >
            <Share2 />
            <span>Share</span>
          </Button>
          <Button
            variant="icon"
            className="mobile:hidden [&>.lucide]:size-5"
            aria-label="Help and about"
            onClick={() => show("help")}
          >
            <CircleHelp />
          </Button>
          {controls}
          <Button
            variant="icon"
            className="hidden mobile:inline-flex mobile:w-9"
            aria-label="Menu"
            onClick={() => show("menu")}
          >
            <Menu />
          </Button>
        </div>
      </header>
      <main className={canvasExpanded ? "expanded" : ""}>
        {!all && !expanded && (
          <div className="mobile-intro relative hidden px-4 pt-3 text-sm leading-snug font-medium text-foreground mobile:block">
            <div className="mb-1 flex items-center justify-between gap-2 text-caption text-primary">
              <span className="font-semibold">
                {topic ? "Exploring from " : ""}
                {study?.title ?? "Linked recognition"} · {step} of{" "}
                {titles.length}
              </span>
              <Button
                className="shrink-0 text-caption"
                variant="link"
                onClick={() => document.getElementById("reading")?.focus()}
              >
                {last && !topic ? "Take quiz" : "Read step"} ↓
              </Button>
            </div>
            {topic
              ? detail?.title
              : last
                ? (study?.quiz.prompt ?? linkedPrompt)
                : (study?.question ??
                  (step === 1
                    ? "What do a B cell and a helper T cell each recognise?"
                    : titles[step - 1]))}
          </div>
        )}
        <Canvas
          {...mapProps}
          previousTopic={previousTopic}
          lessonTopics={study?.topics}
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
          {study && !all && !expanded && (
            <StudyMap
              study={study}
              catalog={catalog}
              active={studyTopic}
              browse={() => show("journeys")}
              select={(id) => selectStep(study.topics.indexOf(id) + 1)}
            />
          )}
        </Canvas>
        {all && !canvasExpanded && (
          <Directory {...mapProps} resume={() => go(step)} />
        )}
        {!all && !canvasExpanded && (
          <Card as="aside" className="atlas-panel" aria-label="Guided journey">
            <div className="journey-head">
              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="ghost"
                  className="eyebrow"
                  onClick={() => show("journeys")}
                >
                  <RouteIcon />
                  All {routes.length + 1} journeys <ChevronRight />
                </Button>
                <Button
                  variant="icon"
                  className="-my-1 -mr-1.5 h-7.5 w-8 [&>.lucide]:size-5"
                  title="All steps"
                  aria-label="All steps"
                  onClick={() => show("steps")}
                >
                  <List />
                </Button>
              </div>
              <h1>{study?.title ?? "Linked recognition"}</h1>
              <div className="progress flex items-center gap-1.25">
                {titles.map((title, i) => (
                  <Button
                    variant="ghost"
                    title={title}
                    key={title}
                    className={step > i ? "filled" : ""}
                    aria-label={"Step " + (i + 1) + ": " + title}
                    aria-current={step === i + 1 ? "step" : undefined}
                    onClick={() => selectStep(i + 1)}
                  />
                ))}
                <span>
                  Step {step} of {titles.length}
                </span>
              </div>
            </div>
            <div ref={body} className="body">
              {selected && (
                <div className="mb-2 text-caption text-secondary-foreground">
                  Exploring from {study?.title ?? "Linked recognition"} ·{" "}
                  {titles[step - 1]}
                  {prior && previousTopic && (
                    <Button
                      variant="link"
                      className="mt-1 flex text-left"
                      onClick={() =>
                        change(
                          {
                            ...prior,
                            journey: prior.journey,
                            site: prior.site,
                            map: prior.map,
                          },
                          { path: trail.slice(0, -1) },
                        )
                      }
                    >
                      <ArrowLeft /> Back to{" "}
                      {requiredItem(catalog, previousTopic).title}
                    </Button>
                  )}
                </div>
              )}
              {detail && <span className="eyebrow">{detail.kind}</span>}
              {!selected && alternateView && !last && (
                <Button variant="action" onClick={() => go(step)}>
                  <CornerUpLeft />
                  Return to step {step}
                </Button>
              )}
              <div className="step-heading grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
                <h2
                  id="reading"
                  tabIndex={-1}
                  aria-live={announceHeading ? "polite" : "off"}
                >
                  <span key={lesson}>{detail?.title || titles[step - 1]}</span>
                </h2>
                {(!last || selected) && (
                  <>
                    {alternateView && !selected && (
                      <h3 className="context-heading col-span-full row-start-2">
                        {requiredItem(catalog, contextTopic).title}
                      </h3>
                    )}
                    <p
                      className="lesson-explanation col-span-full mb-0"
                      key={lesson}
                    >
                      {detail?.description ||
                        (alternateView
                          ? requiredItem(catalog, contextTopic).description
                          : step === 1
                            ? "What do a B cell and a helper T cell each recognise? Follow one protein to find out."
                            : step === 4
                              ? requiredItem(catalog, "comparison").description
                              : requiredItem(catalog, current!.concepts[0])
                                  .description)}
                    </p>
                  </>
                )}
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
              {/* Keep the current attempt alive during a topic detour. */}
              {last && (
                <div hidden={!!selected}>
                  <Quiz
                    key={study?.id}
                    study={study}
                    catalog={catalog}
                    visit={visit}
                    restart={() => go(1)}
                    finish={
                      learning && (
                        <Button
                          type="button"
                          className="mt-3"
                          disabled={learning.journeys[journeyId]?.finished}
                          onClick={() =>
                            record({ journey: journeyId, step, finish: true })
                          }
                        >
                          {learning.journeys[journeyId]?.finished
                            ? "Journey finished"
                            : "Finish journey"}
                        </Button>
                      )
                    }
                    startNext={(id) =>
                      go(
                        1,
                        routes.find((route) => route.id === id),
                      )
                    }
                  />
                  {viewEvidence}
                  <Button
                    variant="action"
                    className="mt-2 flex"
                    onClick={() => show("journeys")}
                  >
                    <RouteIcon /> Choose another journey <ArrowRight />
                  </Button>
                </div>
              )}
              {(!last || selected) && (
                <>
                  {!study && !selected && step === 1 && !alternateView && (
                    <>
                      <ContinueReading
                        data={learning}
                        studies={routes}
                        resume={resumeStudy}
                      />
                      <Button
                        variant="link"
                        className="mt-2 text-left text-caption"
                        onClick={() =>
                          go(
                            1,
                            routes.find((r) => r.id === "defences"),
                          )
                        }
                      >
                        New to immunology? Start with Two arms of immunity
                      </Button>
                    </>
                  )}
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
                    <Button
                      variant="action"
                      onClick={() =>
                        go(overview.topics.indexOf(topic) + 1, overview)
                      }
                    >
                      <RouteIcon /> Join {overview.title} <ArrowRight />
                    </Button>
                  )}
                  {selected && !overview && !sceneVisible && (
                    <Button
                      variant="action"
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
                          { destination: "atlas" },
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
                    </Button>
                  )}
                  <div className="topic-heading flex flex-wrap items-center justify-between gap-2">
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
            <div className="footer flex items-center gap-2.5">
              {selected ? (
                <Button onClick={() => go(step)}>
                  <CornerUpLeft />
                  Resume journey
                </Button>
              ) : (
                <>
                  {step > 1 && (
                    <Button
                      variant="back"
                      aria-label="Previous step"
                      onClick={() => go(step - 1)}
                    >
                      <ArrowLeft />
                      {last ? "Previous step" : ""}
                    </Button>
                  )}
                  {!last && (
                    <Button onClick={() => go(step + 1)}>
                      Next step
                      <ArrowRight />
                    </Button>
                  )}
                </>
              )}
            </div>
          </Card>
        )}
      </main>
      <footer>
        <NoticeLinks />
      </footer>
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
              : change({ evidence: false }, { replace: true })
          }
        >
          <Sources ids={refs} evidence={evidence} startHere />
        </Dialog>
      )}
      {panel && panel !== "account" && (
        <Dialog
          key={panel}
          describedBy={panel === "share" ? "share-intro" : undefined}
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
            <div className="book-note mb-3 flex items-center gap-2.5 text-sm text-secondary-foreground">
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
            <div className="grid gap-1 [&>button]:justify-start [&>button]:p-3">
              {menu}
              <Button variant="ghost" onClick={() => show("help")}>
                <CircleHelp />
                Help and about
              </Button>
            </div>
          )}
          {(panel === "search" || panel === "library") && (
            <>
              <Input
                type="search"
                aria-label="Search terms"
                aria-controls="atlas-results"
                placeholder="Search cells, molecules, interactions..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              {learning && panel === "library" && (
                <div className="my-2 flex flex-wrap gap-1">
                  {(["All", "Unvisited", "New & updated"] as const).map(
                    (item) => (
                      <Button
                        key={item}
                        variant="tab"
                        className="px-2 text-caption"
                        aria-pressed={scope === item}
                        onClick={() => setScope(item)}
                      >
                        {item}
                      </Button>
                    ),
                  )}
                </div>
              )}
              <SearchStatus
                id="atlas-results"
                count={matching.length}
                empty={
                  scope === "All"
                    ? "No results. Try “B cell” or “MHC”."
                    : "No topics match this filter."
                }
              />
              {matching.length > 0 && (
                <Topics
                  ids={matching}
                  catalog={catalog}
                  select={selectTopic}
                  progress={panel === "library" ? learning : null}
                />
              )}
            </>
          )}
          {panel === "steps" && (
            <>
              {titles.map((title, i) => (
                <Button
                  variant="row"
                  className="mt-2"
                  key={title}
                  aria-current={step === i + 1 ? "step" : undefined}
                  onClick={() => selectStep(i + 1)}
                >
                  <Badge className="step-number">{i + 1}</Badge>
                  {title}
                  <ChevronRight data-icon="inline-end" />
                </Button>
              ))}
              <Button
                variant="action"
                className="mt-2 flex"
                onClick={() => show("journeys")}
              >
                <RouteIcon /> All journeys <ArrowRight />
              </Button>
            </>
          )}
          {panel === "journeys" && (
            <>
              <a className="text-primary underline" href="/guide">
                Browse the study guide
              </a>
              <ContinueReading
                data={learning}
                studies={routes}
                resume={resumeStudy}
              />
              {progress.settings}
              <StudyList
                data={learning}
                studies={routes}
                current={study}
                start={(route) => {
                  const saved = checkpoint(learning, route);
                  go(
                    saved && !saved.finished ? saved.step : 1,
                    route ?? null,
                    true,
                  );
                }}
              />
            </>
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
                Pinch on the diagram, use Ctrl and the mouse wheel, or choose
                Zoom in. Once zoomed in, drag the diagram or select Pan controls
                to reveal direction buttons. Select Pan controls again to return
                to zoom. You can also use the arrow keys while a zoom control
                has focus. Fit view resets the diagram.
              </p>
              <p>
                Lines on the map link related topics. Select a labelled
                connection in the close-up to read the evidence. Positions in
                Network have no anatomical meaning. Colours, sizes, timing and
                counts are illustrative. Press Tab at the top of the page to
                jump to the current step, network directory or interactive
                atlas. Use Enter to select a control. In the directory, use
                Topics to find a concept or Links to read a connection and its
                evidence. On a detour, Back retraces a topic and Resume journey
                returns to the lesson. A location count tells you how many
                topics you can explore at that marker.
              </p>
              <p>
                The loops show one example at a time. Playback speed sets the
                reading pace. Select a segment to hold that frame, or use Pause,
                Replay and the speed control. Reduced motion starts each
                sequence paused. Topic tours follow reading order.
              </p>
              <NoticeLinks />
              {setting}
              <Button className="mt-2.5" onClick={() => show("library")}>
                Open library
                <ArrowRight />
              </Button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

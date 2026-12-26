import type { Entry } from "@repo/knowledge-base";
import { edges } from "@repo/knowledge-base/network";
import Detail from "@repo/visualisations/Detail";
import Network from "@repo/visualisations/Network";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronDown,
  Dna,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
  Waypoints,
} from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";

import { BookIcon } from "./AtlasBook";
import { AtlasMap } from "./AtlasMap";
import { Connections } from "./Connections";
import type { Visual } from "./explore";
import type { Layout } from "./graph-layout.server";
import type { AtlasState, View } from "./journey";
import { Mechanisms } from "./Mechanisms";
import type { Neighbours } from "./neighbourhood";
import {
  applyRate,
  diagramFrames,
  inspectedFrame,
  Playback,
  SpeedButton,
  usePlaybackRate,
} from "./Playback";
import { Sites } from "./Sites";
import { useDiagramZoom } from "./use-diagram-zoom";
import { NetworkGlyph, NetworkTransition, WebNetwork } from "./WebNetwork";

const modes = [
  ["network", "Network", Waypoints],
  ["anatomy", "Anatomy", MapPin],
  ["mechanism", "Mechanism", Dna],
] as const;

type CanvasProps = {
  previousTopic?: string | undefined;
  lessonTopics?: readonly string[] | undefined;
  mascot: boolean;
  quiz: boolean;
  state: AtlasState;
  visual: Visual;
  catalog: Record<string, Entry>;
  layout: Layout;
  focus: string;
  highlight: string;
  hover: (id: string) => void;
  inspect: (id: string) => void;
  showEdge: (index: number) => void;
  showRegion: (label: string, ids: string[]) => void;
  switchView: (view: View) => void;
  browse: () => void;
  sources: () => void;
  expanded: boolean;
  toggle: () => void;
  children?: ReactNode;
};

export function Canvas(props: CanvasProps) {
  const {
    visual,
    focus,
    state,
    expanded,
    toggle,
    mascot,
    browse,
    children,
    catalog,
  } = props;
  const root = useRef<HTMLElement>(null);
  const moveFocus = useRef(false);
  const [paused, setPaused] = useState(false);
  const [highlightLesson, setHighlightLesson] = useState(true);
  function inspect(id: string) {
    moveFocus.current =
      id !== focus &&
      !!root.current?.querySelector(
        ".diagram :focus-visible, .network-actions dialog :focus-visible",
      );
    props.inspect(id);
  }
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    // Keep focus on a surviving control. A change of illustration can
    // detach the original marker even when starting from a lesson.
    if (document.activeElement !== document.body) return;
    const marker = root.current?.querySelector<SVGElement>(
      '.diagram [role="button"][aria-current="true"]',
    );
    (marker ?? root.current)?.focus({ preventScroll: true });
  }, [focus]);
  const [play, setPlay] = useState(0);
  const { scene } = state;
  const view = visual.kind === "all" ? "network" : state.view;
  const site = visual.kind === "site" ? visual.place : undefined;
  const mechanism = visual.kind === "mechanism" ? visual.mechanism : undefined;
  const title =
    view === "network"
      ? state.map === "all"
        ? "Back to journey"
        : "Full network"
      : view === "anatomy"
        ? (site?.title ?? "Lymph node")
        : (mechanism?.title ??
          (scene === 2
            ? "Antigen capture"
            : scene === 3
              ? "Peptide display"
              : "Recognition"));
  const lesson = visual.kind === "linked" || visual.kind === "detail";
  // Selecting another point in the same scene keeps its camera, SVG and clock.
  const key = lesson
    ? view + scene
    : visual.kind + (site?.id ?? mechanism?.id ?? focus);
  const preview = !children && !expanded && visual.kind === "linked" && !focus;
  const stage = (links: Neighbours = []) => (
    <Stage
      key={key}
      {...props}
      links={links}
      highlightLesson={highlightLesson}
      play={play}
      inspect={inspect}
    />
  );
  return (
    <section
      ref={root}
      id="atlas"
      tabIndex={-1}
      className="canvas relative isolate flex min-w-0 flex-1 flex-col"
      aria-label="Interactive atlas"
      data-paused={!lesson && paused}
      data-rail={!!children}
    >
      <div className="top-controls absolute z-10 flex items-center justify-between">
        <div className="switch box flex items-center gap-0.5 rounded-xl border bg-card p-1">
          {modes.map(([id, label, Icon]) => (
            <Button
              variant="tab"
              key={id}
              aria-pressed={view === id}
              onClick={() => props.switchView(id)}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
        {preview ? (
          <Button variant="ghost" className="atlas-preview" onClick={browse}>
            <span className="specimens">
              {["macrophage", "neutrophil", "nk", "dendritic"].map((id) => (
                <svg
                  key={id}
                  aria-hidden="true"
                  width="38"
                  height="38"
                  viewBox="-58 -58 116 116"
                >
                  <NetworkGlyph id={id} kind="Cell" />
                </svg>
              ))}
            </span>
            <span>
              Explore{" "}
              {Object.values(catalog).filter((e) => e.kind === "Cell").length}{" "}
              cells · {edges.length} connections
            </span>{" "}
            <ChevronDown />
          </Button>
        ) : (
          <Button
            variant="ghost"
            className="place"
            title={title}
            onClick={browse}
          >
            {view === "anatomy" ? (
              <MapPin />
            ) : view === "network" ? (
              <Waypoints />
            ) : (
              <Dna />
            )}
            <span>{title}</span> <ChevronDown />
          </Button>
        )}
      </div>
      {lesson ? (
        <Playback
          key={key}
          frames={diagramFrames(view, scene)}
          inspecting={focus}
          selection={inspectedFrame(view, scene, focus)}
          quiz={props.quiz}
        >
          {stage()}
        </Playback>
      ) : visual.kind === "network" ? (
        <NetworkTransition
          root={root}
          focus={focus}
          paused={paused}
          previousTopic={props.previousTopic}
          lessonTopics={props.lessonTopics}
        >
          {(links) => (
            <>
              {stage(links)}
              <Connections
                key={focus}
                links={links}
                focus={focus}
                catalog={catalog}
                inspect={inspect}
                highlight={highlightLesson}
                toggle={() => setHighlightLesson(!highlightLesson)}
              />
            </>
          )}
        </NetworkTransition>
      ) : (
        stage()
      )}
      {visual.kind === "all" && (
        <div className="map-key">
          <span>Locations</span>
          <span>Molecules &amp; structures</span>
          <span>Other topics</span>
        </div>
      )}
      {!lesson && !props.quiz && (
        <div className="playback box flex items-center">
          <Button
            variant="control"
            className="size-8.5 text-secondary-foreground mobile:min-w-0"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play diagram" : "Pause diagram"}
            title={paused ? "Play diagram" : "Pause diagram"}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
          <Button
            variant="control"
            className="size-8.5 text-secondary-foreground mobile:min-w-0"
            title="Replay diagram"
            aria-label="Replay diagram"
            onClick={() => {
              setPaused(false);
              setPlay((n) => n + 1);
            }}
          >
            <RotateCcw />
          </Button>
          <SpeedButton label="Diagram" />
        </div>
      )}
      {visual.kind !== "all" && (
        <Button
          variant="ghost"
          className="diagram-sources"
          aria-label="Diagram sources"
          onClick={props.sources}
        >
          <BookOpen />
          <span>Diagram sources</span>
        </Button>
      )}
      <Button
        variant="icon"
        className="box expand border bg-card"
        title={expanded ? "Show journey" : "Expand canvas"}
        aria-label={expanded ? "Show journey" : "Expand canvas"}
        onClick={toggle}
      >
        {expanded && mascot && <BookIcon size={28} />}
        {expanded ? <Minimize /> : <Maximize />}
      </Button>
      {children}
    </section>
  );
}

type DrawingProps = CanvasProps & {
  links: Neighbours;
  highlightLesson: boolean;
};

function Illustration({
  links,
  highlightLesson,
  visual,
  state,
  catalog,
  focus,
  layout,
  highlight,
  hover,
  inspect,
  showEdge,
  showRegion,
}: DrawingProps) {
  switch (visual.kind) {
    case "all":
      return <AtlasMap {...{ catalog, layout, highlight, hover, inspect }} />;
    case "network":
      return (
        <WebNetwork
          {...{ catalog, focus, inspect, showEdge, links, highlightLesson }}
        />
      );
    case "site":
      return (
        <Sites
          {...{ catalog, focus, inspect, showRegion }}
          site={visual.place}
        />
      );
    case "mechanism":
      return <Mechanisms {...{ catalog, focus, inspect }} />;
    case "linked":
      return <Network topic={focus} inspect={inspect} />;
    case "detail": {
      const anatomy = state.view === "anatomy";
      const part =
        state.scene === 2 ? "bcr" : state.scene === 3 ? "peptide" : "tcr";
      const target = anatomy
        ? focus === "priming"
          ? "priming"
          : focus === "tcell" || focus === "tcr"
            ? "tcell"
            : focus === "bcell" || focus === "bcr"
              ? "bcell"
              : "location"
        : ["capture", "recognition"].includes(focus)
          ? part
          : focus || part;
      return (
        <Detail
          view={anatomy ? "anatomy" : "mechanism"}
          step={state.scene}
          inspect={inspect}
          focus={target}
        />
      );
    }
  }
}

function Stage(props: DrawingProps & { play: number }) {
  const { visual, focus, play, highlight, catalog } = props;
  return (
    <Viewport
      visual={visual}
      focus={focus}
      play={play}
      highlight={highlight}
      label={catalog[highlight]?.title}
      inspect={props.inspect}
    >
      <Illustration key={play} {...props} />
    </Viewport>
  );
}

const directions = [
  ["left", ArrowLeft, 1, 0],
  ["up", ArrowUp, 0, 1],
  ["down", ArrowDown, 0, -1],
  ["right", ArrowRight, -1, 0],
] as const;

function Viewport({
  visual,
  focus,
  play,
  highlight,
  label,
  inspect,
  children,
}: {
  visual: Visual;
  focus: string;
  play: number;
  highlight: string;
  label: string | undefined;
  inspect: CanvasProps["inspect"];
  children: ReactNode;
}) {
  const rate = usePlaybackRate();
  const overview = visual.kind === "all";
  const automatic = !overview && (visual.kind !== "linked" || !!focus);
  const max = overview ? 500 : 300;
  const { viewport, diagram, camera, zoom, scale, pan } = useDiagramZoom(
    automatic ? (visual.kind === "detail" ? 103 : 110) : 100,
    max,
  );
  useLayoutEffect(() => {
    applyRate(diagram.current, rate, true);
  }, [diagram, rate, play]);
  const [panning, setPanning] = useState(false);
  const zoomed = !!camera && camera.zoom > 100;
  // Pinching back to fit leaves the direction controls, too.
  if (!zoomed && panning) setPanning(false);
  const panMode = zoomed && panning;
  function step(x: number, y: number) {
    if (!zoomed) return;
    const box = viewport.current!;
    pan(
      camera.x + (x * box.clientWidth) / 4,
      camera.y + (y * box.clientHeight) / 4,
    );
  }
  function panWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (
      !zoomed ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const direction = directions.find(
      ([name]) => event.key.toLowerCase() === "arrow" + name,
    );
    if (!direction) return;
    event.preventDefault();
    step(direction[2], direction[3]);
  }
  const mapLabel = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const tag = mapLabel.current;
    const box = viewport.current;
    const node =
      overview &&
      highlight &&
      diagram.current?.querySelector(
        `[data-inspect="${CSS.escape(highlight)}"] > circle`,
      );
    if (!tag || !box || !node) return;
    const anchor = node;
    const place = () => {
      const bounds = box.getBoundingClientRect();
      const rect = anchor.getBoundingClientRect();
      const x = rect.left - bounds.left + (rect.width - tag.offsetWidth) / 2;
      const top = rect.top - bounds.top - tag.offsetHeight - 8;
      const y = top < 6 ? rect.bottom - bounds.top + 8 : top;
      tag.style.left =
        Math.max(6, Math.min(x, bounds.width - tag.offsetWidth - 6)) + "px";
      tag.style.top =
        Math.max(6, Math.min(y, bounds.height - tag.offsetHeight - 6)) + "px";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    box.addEventListener("transitionend", place);
    return () => {
      observer.disconnect();
      box.removeEventListener("transitionend", place);
    };
  }, [overview, highlight, camera, viewport, diagram, play]);
  const [ping, setPing] = useState<{
    x: number;
    y: number;
    sequence: number;
  } | null>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const moved = useRef(false);
  useLayoutEffect(() => {
    if (!overview || !zoomed) return;
    const box = viewport.current!;
    // After a pan the browser may suppress the compatibility click. Commit
    // a stationary tap on release and cancel that click to avoid opening twice.
    function release(event: TouchEvent) {
      if (!event.cancelable || event.touches.length || moved.current) return;
      const touch = event.changedTouches[0];
      if (!touch || event.changedTouches.length !== 1) return;
      const node = document
        .elementFromPoint(touch.clientX, touch.clientY)
        ?.closest<SVGGElement>(".map-node");
      const id = node?.dataset.inspect;
      if (
        !id ||
        !node ||
        !box.contains(node) ||
        !node.contains(touch.target as Node)
      )
        return;
      event.preventDefault();
      inspect(id);
    }
    box.addEventListener("touchend", release, { passive: false });
    return () => box.removeEventListener("touchend", release);
  }, [overview, zoomed, viewport, inspect]);
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== e.pointerId) return;
    if (!(e.buttons & 1)) return stop(e);
    const x = e.clientX - drag.current.x;
    const y = e.clientY - drag.current.y;
    if (
      !moved.current &&
      Math.hypot(x - (camera?.x ?? 0), y - (camera?.y ?? 0)) < 5
    )
      return;
    moved.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pan(x, y);
  }
  function stop(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }
  return (
    <>
      <div
        ref={viewport}
        data-view={visual.kind}
        className={zoomed ? "viewport zoomed" : "viewport"}
        onFocus={(event) => {
          // A transformed SVG can extend past the non-scrollable top and left
          // edges. Keep keyboard navigation in the same camera as dragging.
          if (!zoomed || !event.target.matches(":focus-visible")) return;
          const box = event.currentTarget.getBoundingClientRect();
          const item = event.target.getBoundingClientRect();
          if (
            item.left < box.left ||
            item.right > box.right ||
            item.top < box.top ||
            item.bottom > box.bottom
          )
            pan(
              camera.x + (box.left + box.right - item.left - item.right) / 2,
              camera.y + (box.top + box.bottom - item.top - item.bottom) / 2,
            );
        }}
        onClickCapture={(e) => {
          if (e.detail && moved.current) {
            e.stopPropagation();
            return;
          }
          if (
            !e.detail ||
            !window.matchMedia("(prefers-reduced-motion: no-preference)")
              .matches ||
            !(e.target as Element).closest("[role=button], [data-inspect]")
          )
            return;
          const { left, top } = e.currentTarget.getBoundingClientRect();
          setPing((previous) => ({
            x: e.clientX - left,
            y: e.clientY - top,
            sequence: (previous?.sequence ?? 0) + 1,
          }));
        }}
        onPointerDown={(e) => {
          // Delay capture until a real drag. A tap still reaches the drawing.
          moved.current = !e.isPrimary;
          if (!e.isPrimary) {
            drag.current = null;
            return;
          }
          if (!camera || camera.zoom <= 100 || e.button !== 0) return;
          drag.current = {
            pointerId: e.pointerId,
            x: e.clientX - camera.x,
            y: e.clientY - camera.y,
          };
        }}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) stop(e);
        }}
      >
        <div
          ref={diagram}
          onAnimationStart={(event) =>
            applyRate(event.target as Element, rate, false)
          }
          className="diagram"
          data-topic={focus || undefined}
          data-closeup={automatic && !camera}
          data-gesture={camera?.gesture}
          style={
            !camera || camera.zoom === 100
              ? undefined
              : {
                  translate: `${camera.x}px ${camera.y}px`,
                  scale: camera.zoom / 100,
                }
          }
        >
          {children}
        </div>
        {overview && highlight && label && (
          <span
            ref={mapLabel}
            aria-hidden="true"
            className="map-label pointer-events-none absolute max-w-[calc(100%-12px)] rounded-lg border border-primary bg-card px-3 py-1.5 text-center text-sm font-semibold wrap-anywhere shadow-lg"
          >
            {label}
          </span>
        )}
        {ping && (
          <span
            key={ping.sequence}
            aria-hidden="true"
            className="ping"
            onAnimationEnd={() => setPing(null)}
            style={{ left: ping.x, top: ping.y }}
          />
        )}
      </div>
      <fieldset
        aria-label="Diagram zoom and pan"
        className="zoom box flex items-center rounded-lg border border-solid border-border bg-card p-1"
      >
        <Button
          variant="control"
          onKeyDown={panWithKeys}
          className="aria-pressed:bg-selected aria-pressed:text-primary"
          aria-label="Pan controls"
          aria-pressed={panMode}
          title={panMode ? "Show zoom controls" : "Pan controls"}
          disabled={!zoomed}
          onClick={() => setPanning(!panMode)}
        >
          <Move />
        </Button>
        {panMode ? (
          directions.map(([name, Icon, x, y]) => (
            <Button
              key={name}
              variant="control"
              onKeyDown={panWithKeys}
              title={"Pan " + name}
              aria-label={"Pan " + name}
              onClick={() => step(x, y)}
            >
              <Icon />
            </Button>
          ))
        ) : (
          <>
            <Button
              variant="control"
              onKeyDown={panWithKeys}
              title="Zoom out"
              aria-label="Zoom out"
              disabled={zoom <= 75}
              onClick={() =>
                scale(Math.max(75, Math.ceil(zoom / 25) * 25 - 25))
              }
            >
              <Minus />
            </Button>
            <Button
              variant="control"
              onKeyDown={panWithKeys}
              className="zoom-level w-11 text-caption font-[550]"
              aria-label={`Reset zoom, ${zoom}%`}
              title="Reset zoom"
              onClick={() => scale(100)}
            >
              {zoom}%
            </Button>
            <Button
              variant="control"
              onKeyDown={panWithKeys}
              aria-label="Zoom in"
              title="Zoom in"
              disabled={zoom >= max}
              onClick={() =>
                scale(Math.min(max, Math.floor(zoom / 25) * 25 + 25))
              }
            >
              <Plus />
            </Button>
            <Button
              variant="control"
              onKeyDown={panWithKeys}
              className="rounded-l-none border-l"
              aria-label="Fit view"
              title="Fit view"
              onClick={() => scale(100)}
            >
              <Scan />
            </Button>
          </>
        )}
      </fieldset>
    </>
  );
}

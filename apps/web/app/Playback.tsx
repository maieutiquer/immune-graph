import { Artwork, KindIcon } from "@repo/visualisations/Artwork";
import { Pause, Play, RotateCcw } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";

import type { View } from "./journey";

import "./playback.css";
import "./detail-motion.css";

type Frame = { title: string; caption: string; kind?: string };

const network = [
  {
    title: "Capture",
    caption: "A B-cell receptor binds a patch on the folded protein.",
  },
  {
    title: "Display",
    caption:
      "The B cell breaks down the protein and displays a peptide on MHC II.",
  },
  {
    title: "Help",
    caption:
      "A helper T cell that recognises the pair can signal back to the B cell.",
  },
];

const scenes = {
  anatomy: [
    ["Follicle", "B cells gather in follicles in the lymph node."],
    ["T-cell zone", "The T-cell zone borders the follicle."],
    ["Meeting place", "The two cells can meet at the T–B border."],
  ],
  2: [
    ["Antigen", "The antigen here is a folded protein."],
    ["Receptor", "A receptor extends from the B-cell surface."],
    ["Capture", "The receptor binds a patch on the intact protein."],
  ],
  3: [
    ["Processing", "The B cell breaks the protein into peptides."],
    ["Binding", "MHC II holds one of these peptides."],
    ["Display", "The B cell displays the pair on its surface."],
  ],
  4: [
    ["Display", "The B cell displays a peptide on MHC II."],
    ["Recognition", "The T-cell receptor recognises the pair."],
    ["Help", "The helper T cell can now send signals to the B cell."],
  ],
} as const;

export function diagramFrames(view: View, scene: number): Frame[] {
  if (view === "network") return network;
  const lines =
    view === "anatomy"
      ? scenes.anatomy
      : scene === 2
        ? scenes[2]
        : scene === 3
          ? scenes[3]
          : scenes[4];
  return lines.map(([title, caption]) => ({ title, caption }));
}

// Only match a selection within its current view. An unrelated detour
// should stop playback without navigating or changing the scene.
export function inspectedFrame(view: View, scene: number, topic: string) {
  if (!topic) return undefined;
  const groups =
    view === "network"
      ? [
          ["antigen", "capture", "bcr"],
          ["bcell", "processing", "peptide", "mhc"],
          ["tcell", "recognition", "tcr", "comparison"],
        ]
      : view === "anatomy"
        ? [["bcell"], ["priming", "tcell"], ["location"]]
        : scene === 2
          ? [["antigen"], ["bcr"], ["capture", "bcell"]]
          : scene === 3
            ? [["processing"], ["peptide"], ["bcell", "mhc"]]
            : [
                ["mhc", "peptide"],
                ["tcr", "recognition", "comparison"],
                ["tcell", "bcell"],
              ];
  const index = groups.findIndex((items) => items.includes(topic));
  return index === -1 ? undefined : index;
}

// Use the contact coordinates from Detail. The network itself encodes
// relationships, so a peptide never travels down an arrow to the other cell.
function CloseUp({ phase }: { phase: number }) {
  return (
    <svg
      className="close-up"
      aria-hidden="true"
      viewBox={
        phase === 0
          ? "-20 -260 525 450"
          : phase === 1
            ? "-60 -100 320 200"
            : "-20 -115 410 230"
      }
    >
      {phase === 0 ? (
        <>
          <Artwork name="bcr" />
          <Artwork name="antigen" x={240} y={-232} size={234} />
        </>
      ) : (
        <>
          <Artwork name="mhc" />
          <Artwork name="peptide" transform="translate(177 0)" />
          {phase === 2 && (
            <Artwork name="tcr" transform="translate(369 0) scale(-1 1)" />
          )}
        </>
      )}
    </svg>
  );
}

const speeds = [1, 1.5, 2, 0.5] as const;

// Keep manual choices across scene changes without storing them in links
// or writing animation state into account data.
const Settings = createContext<{
  speed: number;
  changeSpeed: () => void;
  paused: boolean;
  setPaused: (value: boolean) => void;
} | null>(null);
export function PlaybackSettings({ children }: { children: ReactNode }) {
  const [speed, setSpeed] = useState(0);
  const [paused, setPaused] = useState(false);
  function changeSpeed() {
    setSpeed((i) => (i + 1) % speeds.length);
  }
  return (
    <Settings.Provider value={{ speed, changeSpeed, paused, setPaused }}>
      {children}
    </Settings.Provider>
  );
}

export function usePlaybackRate() {
  return speeds[useContext(Settings)!.speed]!;
}

export function SpeedButton({ label }: { label: "Animation" | "Diagram" }) {
  const settings = useContext(Settings)!;
  const rate = speeds[settings.speed]!;
  return (
    <Button
      variant="control"
      type="button"
      className="speed w-11.5 text-caption whitespace-nowrap"
      title="Change playback speed"
      aria-label={`${label} speed, ${rate}×`}
      onClick={settings.changeSpeed}
    >
      {rate}×
    </Button>
  );
}

export function applyRate(
  element: Element | null,
  rate: number,
  subtree: boolean,
) {
  for (const animation of element?.getAnimations({ subtree }) ?? []) {
    if (animation instanceof CSSAnimation && animation.playbackRate !== rate)
      animation.playbackRate = rate;
  }
}

export function Playback({
  frames = network,
  children,
  inspecting = "",
  selection,
  illustration,
  tour = false,
  quiz = false,
  initial = 0,
}: {
  frames?: readonly Frame[];
  children?: ReactNode;
  inspecting?: string;
  selection?: number | undefined;
  illustration?: ReactNode;
  tour?: boolean;
  quiz?: boolean;
  initial?: number;
}) {
  const settings = useContext(Settings)!;
  const container = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(initial);
  const [cycle, setCycle] = useState(0);
  const [mode, setMode] = useState<"auto" | "play" | "pause" | "step">("auto");
  const [reduced, setReduced] = useState(true);
  const [hidden, setHidden] = useState(false);
  const phase =
    mode === "auto" && selection !== undefined ? selection : position;
  const frame = frames[phase]!;
  const auto = !reduced && !inspecting && (tour || !settings.paused);
  const playing = mode === "auto" ? auto : mode === "play";
  const manual = mode === "step" || (mode === "auto" && !auto);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const visibility = () => setHidden(document.hidden);
    function start() {
      setReduced(motion.matches);
      setMode("auto");
    }
    start();
    visibility();
    motion.addEventListener("change", start);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      motion.removeEventListener("change", start);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [inspecting, quiz]);

  function seek(index: number) {
    setPosition(index);
    setCycle((n) => n + 1);
  }
  function preference(run: boolean) {
    if (!tour) settings.setPaused(!run);
    setPosition(phase);
    setMode(run ? "play" : "pause");
  }
  function replay() {
    // When already on the first frame its CSS animations would otherwise
    // retain their old time. Preserve focus, zoom and pan while rewinding.
    if (phase === initial) {
      for (const animation of container.current?.getAnimations({
        subtree: true,
      }) ?? []) {
        if (
          animation instanceof CSSAnimation &&
          animation.playState !== "finished"
        )
          animation.currentTime = 0;
      }
    }
    preference(true);
    seek(initial);
  }
  const rate = speeds[settings.speed]!;
  // Adjust the rate instead of shortening a running animation. Shortening
  // a paused frame past its playhead would finish the countdown prematurely.
  useLayoutEffect(() => {
    applyRate(container.current, rate, true);
  }, [cycle, manual, playing, quiz, rate, phase]);
  if (quiz) return <>{children}</>;
  return (
    <div
      ref={container}
      className={tour ? "ir-playback tour" : "ir-playback"}
      data-phase={phase}
      data-playing={playing && !hidden}
      data-manual={manual}
    >
      {children}
      <fieldset className="playback-panel" aria-label="Animation controls">
        <div className="explanation">
          {illustration ??
            (frames === network ? (
              <CloseUp key={phase} phase={phase} />
            ) : frame.kind ? (
              <KindIcon key={phase} kind={frame.kind} />
            ) : null)}
          <div className="script">
            <div className="cue">
              {frame.title}
              <span>
                Frame {phase + 1} / {frames.length}
              </span>
            </div>
            <div aria-live={playing ? "off" : "polite"}>{frame.caption}</div>
          </div>
        </div>
        <div className="transport">
          <Button
            variant="control"
            type="button"
            className="bg-primary text-primary-foreground enabled:hover:bg-primary/90 [&>svg]:w-3.75 [&>svg]:fill-current"
            aria-label={playing ? "Pause animation" : "Play animation"}
            title={playing ? "Pause" : "Play"}
            onClick={() => preference(!playing)}
          >
            {playing ? <Pause /> : <Play />}
          </Button>
          <div className="chapters">
            {frames.map(({ title, caption }, i) => (
              <Button
                variant="control"
                type="button"
                key={i}
                title={title}
                aria-description={caption}
                aria-label={`Frame ${i + 1}: ${title}`}
                aria-pressed={i === phase}
                onClick={() => {
                  setMode("step");
                  seek(i);
                }}
              >
                <span>
                  {i === phase && !manual && (
                    <i
                      key={cycle}
                      onAnimationEnd={() => {
                        seek((phase + 1) % frames.length);
                      }}
                    />
                  )}
                </span>
              </Button>
            ))}
          </div>
          <Button
            variant="control"
            type="button"
            aria-label="Replay animation"
            title="Replay from the start"
            onClick={replay}
          >
            <RotateCcw />
          </Button>
          <SpeedButton label="Animation" />
        </div>
      </fieldset>
    </div>
  );
}

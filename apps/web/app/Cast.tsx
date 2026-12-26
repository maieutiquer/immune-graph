import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  MessageCircleMore,
  MessageCircleOff,
  Reply,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { AtlasBook } from "./AtlasBook";
import { scripts, type Speaker } from "./cast-scripts";
import { Dialog } from "./Controls";
import { marginLines, quizLines } from "./margins";

import "./cast.css";

// These portraits belong to the fictional commentary, never the diagrams.
function Protein() {
  return (
    <>
      <path
        fill="#f69736"
        stroke="#ffd28a"
        strokeWidth="2"
        d="M12 17C12 6 27 3 33 11C43 5 54 14 51 24C62 29 58 45 49 46C46 59 32 60 25 54C13 60 4 48 9 40C0 32 3 21 12 17Z"
      />
      <path
        fill="#ffbe57"
        d="M11 30C12 14 41 9 49 26S37 52 25 49S10 42 11 30"
      />
      <path
        stroke="#b65523"
        d="M12 17Q18 14 24 18M33 11Q29 14 30 18M51 24Q49 21 44 21M9 40Q12 44 18 42M25 54Q31 51 31 48M49 46Q49 41 45 40"
      />
      <path stroke="#fff1ba" d="M16 13Q20 9 24 11M11 25L9 29" />
      <path
        fill="#432426"
        stroke="#432426"
        d="M26 35Q32 37 39 33Q35 46 26 35Z"
      />
      <path stroke="#432426" strokeWidth="4" d="M22 28v3m19-5v3" />
      <path
        fill="#fff1ae"
        d="M53 1L55 7L61 9L55 11L53 17L51 11L45 9L51 7ZM9 45L11 50L16 52L11 54L9 59L7 54L2 52L7 50Z"
      />
    </>
  );
}

function BCell() {
  return (
    <>
      <path
        stroke="#69ecdb"
        strokeWidth="3"
        d="M32 13V6L27 2M32 6L37 2M12 23L6 20L5 14M6 20L1 22M51 23L57 20L58 14M57 20L62 22M17 49L12 55L6 54M12 55L13 61M47 49L52 55L58 54M52 55L51 61"
      />
      <circle cx="32" cy="33" r="23" fill="#28b6ae" stroke="#91ffed" />
      <circle cx="32" cy="30" r="20" fill="#6ce8cf" />
      <path stroke="#d4fff0" d="M17 23Q20 17 26 16" />
      <path
        fill="#ee4879"
        stroke="#85274d"
        strokeWidth="1.5"
        d="M22 36C7 26 19 21 22 27C26 20 37 26 22 36ZM42 36C27 26 39 21 42 27C46 20 57 26 42 36Z"
      />
      <path stroke="#103443" d="M27 39Q32 45 37 39" />
    </>
  );
}

function Peptide() {
  return (
    <g transform="rotate(-15 32 32)">
      <path
        stroke="#ffb346"
        strokeWidth="13"
        strokeDasharray="1 9"
        d="M6 32H59"
      />
      <rect
        x="14"
        y="21"
        width="36"
        height="22"
        rx="11"
        fill="#ffbc5a"
        stroke="#ffe0a2"
        strokeWidth="2"
      />
      <path stroke="#442625" d="M23 30v2m18-2v2m-12 4h6" />
    </g>
  );
}

function Mhc() {
  return (
    <>
      <path
        fill="#32b7ac"
        stroke="#89fbea"
        d="M15 54L10 22Q9 11 18 11Q25 11 26 19Q32 33 38 19Q39 11 46 11Q55 11 54 22L49 54Q32 61 15 54Z"
      />
      <path fill="#69e8d2" d="M12 23Q32 41 52 23L49 42Q32 54 15 42Z" />
      <path
        stroke="#ffbc52"
        strokeWidth="8"
        strokeDasharray="1 7"
        d="M24 13H41"
      />
      <path
        stroke="#103443"
        d="M19 36Q22 31 25 36M39 36Q42 31 45 36M28 40Q32 44 36 40"
      />
      <path
        fill="#fff1ae"
        d="M56 31L58 37L64 39L58 41L56 47L54 41L48 39L54 37ZM7 1L9 6L14 8L9 10L7 15L5 10L0 8L5 6Z"
      />
    </>
  );
}

function HelperTCell() {
  return (
    <>
      <path
        stroke="#d3a9ff"
        strokeWidth="4"
        d="M25 14L21 6M33 14L31 5M48 20L54 13M52 26L60 22M50 46L57 50M45 51L50 57M18 48L12 55M13 41L5 44M14 24L6 19M18 18L11 12"
      />
      <circle cx="32" cy="33" r="22" fill="#9d61e2" stroke="#e0b1ff" />
      <circle cx="32" cy="30" r="19" fill="#cea2ff" />
      <path stroke="#fff1ff" d="M21 19Q25 16 31 16" />
      <g stroke="#321947">
        <circle cx="22" cy="31" r="7" fill="#f3edff" />
        <circle cx="42" cy="31" r="7" fill="#f3edff" />
        <path d="M29 30Q32 28 35 30M23 30v2M43 30v2M29 42Q33 45 37 40" />
      </g>
    </>
  );
}

const cast = {
  atlas: { name: "Atlas", Portrait: AtlasBook },
  antigen: { name: "Protein", Portrait: Protein },
  bcell: { name: "B cell", Portrait: BCell },
  peptide: { name: "Peptide", Portrait: Peptide },
  mhc: { name: "MHC II", Portrait: Mhc },
  tcell: { name: "Helper T cell", Portrait: HelperTCell },
};

type Prop = (typeof scripts)[number]["prop"];

function Costume({ prop }: { prop: Prop }) {
  switch (prop) {
    case "none":
      return null;
    case "cap":
      return (
        <g transform="rotate(-12 30 10)">
          <path d="M17 7V14Q31 22 45 14V7" fill="#5942a5" stroke="#bcabff" />
          <path
            d="M7 6L31 -2L56 6L31 13Z"
            fill="#7964cc"
            stroke="#cfbaff"
            strokeWidth="2"
          />
          <path d="M31 6L54 8V20" stroke="#ffda65" strokeWidth="2" />
          <path d="M54 19V23" stroke="#ffda65" strokeWidth="4" />
        </g>
      );
    case "pencil":
      return (
        <g transform="rotate(-16 32 8)" strokeWidth="2">
          <path fill="#ffe2b4" stroke="#ffe2b4" d="M7 8L17 3V13Z" />
          <path fill="#432426" d="M6 8L11 5.5V10.5Z" />
          <path fill="#ffb237" stroke="#ffe478" d="M17 3H47V13H17Z" />
          <path stroke="#db722c" d="M18 10H46" />
          <path fill="#fa6379" stroke="#ffafba" d="M47 3H54Q60 8 54 13H47Z" />
          <path stroke="#d3e4ef" strokeWidth="4" d="M47 4V12" />
        </g>
      );
    case "sunhat":
      return (
        <g transform="rotate(12 32 12)">
          <path
            d="M17 13Q18 -3 32 -1Q47 -2 48 13"
            fill="#f3c269"
            stroke="#ffe2a1"
          />
          <path d="M18 10H47" stroke="#d95b52" strokeWidth="5" />
          <ellipse
            cx="32"
            cy="15"
            rx="27"
            ry="3"
            fill="#ffdb88"
            stroke="#ffedb9"
            strokeWidth="2"
          />
        </g>
      );
    case "hearts":
      return (
        <path
          fill="#ff648c"
          stroke="#ffc2ce"
          strokeWidth="1.5"
          d="M7 15C-10 5 3 -3 7 4C13 -4 23 5 7 15ZM50 6C38 -2 47 -8 50 -3C54 -8 63 -2 50 6Z"
        />
      );
    case "crown":
      return (
        <g transform="rotate(10 32 10)">
          <path
            d="M15 0L24 7L32 -4L40 7L49 0L46 15H18Z"
            fill="#ffbd36"
            stroke="#fff299"
            strokeWidth="2"
          />
          <path d="M32 6L35 9L32 12L29 9Z" fill="#f04668" />
        </g>
      );
  }
}

function Message({
  from,
  prop,
  line,
  reply,
}: {
  from: keyof typeof cast;
  prop: Prop;
  line: string;
  reply?: () => void;
}) {
  const { name, Portrait } = cast[from];
  return (
    <figure key={from} className="cast" aria-label="Fictional dialogue">
      <svg
        width="52"
        height="52"
        viewBox="0 0 64 64"
        aria-hidden="true"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
      >
        <Portrait />
        <g
          transform={
            from === "peptide"
              ? "translate(1 8) rotate(-15 32 32)"
              : from === "mhc"
                ? "translate(1 -8) rotate(12 32 12)"
                : undefined
          }
        >
          <Costume prop={prop} />
        </g>
      </svg>
      <figcaption>
        <b>{name}</b> “{line}”{" "}
        {reply && (
          <Button
            variant="ghost"
            className="cast-reply"
            aria-label={"Reply to " + name}
            aria-haspopup="dialog"
            onClick={reply}
          >
            <span aria-hidden="true">↩</span> Reply
          </Button>
        )}
      </figcaption>
    </figure>
  );
}

type Scene = (typeof scripts)[number][Speaker];

function Conversation({ scene, prop }: { scene: Scene; prop: Prop }) {
  const [choice, setChoice] = useState<number>();
  const response = useRef<HTMLDivElement>(null);
  const answer = choice === undefined ? undefined : scene.replies[choice];
  useLayoutEffect(() => {
    if (answer) response.current?.scrollIntoView({ block: "nearest" });
  }, [answer]);
  return (
    <>
      <h3>Pick your reply</h3>
      <div className="grid justify-items-end gap-2">
        {scene.replies.map(([text], index) => (
          <Button
            variant="ghost"
            className="min-h-11 rounded-2xl rounded-br-sm border border-selected-border bg-selected px-3.5 py-2 text-left text-sm text-selected-foreground hover:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:enabled:hover:text-primary-foreground"
            key={text}
            aria-pressed={choice === index}
            onClick={() => setChoice(index)}
          >
            {text}
            <Reply />
          </Button>
        ))}
      </div>
      <div
        className="cast-answer"
        ref={response}
        aria-live="polite"
        aria-atomic="true"
      >
        {answer ? (
          <Message
            key={answer[0]}
            prop={prop}
            from={answer[1]}
            line={answer[2]}
          />
        ) : (
          <em>{scene.aside}</em>
        )}
      </div>
    </>
  );
}

type Commentary = { enabled: boolean; toggle: () => void; disabled: boolean };

function CommentaryToggle({ enabled, toggle, disabled }: Commentary) {
  return (
    <Button
      variant="ghost"
      className="cast-toggle"
      aria-label="Cast commentary"
      disabled={disabled}
      aria-pressed={enabled}
      title={enabled ? "Hide cast commentary" : "Show cast commentary"}
      onClick={toggle}
    >
      {enabled ? <MessageCircleMore /> : <MessageCircleOff />}
    </Button>
  );
}

const margins = new Map(marginLines);
const quizzes = new Map(quizLines);

export function AtlasAside({
  topic,
  quiz,
  ...commentary
}: Commentary &
  ({ topic: string; quiz?: never } | { quiz: string; topic?: never })) {
  const line = quiz !== undefined ? quizzes.get(quiz) : margins.get(topic);
  return (
    <>
      <CommentaryToggle {...commentary} />
      {commentary.enabled && (
        <Message
          key={quiz !== undefined ? "quiz:" + quiz : "topic:" + topic}
          from="atlas"
          prop={quiz ? "cap" : "none"}
          line={line ?? "I had a line here. It’s gone off the page."}
        />
      )}
    </>
  );
}

export function Cast({
  speaker,
  enabled,
  toggle,
  disabled,
  scriptIndex,
  setScriptIndex,
}: Commentary & {
  speaker: Speaker;
  scriptIndex: number;
  setScriptIndex: (index: number) => void;
}) {
  const [chat, setChat] = useState(false);
  // A preference refresh can mute an open chat from another device.
  if (!enabled && chat) setChat(false);
  const script = scripts[scriptIndex]!;
  const scene = script[speaker];
  const position = `Script ${scriptIndex + 1} of ${scripts.length}`;
  const nextLabel = `Next script · Now playing ${script.title} (${position})`;
  function cycle(direction: number) {
    setScriptIndex((scriptIndex + direction + scripts.length) % scripts.length);
  }
  return (
    <>
      <div className="cast-tools">
        {enabled && (
          <Button
            variant="ghost"
            className="cast-toggle"
            aria-label={nextLabel}
            title={nextLabel}
            onClick={() => cycle(1)}
          >
            <Clapperboard />
          </Button>
        )}
        <CommentaryToggle
          enabled={enabled}
          toggle={toggle}
          disabled={disabled}
        />
      </div>
      {enabled && (
        <div
          className="cast-preview"
          aria-live={chat ? "off" : "polite"}
          aria-atomic="true"
        >
          <Message
            from={speaker}
            prop={script.prop}
            line={scene.line}
            reply={() => setChat(true)}
          />
        </div>
      )}
      {enabled && chat && (
        <Dialog title="Cast chat" close={() => setChat(false)}>
          <div className="script-picker">
            <Button
              variant="icon"
              aria-label="Previous script"
              onClick={() => cycle(-1)}
            >
              <ChevronLeft />
            </Button>
            <div aria-live="polite" aria-atomic="true">
              <span className="eyebrow">{position}</span>
              <strong>{script.title}</strong>
            </div>
            <Button
              variant="icon"
              aria-label="Next script"
              onClick={() => cycle(1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <div className="cast-chat">
            <Message from={speaker} line={scene.line} prop={script.prop} />
            <Conversation key={script.title} scene={scene} prop={script.prop} />
          </div>
        </Dialog>
      )}
    </>
  );
}

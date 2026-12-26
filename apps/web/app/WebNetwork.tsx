import type { Entry } from "@repo/knowledge-base";
import { edges } from "@repo/knowledge-base/network";
import { Artwork, hasArtwork } from "@repo/visualisations/Artwork";
import {
  Component,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useId,
} from "react";

import { requiredItem } from "./catalog";
import { maxNeighbours, neighbourhood, type Neighbours } from "./neighbourhood";

type Palette = readonly [string, string, string];
const lagoon = ["#65f7de", "#179b9d", "#083c60"] as const;
const violet = ["#d9b2ff", "#945ad8", "#382268"] as const;
const iris = ["#9dcfff", "#4b96e3", "#253665"] as const;
const honey = ["#ffe5a0", "#e79641", "#733446"] as const;
const rose = ["#ffb4bc", "#df677d", "#632557"] as const;
const green = ["#c5f8a5", "#5bc5a0", "#105263"] as const;

// Stylised visual keys. Colours and counts of decorative particles are not
// quantitative, and similar lymphocytes are distinguished by colour and name.
function palette(id: string, kind: string): Palette {
  if (
    [
      "bcell",
      "plasma",
      "memory-b",
      "bcr",
      "mhc",
      "mhc-i",
      "microfold",
    ].includes(id)
  )
    return lagoon;
  if (
    [
      "basophil",
      "mast-cell",
      "eosinophil",
      "macrophage",
      "adcc",
      "ige",
      "cd8",
    ].includes(id)
  )
    return rose;
  if (
    [
      "dendritic",
      "cdc1",
      "cdc2",
      "pdc",
      "fdc",
      "langerhans",
      "mait",
      "treg",
      "th17",
    ].includes(id)
  )
    return green;
  if (
    ["neutrophil", "monocyte", "ilc1", "th1", "inkt", "memory-t"].includes(id)
  )
    return iris;
  if (["nk", "ilc2", "th2", "gamma-delta"].includes(id)) return honey;
  if (kind === "Cell" || kind === "Receptor") return violet;
  if (kind === "Molecule" || kind === "Complex" || kind === "Structure")
    return honey;
  if (kind === "Organ" || kind === "Location" || kind === "Tissue") return iris;
  return lagoon;
}

const dendrites =
  "M-21-26 Q-18-22-17-31 L-15-47 -11-36 Q-8-28-3-31 L9-46 6-32 Q4-20 17-28 L32-38 25-24 Q18-13 31-16 L45-18 35-10 Q20 0 34 3 L49 9 30 12 Q22 14 29 24 L38 35 23 30 Q12 23 10 34 L5 49 -1 36 Q-6 22-13 34 L-23 42 -20 29 Q-16 20-30 22 L-46 26 -33 15 Q-23 8-35 5 L-49-2 -34-5 Q-21-8-30-17 L-42-27 -30-22Z";
const amoeba =
  "M-39-11 C-49-26-26-20-25-31 S-11-46 0-40 C13-34 25-44 29-34 Q31-24 38-25 C52-26 41-13 33-10 A9 9 0 0 0 36 6 C58 14 39 22 34 24 C24 29 28 44 14 41 S-5 50-16 42 Q-18 35-30 32 C-48 30-35 17-42 12 Q-55 0-39-11Z";
const bean = "M-22-3C-18-25 16-27 21-10C28 11 8 0 3 10S9 27-9 24Q-27 19-22-3Z";
const gland =
  "M-31-11 C-29-31-9-28 1-36 Q17-46 33-26 T37 14 Q32 27 16 31 C1 37-3 29-12 37 Q-30 44-33 24 C-49 14-43 0-31-11Z";
const lobes: Record<string, string> = {
  neutrophil:
    "M-19 8 Q-32-3-22-12 Q-15-19-9-10 L-3-13 Q-7-28 6-25 Q21-22 12-10 L16-4 Q31-7 26 9 Q22 23 11 16 Q4 11 12-1 L8-7 Q4-6-2-9 L-7-5 Q0 5-10 9Z",
  eosinophil:
    "M-19 12 Q-30 5-22-9 Q-13-24-3-13 Q2-7-2 0 L3 1 Q8-12 19-7 Q32 1 21 15 Q12 28 4 16 L2 5 -4 5Q-10 18-19 12Z",
  macrophage: bean,
  monocyte: bean,
  basophil: bean,
};
const branched = new Set(["cdc1", "cdc2", "dendritic", "fdc", "langerhans"]);
const granular = new Set([
  "mast-cell",
  "nk",
  "basophil",
  "eosinophil",
  "neutrophil",
  "cd8",
]);
const particles = Array.from({ length: 44 }, (_, i) => {
  const angle = i * 2.39996;
  const r = Math.sqrt(i + 1) * 5.35;
  return {
    x: Math.round(Math.cos(angle) * r),
    y: Math.round(Math.sin(angle) * r),
    size: 1.6 + (i % 4) * 0.52,
  };
});
function Cell({
  id,
  seed,
  body,
  nucleus,
}: {
  id: string;
  seed: number;
  body: string;
  nucleus: string;
}) {
  const branches = branched.has(id);
  const grain = granular.has(id);
  const plasma = id === "plasma";
  const halo = branches ? 0.63 : 1;
  const round =
    id === "macrophage"
      ? amoeba
      : branches
        ? dendrites
        : id === "microfold"
          ? gland
          : null;
  return (
    <>
      {round ? (
        <path
          d={round}
          fill={body}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <circle r="42" fill={body} stroke="currentColor" strokeWidth="2" />
          <circle
            r="39"
            fill="none"
            stroke="#fff"
            strokeWidth="1.3"
            strokeOpacity=".36"
          />
          <circle
            r="44"
            strokeDasharray={seed % 2 === 0 ? "2 5" : "1 4"}
            stroke="currentColor"
            fill="none"
            opacity=".8"
            strokeWidth="2.5"
          />
        </>
      )}
      <g transform={`rotate(${seed % 360}) scale(${halo})`}>
        {particles.map(({ x, y, size }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={grain ? size * 1.3 : size * 0.74}
            fill={
              i % 3 === 0 ? "#362250" : i % 3 === 1 ? "#ffffff" : "currentColor"
            }
            opacity={grain ? ".7" : ".43"}
          />
        ))}
        <g
          fill={nucleus}
          stroke="#efe2ff"
          strokeOpacity=".67"
          strokeWidth="1.25"
        >
          {lobes[id] ? (
            <path d={lobes[id]} />
          ) : (
            <circle
              cx={plasma ? -16 : -6}
              cy="3"
              r={plasma ? 17 : grain ? 18 : 24 + (seed % 5)}
            />
          )}
        </g>
        {!lobes[id] && (
          <g opacity=".45" fill="#c6a9ff">
            <circle r="5" cx="-13" cy="-4" />
            <circle r="2" cx="-18" cy="5" />
            <circle r="3" cx="-6" cy="9" />
          </g>
        )}
        {plasma &&
          [6, 11, 16, 21].map((x) => (
            <path
              key={x}
              d={`M${x}-22q17 19 0 44`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              opacity=".77"
            />
          ))}
        {grain &&
          particles
            .slice(5, 25)
            .map(({ x, y }, i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                fill={id === "eosinophil" ? "#ffc4ac" : "currentColor"}
                opacity=".7"
                r={id === "neutrophil" ? 1.5 : 2.6}
              />
            ))}
      </g>
      <path
        d="M-24-20Q-11-34 7-30"
        fill="none"
        stroke="#fff"
        opacity=".4"
        strokeLinecap="round"
        strokeWidth="3.5"
      />
    </>
  );
}

function Protein({ id, body }: { id: string; body: string }) {
  const count = id === "igm" ? 5 : id === "dimeric-iga" ? 2 : 1;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {Array.from({ length: count }, (_, i) => (
        <g
          key={i}
          transform={`rotate(${(i * 360) / count}) scale(${count === 5 ? 0.47 : count === 2 ? 0.62 : 1}) translate(0 ${count > 1 ? -42 : 0})`}
        >
          <path
            d="M-31-31L-8-5Q-4 0-4 6V35M31-31 8-5Q4 0 4 6V35"
            stroke={body}
            strokeWidth="9"
          />
          <path
            d="M-33-19L-17-2M33-19 17-2"
            stroke="currentColor"
            strokeWidth="6"
          />
          <path d="M-32-32l6 7m58-7-6 7" stroke="#fef0bf" strokeWidth="8" />
          <path d="M-8 9H8" stroke="#fff" strokeWidth="2" opacity=".7" />
        </g>
      ))}
    </g>
  );
}

function Tissue({
  id,
  body,
  nucleus,
}: {
  id: string;
  body: string;
  nucleus: string;
}) {
  if (id === "marrow")
    return (
      <g transform="rotate(32)">
        <path
          d="M-31-22C-47-35-23-54-12-38L12-38C23-54 47-35 31-22Q21 0 31 22C47 35 23 54 12 38L-12 38C-23 54-47 35-31 22Q-21 0-31-22Z"
          fill="#f2d6ad"
          stroke="#fff1d2"
          strokeWidth="2"
        />
        <rect x="-15" y="-33" width="30" height="66" rx="14" fill={nucleus} />
        {particles
          .filter((p) => Math.abs(p.x) < 12 && Math.abs(p.y) < 28)
          .map(({ x, y }, i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="4"
              fill={i % 2 ? "#f8888c" : "#ffd094"}
            />
          ))}
      </g>
    );
  if (id === "thymus")
    return (
      <g fill={body} stroke="currentColor" strokeWidth="1.4">
        {[1, -1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M3-18Q3-53 20-39C32-27 25-19 36-8 S49 14 41 23C36 41 12 48 6 29Q0 17 3-18Z" />
            <path
              d="M17-25Q9-6 30 17T11 24"
              fill="none"
              stroke="#e0b0fc"
              strokeWidth="7"
              opacity=".75"
            />
          </g>
        ))}
      </g>
    );
  if (["epithelium", "malt", "peyer-patch"].includes(id))
    return (
      <g transform="rotate(-12)">
        {[-2, -1, 0, 1, 2].map((n) => (
          <g key={n} transform={`translate(${n * 17},${n * n * 2})`}>
            <rect
              x="-8"
              y="-28"
              width="16"
              height="46"
              rx="7"
              fill={body}
              stroke="currentColor"
            />
            <ellipse rx="5" ry="9" fill={nucleus} />
          </g>
        ))}
        <path
          d="M-42 32Q0 17 42 32"
          stroke="#faac99"
          strokeWidth="5"
          fill="none"
        />
      </g>
    );
  return (
    <>
      <path
        d={gland}
        fill={id === "spleen" ? "#b84569" : body}
        stroke="currentColor"
        strokeWidth="2"
      />
      {particles.slice(2, 20).map(({ x, y, size }, i) => (
        <circle
          key={i}
          cx={x * 1.2}
          cy={y * 1.3}
          r={size * 1.85}
          fill={id === "spleen" ? "#fee0be" : nucleus}
          opacity=".82"
          stroke="currentColor"
        />
      ))}
    </>
  );
}

const immunoglobulins = new Set([
  "igm",
  "igd",
  "igg",
  "iga",
  "ige",
  "dimeric-iga",
  "antibody",
  "fab-fc",
]);
export function NetworkGlyph({ id, kind }: { id: string; kind: string }) {
  const uid = useId();
  const [rim, mid, shadow] = palette(id, kind);
  const seed = Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const body = `url(#${uid}body)`;
  const nucleus = `url(#${uid}core)`;
  if (hasArtwork(id)) return <Artwork name={id} x={-49} y={-49} size={98} />;
  const tissue = ["Location", "Tissue", "Organ"].includes(kind);
  const molecule = ["Receptor", "Molecule", "Complex", "Community"].includes(
    kind,
  );
  return (
    <g color={rim} aria-hidden="true">
      <defs>
        <radialGradient id={uid + "body"} cx=".35" cy=".29" r=".74">
          <stop stopColor={rim} />
          <stop offset=".6" stopColor={mid} />
          <stop offset="1" stopColor={shadow} />
        </radialGradient>
        <radialGradient id={uid + "core"} cx=".39" cy=".29" r=".75">
          <stop stopColor="#ac79ce" />
          <stop offset=".6" stopColor="#61418c" />
          <stop offset="1" stopColor="#261e52" />
        </radialGradient>
      </defs>
      {kind === "Cell" ? (
        <Cell id={id} seed={seed} body={body} nucleus={nucleus} />
      ) : tissue ? (
        <Tissue id={id} body={body} nucleus={nucleus} />
      ) : immunoglobulins.has(id) ? (
        <Protein id={id} body={body} />
      ) : molecule ? (
        <g transform={`rotate(${seed % 360})`}>
          {particles
            .slice(id === "mac" ? 6 : 0, 17)
            .map(({ x, y, size }, i) => (
              <circle
                key={i}
                cx={x * 1.7}
                cy={y * 1.7}
                r={size * 4.4}
                fill={body}
                stroke="currentColor"
                strokeOpacity=".7"
              />
            ))}
        </g>
      ) : (
        <g className="wn-constellation">
          {[0, 120, 240].map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path
                d="M-29-27A40 40 0 0 1 36-17"
                stroke="currentColor"
                fill="none"
                strokeWidth="3"
                opacity=".75"
              />
              <circle
                cy="-33"
                r="13"
                fill={body}
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </g>
          ))}
          <circle r="17" fill={nucleus} stroke="#c5afff" strokeWidth="2" />
        </g>
      )}
    </g>
  );
}

type NetworkProps = {
  links: Neighbours;
  highlightLesson: boolean;
  focus: string;
  catalog: Record<string, Entry>;
  inspect: (id: string) => void;
  showEdge: (index: number) => void;
};

function control(label: string, action: () => void) {
  return {
    role: "button",
    "aria-label": label,
    tabIndex: 0,
    onClick: action,
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        action();
      }
    },
  };
}

// Compact forms keep the label on the same side of the connection as the
// artwork. The full title is available to screen readers and on selection.
const shortTitles: Record<string, string> = {
  scid: "SCID",
  cdc1: "cDC1",
  cdc2: "cDC2",
  pdc: "Plasmacytoid DC",
  ilc1: "Group 1 ILC",
  ilc2: "Group 2 ILC",
  ilc3: "Group 3 ILC",
  "double-positive": "CD4+ CD8+ thymocyte",
  tfh: "Follicular helper T cell",
  fdc: "Follicular DC",
  "secondary-deficiency": "Acquired immune deficiency",
};
function wrap(text: string, limit: number) {
  const result: string[] = [];
  for (const word of text.split(" ")) {
    const line = result.at(-1);
    if (line && line.length + word.length + 1 <= limit)
      result[result.length - 1] = line + " " + word;
    else result.push(word);
  }
  return result;
}

const centre = { x: 420, y: 244 };
// Keep the incoming relationship in the same slot for dense topics.
// Leave room for two lines of topic text below each neighbouring glyph.
function slot(i: number, count: number) {
  const x = i % 2 === 0 ? 124 : 716;
  if (count < 3) return { x, y: 244 };
  if (count === 3 && i === 1) return { x, y: 244 };
  if (count < 5 || (count === 5 && i % 2)) return { x, y: i < 2 ? 124 : 363 };
  return { x, y: i < 2 ? 260 : i < 4 ? 93 : 428 };
}

type Emphasis = "Previous" | "Lesson" | undefined;
function accent(emphasis: Emphasis) {
  return emphasis === "Previous" ? "#ffce87" : "#62efe2";
}

function Link({
  emphasis,
  i,
  count,
  index,
  focus,
  catalog,
  showEdge,
}: Pick<NetworkProps, "focus" | "catalog" | "showEdge"> & {
  emphasis: Emphasis;
  i: number;
  count: number;
  index: number;
}) {
  const edge = edges[index]!;
  const neighbour = slot(i, count);
  const outgoing = focus === edge.from;
  const dx = neighbour.x - centre.x,
    dy = neighbour.y - centre.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const unitX = dx / length,
    unitY = dy / length;
  const near = [centre.x + unitX * 89, centre.y + unitY * 89];
  const far = [neighbour.x - unitX * 59, neighbour.y - unitY * 59];
  const [start, end] = outgoing ? [near, far] : [far, near];
  const line = "M" + start.join(" ") + "L" + end.join(" ");
  // Centre the phrase in the visible stroke, leaving room at either end
  // for the arrowhead even on horizontal links.
  const position = (length + 89 - 59) / (length * 2);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + (outgoing ? 0 : 180);
  const color = emphasis ? accent(emphasis) : outgoing ? "#79efda" : "#c7afff";
  const lines = wrap(edge.label, 12);
  const half = lines.length === 1 ? 20 : lines.length === 2 ? 27 : 37;
  const name =
    requiredItem(catalog, edge.from).title +
    " " +
    edge.label +
    " " +
    requiredItem(catalog, edge.to).title;
  return (
    <g
      {...control(name + ", connection evidence", () => showEdge(index))}
      className="wn-link"
      aria-haspopup="dialog"
      aria-description="View supporting passages and limits."
      color={color}
      data-edge={index}
    >
      <title>{name}</title>
      <path d={line} stroke="transparent" strokeWidth="38" fill="none" />
      <path
        d={line}
        stroke="currentColor"
        strokeWidth={emphasis ? 4 : 2}
        fill="none"
        strokeOpacity={emphasis ? 1 : 0.72}
      />
      <path
        d={line}
        className="wn-signal"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
        pathLength="100"
        strokeDasharray="1 100"
      />
      <path
        d="M0 0L-14-6L-11 0L-14 6Z"
        fill="currentColor"
        transform={`translate(${end.join(" ")}) rotate(${angle.toFixed(3)})`}
      />
      <g
        transform={`translate(${centre.x + dx * position} ${centre.y + dy * position})`}
      >
        <rect
          x="-56"
          y={-half}
          width="112"
          height={half * 2}
          rx="15"
          fill="#122338"
          stroke="currentColor"
          strokeWidth={emphasis ? 2 : 1}
          strokeOpacity={emphasis ? 1 : 0.55}
        />
        <text fill="currentColor" fontWeight="600" fontSize="16">
          {lines.map((l, n) => (
            <tspan
              key={n}
              x="0"
              y={5 + (n - (lines.length - 1) / 2) * 18}
              textLength={l.length >= 12 ? 99 : undefined}
              lengthAdjust="spacingAndGlyphs"
            >
              {n > 0 ? " " : ""}
              {l}
            </tspan>
          ))}
        </text>
      </g>
    </g>
  );
}

function Vertex({
  emphasis,
  id,
  entry,
  x,
  y,
  selected,
  inspect,
}: {
  emphasis?: Emphasis;
  id: string;
  entry: Entry;
  x: number;
  y: number;
  selected: boolean;
  inspect: (id: string) => void;
}) {
  const r = selected ? 77 : 42;
  const color = palette(id, entry.kind)[0];
  const label = shortTitles[id] ?? entry.title;
  const lines = wrap(label, 16);
  const accessible =
    (emphasis ? emphasis + " " : "") +
    (label === entry.title ? label : label + " · " + entry.title);
  return (
    <g
      transform={`translate(${x} ${y})`}
      color={color}
      className="wn-node"
      data-inspect={id}
      aria-description={entry.kind}
      data-emphasis={emphasis}
      {...control(accessible, () => inspect(id))}
      aria-current={selected ? "true" : undefined}
      data-focus={selected ? id : undefined}
    >
      <title>{accessible}</title>
      <circle
        r={r + 6}
        fill="currentColor"
        fillOpacity=".08"
        stroke="currentColor"
        strokeOpacity={selected ? 1 : 0.5}
        className="wn-halo"
      />
      <circle
        r={r + 10}
        fill="none"
        stroke="currentColor"
        pathLength="100"
        opacity={selected ? 1 : 0.5}
        strokeDasharray={selected ? "6 19" : "0.4 2.1"}
        strokeWidth={selected ? 3 : 2}
        strokeLinecap="round"
        className="wn-track"
      />
      <g transform={`scale(${r / 50})`}>
        <g className="wn-glyph">
          <NetworkGlyph id={id} kind={entry.kind} />
        </g>
      </g>
      {emphasis && (
        <g className="wn-badge" transform="translate(0 -45)">
          <rect
            x="-47"
            y="-13"
            width="94"
            height="26"
            rx="13"
            fill="#102037"
            stroke={accent(emphasis)}
          />
          <text y="5" fill={accent(emphasis)} fontSize="16" fontWeight="700">
            {emphasis}{" "}
          </text>
        </g>
      )}
      <text
        fontSize={selected ? 24 : 20}
        fontWeight="700"
        fill={selected ? "currentColor" : "#f2f7ff"}
      >
        {lines.map((l, n) => (
          <tspan
            key={n}
            x="0"
            y={selected ? 121 + n * 26 : 73 + n * 22}
            textLength={l.length > 14 ? (selected ? 200 : 156) : undefined}
            lengthAdjust="spacingAndGlyphs"
          >
            {n > 0 ? " " : ""}
            {l}
          </tspan>
        ))}
      </text>
    </g>
  );
}

// Keep both live vertices in the new camera's coordinate system, including
// when the old view was zoomed or panned.
function position(box: DOMRect, inverse: DOMMatrix) {
  return new DOMPoint(
    box.left + box.width / 2,
    box.top + box.height / 2,
  ).matrixTransform(inverse);
}

function moveVertex(
  node: SVGGElement,
  from: DOMPoint,
  to: DOMPoint,
  scale: number,
  bend: number,
  zoom: number,
) {
  const frames = Array.from({ length: 9 }, (_, index) => {
    const t = index / 8;
    const x = from.x + (to.x - from.x) * t;
    // A zoomed starting layout crosses later in the move. Weight the
    // curvature by the remaining camera scale to keep clearance at crossing.
    const cameraScale = zoom * (1 - t) + t;
    const offset = (bend * 4 * t * (1 - t) * zoom) / cameraScale;
    const y = from.y + (to.y - from.y) * t + offset;
    const size = scale + (1 - scale) * t;
    return { transform: `translate(${x}px, ${y}px) scale(${size})` };
  });
  return node.animate(frames, {
    duration: 540,
    easing: "cubic-bezier(0.35, 0.1, 0.2, 1)",
  });
}

type TransitionProps = {
  root: RefObject<HTMLElement | null>;
  paused: boolean;
  focus: string;
  previousTopic: string | undefined;
  lessonTopics: readonly string[] | undefined;
  children: (links: Neighbours) => ReactNode;
};

type Hop = {
  focus: string;
  previousTopic: string | undefined;
  incoming: string | undefined;
};

// The browser and the atlas's Back control restore an earlier trail. Keep
// its next return point separate from the topic that just left the centre.
export class NetworkTransition extends Component<
  TransitionProps,
  Hop,
  Snapshot | null
> {
  override state: Hop = {
    focus: this.props.focus,
    previousTopic: this.props.previousTopic,
    incoming: this.props.previousTopic,
  };
  private cancel?: (() => void) | undefined;

  static getDerivedStateFromProps(
    { focus, previousTopic }: TransitionProps,
    last: Hop,
  ) {
    if (last.focus === focus && last.previousTopic === previousTopic)
      return null;
    return {
      focus,
      previousTopic,
      incoming: last.previousTopic === focus ? last.focus : previousTopic,
    };
  }

  // This boundary survives the keyed diagram. Capture its live geometry
  // immediately before React replaces it, regardless of how we got here.
  override getSnapshotBeforeUpdate(last: TransitionProps) {
    const { root, focus, paused } = this.props;
    if (
      !root.current ||
      last.focus === focus ||
      this.state.incoming !== last.focus ||
      paused ||
      !window.matchMedia("(prefers-reduced-motion: no-preference)").matches
    )
      return null;
    return snapshot(root.current, focus);
  }

  override componentDidUpdate(
    last: TransitionProps,
    _old: Hop,
    start?: Snapshot | null,
  ) {
    if (last.focus === this.props.focus && last.paused === this.props.paused)
      return;
    this.cancel?.();
    const root = this.props.root.current;
    this.cancel = start && root ? animatePair(root, start) : undefined;
  }

  override componentWillUnmount() {
    this.cancel?.();
  }

  override render() {
    const { focus, previousTopic, lessonTopics, children } = this.props;
    return children(
      neighbourhood(focus, this.state.incoming, lessonTopics, previousTopic),
    );
  }
}

type Snapshot = {
  box: DOMRect;
  centreBox: DOMRect;
  camera: DOMMatrix;
  backdrop: SVGGElement;
};

function snapshot(root: HTMLElement, id: string): Snapshot | null {
  const stage = root.querySelector<SVGGElement>(".wn-stage");
  const camera = stage?.getScreenCTM();
  const selector = `.wn-node[data-inspect="${CSS.escape(id)}"]`;
  const box = stage
    ?.querySelector(selector + " .wn-halo")
    ?.getBoundingClientRect();
  const centreBox = stage
    ?.querySelector(".wn-node[aria-current] .wn-halo")
    ?.getBoundingClientRect();
  if (!stage || !camera || !box?.width || !centreBox?.width) return null;

  // Only the two live nodes move. The outgoing network is decorative and must
  // never receive focus, catch a tap or participate in the next selection.
  const backdrop = stage.cloneNode(true) as SVGGElement;
  backdrop.querySelector(selector)?.remove();
  backdrop.querySelector(".wn-node[aria-current]")?.remove();
  backdrop.setAttribute("class", "wn-exit");
  backdrop.setAttribute("aria-hidden", "true");
  for (const control of backdrop.querySelectorAll('[role="button"]')) {
    control.removeAttribute("tabindex");
    control.removeAttribute("role");
    control.removeAttribute("data-focus");
    control.removeAttribute("data-edge");
    control.removeAttribute("data-inspect");
  }
  return { box, centreBox, camera, backdrop };
}

function animatePair(root: HTMLElement, start: Snapshot) {
  const svg = root.querySelector<SVGSVGElement>(".wn");
  const stage = svg?.querySelector<SVGGElement>(".wn-stage");
  const node = stage?.querySelector<SVGGElement>(".wn-node[aria-current]");
  const previous = stage?.querySelector<SVGGElement>(
    '.wn-node[data-emphasis="Previous"]',
  );
  if (!svg || !stage || !node || !previous) return;

  // Suppress the normal camera entrance before measuring the destination.
  svg.style.animation = "none";
  stage.style.animation = "none";
  const inverse = svg.getScreenCTM()?.inverse();
  const target = node.querySelector(".wn-halo")?.getBoundingClientRect();
  const previousTarget = previous
    .querySelector(".wn-halo")
    ?.getBoundingClientRect();
  if (!inverse || !target?.width || !previousTarget?.width) return;

  const { backdrop, box, centreBox, camera } = start;
  backdrop.style.transform = inverse.multiply(camera).toString();
  stage.before(backdrop);
  const exit = backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 180,
    easing: "ease-out",
    fill: "forwards",
  });
  exit.onfinish = () => backdrop.remove();

  const from = position(box, inverse);
  const to = position(target, inverse);
  const old = position(centreBox, inverse);
  const slot = position(previousTarget, inverse);
  // When the two topics trade sides, bow their paths apart. Otherwise
  // both can travel directly to their destinations without crossing.
  const swap = (from.x - old.x) * (to.x - slot.x) < 0;
  const zoom = centreBox.width / target.width;
  // Compare the two layouts in unzoomed diagram units.
  const separation = ((from.y - old.y) / zoom + to.y - slot.y) / 2;
  const clearance = 210;
  const arc = swap
    ? ((separation < 0 ? -1 : 1) *
        Math.max(0, clearance - Math.abs(separation))) /
      2
    : 0;
  const move = moveVertex(node, from, to, box.width / target.width, arc, zoom);
  const retreat = moveVertex(
    previous,
    old,
    slot,
    centreBox.width / previousTarget.width,
    -arc,
    zoom,
  );
  const badge = previous
    .querySelector(".wn-badge")
    ?.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: 325,
      duration: 180,
      fill: "backwards",
    });
  const enter = stage.querySelector(".wn-connections")?.animate(
    [
      { opacity: 0, pointerEvents: "none" },
      { opacity: 1, pointerEvents: "auto" },
    ],
    { delay: 145, duration: 300, easing: "ease-out", fill: "backwards" },
  );

  // A pause or another selection should settle the live diagram immediately.
  return () => {
    exit.cancel();
    backdrop.remove();
    move.cancel();
    retreat.cancel();
    badge?.cancel();
    enter?.cancel();
  };
}

export function WebNetwork({
  focus,
  catalog,
  inspect,
  showEdge,
  links,
  highlightLesson,
}: NetworkProps) {
  const visible = links.slice(0, maxNeighbours);
  const entry = requiredItem(catalog, focus);
  return (
    <svg
      className="wn"
      width="100%"
      height="100%"
      viewBox="0 0 840 560"
      // SVG needs an explicit group role to expose its interactive children.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      textAnchor="middle"
      aria-label={entry.title + " network"}
    >
      <desc>
        Arrows read from the starting topic through the linking phrase to the
        arrowhead. Select a link for its evidence. Colours and symbols are
        illustrative.
      </desc>
      <g className="wn-stage">
        <Vertex
          id={focus}
          entry={entry}
          {...centre}
          selected
          inspect={inspect}
        />
        {/* The previous topic moves with the centre, outside the group
            that fades in around them. It always occupies the first slot. */}
        {visible[0]?.previous && (
          <Vertex
            id={visible[0].id}
            entry={requiredItem(catalog, visible[0].id)}
            emphasis="Previous"
            {...slot(0, visible.length)}
            selected={false}
            inspect={inspect}
          />
        )}
        <g className="wn-connections">
          {visible.map(({ index, id, previous, lesson }, i) => {
            const emphasis = previous
              ? "Previous"
              : highlightLesson && lesson && i < (visible[0]?.previous ? 3 : 2)
                ? "Lesson"
                : undefined;
            return (
              <g key={index}>
                <Link
                  emphasis={emphasis}
                  focus={focus}
                  catalog={catalog}
                  i={i}
                  index={index}
                  count={visible.length}
                  showEdge={showEdge}
                />
                {!previous && (
                  <Vertex
                    emphasis={emphasis}
                    id={id}
                    entry={requiredItem(catalog, id)}
                    {...slot(i, visible.length)}
                    selected={false}
                    inspect={inspect}
                  />
                )}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

import { createContext, type KeyboardEvent, useContext, useId } from "react";

import { Artwork } from "./Artwork.js";
import { amber, aqua, lilac } from "./artwork/Molecules.js";

type DetailProps = {
  view: "anatomy" | "mechanism";
  step: number;
  focus: string;
  inspect: (id: string) => void;
};

const Selection = createContext("");

const white = "#eef4ff";
const outline =
  "M206 271C196 165 274 82 398 69C511 57 635 104 646 195C657 280 552 254 556 323C560 381 590 444 486 474C366 508 218 427 206 271Z";

function Definitions() {
  return (
    <defs>
      <radialGradient id="ir-node" cx=".49" cy=".46" r=".55">
        <stop stopColor="#574478" />
        <stop offset=".46" stopColor="#30274c" />
        <stop offset=".85" stopColor="#193249" />
        <stop offset="1" stopColor="#43677e" />
      </radialGradient>
      <radialGradient id="ir-follicle" cx=".42" cy=".38" r=".67">
        <stop stopColor="#328e92" />
        <stop offset=".65" stopColor="#1c596c" />
        <stop offset="1" stopColor="#102d42" />
      </radialGradient>
      {(
        [
          ["b", aqua, "#135364"],
          ["t", lilac, "#543688"],
        ] as const
      ).map(([id, color, shadow]) => (
        <g key={id}>
          <radialGradient id={`ir-${id}-body`} cx=".98" cy=".53" r=".88">
            <stop stopColor={color} stopOpacity=".22" />
            <stop offset=".45" stopColor={shadow} stopOpacity=".52" />
            <stop offset="1" stopColor={shadow} stopOpacity=".12" />
          </radialGradient>
          <radialGradient id={`ir-${id}-halo`}>
            <stop stopColor={color} stopOpacity=".23" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </radialGradient>
          <g id={`ir-${id}-lipid`} stroke={color}>
            <path
              d="M-12 -1.7L-6 -2L0 -1 M-12 1.7L-6 1L0 2M12 -1.7L6 -2L1 -1M12 1.7L6 2L1 1"
              opacity=".58"
              fill="none"
              strokeWidth="1.5"
            />
            <circle cx="-14" r="3.1" fill={shadow} />
            <circle cx="14" r="3.1" fill={shadow} />
          </g>
        </g>
      ))}
      <linearGradient id="ir-fade" x2="0" y2="1">
        <stop stopColor="white" stopOpacity="0" />
        <stop offset=".2" stopColor="white" />
        <stop offset=".8" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <mask
        id="ir-membrane-mask"
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="840"
        height="560"
      >
        <rect width="840" height="560" fill="url(#ir-fade)" />
      </mask>
      <pattern
        id="ir-tissue"
        patternUnits="userSpaceOnUse"
        width="35"
        height="29"
      >
        <path
          d="M3 9Q4 0 12 3T14 15Q4 18 3 9M24 24Q17 16 24 13T33 20Q32 26 24 24"
          fill="none"
          stroke="#bce3ff"
          opacity=".14"
        />
      </pattern>
    </defs>
  );
}

// Labels provide keyboard access to the matching pointer targets. The two
// highlighted cells in Anatomy are themselves buttons, without extra callouts.
function artworkTarget(id: string, inspect: DetailProps["inspect"]) {
  return {
    "data-inspect": id,
    cursor: "pointer",
    onClick: () => inspect(id),
  };
}

function control(id: string, text: string, inspect: DetailProps["inspect"]) {
  return {
    ...artworkTarget(id, inspect),
    role: "button",
    "aria-label": text,
    tabIndex: 0,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inspect(id);
      }
    },
  };
}

// The segmented circles are reading cues, outside the interaction tree.
// Their phase numbers follow the captions in the atlas player.
function Spotlight({
  phase,
  x,
  y,
  r,
  colour,
}: {
  phase: 0 | 1 | 2;
  x: number;
  y: number;
  r: number;
  colour: string;
}) {
  return (
    <circle
      className="ir-spotlight"
      data-cue={phase}
      pointerEvents="none"
      cx={x}
      cy={y}
      r={r}
      opacity="0"
      fill="none"
      stroke={colour}
      strokeWidth="3"
      strokeLinecap="round"
      pathLength="100"
      strokeDasharray="8 17"
    />
  );
}

function Label({
  phase,
  id,
  text,
  x,
  y,
  width,
  colour,
  line,
  inspect,
}: {
  id: string;
  phase?: 0 | 1 | 2;
  text: string;
  x: number;
  y: number;
  width: number;
  colour: string;
  line?: string;
  inspect: DetailProps["inspect"];
}) {
  const focus = useContext(Selection);
  const selected = focus === id && (id !== "location" || text === "T–B border");
  return (
    <g
      className="ir-callout"
      data-cue={phase}
      data-focus={selected ? id : undefined}
      aria-current={selected || undefined}
      {...control(id, text, inspect)}
    >
      {line && (
        <path
          d={line}
          fill="none"
          stroke={colour}
          strokeOpacity=".78"
          strokeWidth="1.55"
          strokeLinejoin="round"
        />
      )}
      <rect
        x={x - width / 2}
        y={y - 24}
        width={width}
        height="48"
        rx="14"
        fill="#0c1729"
        fillOpacity=".87"
        stroke={colour}
        strokeOpacity=".4"
      />
      <text
        x={x}
        y={y + 8}
        fontSize="22"
        fontWeight="600"
        textAnchor="middle"
        fill={white}
      >
        {text}
      </text>
    </g>
  );
}

function Anatomy({ inspect }: Pick<DetailProps, "inspect">) {
  const focus = useContext(Selection);
  return (
    <>
      <g aria-hidden="true">
        <ellipse
          cx="433"
          cy="279"
          rx="354"
          ry="265"
          fill="url(#ir-b-halo)"
          opacity=".55"
        />
        <path d={outline} stroke="#50788b" strokeWidth="20" fill="#0e2336" />
        <path
          d={outline}
          stroke="#142635"
          strokeWidth="16"
          fill="url(#ir-node)"
        />
        <path
          d={outline}
          stroke="#aed2ec"
          strokeWidth="1.5"
          fill="url(#ir-tissue)"
          opacity=".78"
        />
        <path
          d="M543 165C588 229 463 237 513 352C551 439 358 434 329 321C309 255 364 252 411 232C467 207 492 101 543 165"
          className="ir-zone"
          fill="url(#ir-t-halo)"
        />
        <g {...artworkTarget("location", inspect)}>
          {(
            [
              [309, 182, 55, 43, -35],
              [405, 150, 62, 54, -8],
              [514, 146, 45, 36, 19],
              [583, 200, 40, 33, 40],
              [273, 277, 49, 41, 92],
              [318, 375, 54, 44, 55],
              [419, 419, 52, 40, 9],
              [506, 406, 34, 32, -30],
            ] as const
          ).map(([x, y, rx, ry, angle]) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(${angle})`}>
              <ellipse
                rx={rx}
                ry={ry}
                className="ir-follicle"
                fill="url(#ir-follicle)"
                stroke={aqua}
                strokeOpacity=".55"
                strokeWidth="1.5"
              />
              <ellipse rx={rx - 3} ry={ry - 3} fill="url(#ir-tissue)" />
              <path
                d={`M${-rx + 7} -5A${rx - 7} ${ry - 7} 0 0 1 4 ${-ry + 7}`}
                fill="none"
                stroke={aqua}
                strokeOpacity=".55"
                strokeWidth="2"
              />
            </g>
          ))}
        </g>
        <Spotlight phase={0} x={309} y={182} r={52} colour={aqua} />
        <Spotlight phase={1} x={423} y={325} r={50} colour={lilac} />
        <Spotlight phase={2} x={406} y={220} r={65} colour={white} />
        <circle
          cx="406"
          cy="220"
          r="56"
          fill="#061525"
          fillOpacity=".53"
          stroke="#e2efff"
          strokeDasharray="4 5"
          strokeWidth="1.8"
        />
        <circle
          cx="406"
          cy="220"
          r="61"
          fill="none"
          stroke="#eef4ff"
          strokeOpacity=".25"
        />
      </g>
      {(
        [
          ["bcell", "B cell", 372, 182],
          ["tcell", "Helper T cell", 396, 214],
        ] as const
      ).map(([id, label, x, y]) => (
        <g
          key={id}
          className="ir-cell"
          data-focus={id === focus ? id : undefined}
          aria-current={id === focus || undefined}
          {...control(id, label, inspect)}
        >
          <title>{label}</title>
          <Artwork name={id} size={44} x={x} y={y} />
          <circle cx={x + 22} cy={y + 22} r="22" fill="transparent" />
        </g>
      ))}
      <Label
        inspect={inspect}
        id="location"
        phase={0}
        text="B-cell follicle"
        x={116}
        y={151}
        width={172}
        colour={aqua}
        line="M292 179L246 151H201"
      />
      <Label
        inspect={inspect}
        id="location"
        phase={2}
        text="T–B border"
        x={731}
        y={121}
        width={165}
        colour={white}
        line="M451 184L553 121H649"
      />
      <Label
        inspect={inspect}
        id="priming"
        phase={1}
        text="T-cell zone"
        x={704}
        y={371}
        width={158}
        colour={lilac}
        line="M448 308L566 371H626"
      />
      <Label
        inspect={inspect}
        id="location"
        text="Lymph node"
        x={420}
        y={522}
        width={176}
        colour="#a3bfdf"
      />
    </>
  );
}

// One curved lipid bilayer, mirrored for the T cell. All receptor stems cross it.
function Membrane({ type, edge }: { type: "b" | "t"; edge: number }) {
  const x = type === "b" ? edge : 840 - edge;
  return (
    <g
      mask="url(#ir-membrane-mask)"
      transform={type === "t" ? "translate(840 0) scale(-1 1)" : undefined}
    >
      <path
        d={`M0 0H${x - 112}Q${x + 112} 280 ${x - 112} 560H0Z`}
        fill={`url(#ir-${type}-body)`}
      />
      <path
        d={`M${x - 112} 0Q${x + 112} 280 ${x - 112} 560`}
        stroke={type === "b" ? aqua : lilac}
        opacity=".15"
        strokeWidth="28"
        fill="none"
      />
      {Array.from({ length: 65 }, (_, i) => {
        const y = (i - 32) * 8.5;
        const angle = (Math.atan(y / 350) * 180) / Math.PI;
        return (
          <use
            key={i}
            href={`#ir-${type}-lipid`}
            transform={`translate(${(x - (y * y) / 700).toFixed(2)} ${280 + y}) rotate(${angle.toFixed(2)})`}
          />
        );
      })}
    </g>
  );
}

function Display({
  x,
  inspect,
}: {
  x: number;
  inspect: DetailProps["inspect"];
}) {
  return (
    <g transform={`translate(${x} 280)`}>
      <g {...artworkTarget("mhc", inspect)}>
        <Artwork name="mhc" />
      </g>
      <g {...artworkTarget("peptide", inspect)}>
        <Artwork name="peptide" transform="translate(177 0)" />
      </g>
    </g>
  );
}

function Contact({ inspect }: Pick<DetailProps, "inspect">) {
  return (
    <>
      <g aria-hidden="true">
        <Membrane edge={236} type="b" />
        <Display x={236} inspect={inspect} />
        <g className="ir-helper">
          <Membrane edge={605} type="t" />
          <g
            transform="translate(605 280) scale(-1 1)"
            {...artworkTarget("tcr", inspect)}
          >
            <Artwork name="tcr" />
          </g>
        </g>
        <Spotlight phase={0} x={370} y={280} r={89} colour={aqua} />
        <Spotlight phase={1} x={418} y={280} r={73} colour={amber} />
        <Spotlight phase={2} x={420} y={280} r={119} colour={lilac} />
      </g>
      <Label
        inspect={inspect}
        id="bcell"
        phase={2}
        text="B cell"
        x={103}
        y={280}
        width={103}
        colour={aqua}
      />
      <Label
        inspect={inspect}
        id="tcell"
        phase={2}
        text="Helper T cell"
        x={731}
        y={280}
        width={171}
        colour={lilac}
      />
      <Label
        inspect={inspect}
        id="mhc"
        phase={0}
        text="MHC II"
        x={302}
        y={124}
        width={111}
        colour={aqua}
        line="M339 237L302 181V147"
      />
      <Label
        inspect={inspect}
        id="tcr"
        phase={1}
        text="T-cell receptor"
        x={518}
        y={124}
        width={198}
        colour={lilac}
        line="M481 222L518 178V147"
      />
      <Label
        inspect={inspect}
        id="peptide"
        phase={0}
        text="Peptide"
        x={413}
        y={434}
        width={130}
        colour={amber}
        line="M413 322V411"
      />
    </>
  );
}

function Capture({ inspect }: Pick<DetailProps, "inspect">) {
  return (
    <>
      <g aria-hidden="true">
        <Membrane edge={238} type="b" />
        <g transform="translate(238 280)" {...artworkTarget("bcr", inspect)}>
          <Artwork name="bcr" />
        </g>
        <g className="ir-protein">
          <Artwork
            name="antigen"
            x={478}
            y={48}
            size={234}
            {...artworkTarget("antigen", inspect)}
          />
          <Spotlight phase={0} x={595} y={165} r={112} colour={amber} />
        </g>
        <Spotlight phase={1} x={356} y={280} r={121} colour={aqua} />
        <Spotlight phase={2} x={511} y={158} r={42} colour={amber} />
      </g>
      <Label
        inspect={inspect}
        id="bcell"
        text="B cell"
        x={112}
        y={280}
        width={107}
        colour={aqua}
      />
      <Label
        inspect={inspect}
        id="bcr"
        phase={1}
        text="B-cell receptor"
        x={327}
        y={124}
        width={197}
        colour={aqua}
        line="M351 240L327 192V147"
      />
      <Label
        inspect={inspect}
        id="antigen"
        phase={0}
        text="Protein antigen"
        x={678}
        y={354}
        width={207}
        colour={amber}
        line="M610 247L678 303V331"
      />
    </>
  );
}

function Processing({ inspect }: Pick<DetailProps, "inspect">) {
  return (
    <>
      <g aria-hidden="true">
        <Membrane edge={462} type="b" />
        <g {...artworkTarget("processing", inspect)}>
          <circle
            cx="227"
            cy="270"
            r="122"
            fill="url(#ir-b-halo)"
            stroke={aqua}
            strokeWidth="1.5"
            strokeOpacity=".66"
          />
          <circle
            cx="227"
            cy="270"
            r="113"
            fill="#122636"
            stroke={aqua}
            strokeOpacity=".36"
            strokeWidth="3"
          />
          <g className="ir-intact" pointerEvents="none" opacity="0">
            <Artwork name="antigen" x={137} y={180} size={180} />
          </g>
          <g className="ir-fragments">
            <Artwork
              name="peptide"
              transform="translate(203 213) rotate(68) scale(.8)"
            />
            <Artwork
              name="peptide"
              transform="translate(163 283) rotate(-23) scale(.58)"
            />
            <Artwork
              name="peptide"
              transform="translate(237 271) rotate(-51)"
            />
            <Artwork
              name="peptide"
              transform="translate(226 338) rotate(99) scale(.7)"
            />
            <Artwork
              name="peptide"
              transform="translate(295 243) rotate(12) scale(.6)"
            />
          </g>
        </g>
        <Display x={462} inspect={inspect} />
        <Spotlight phase={0} x={227} y={270} r={131} colour={amber} />
        <Spotlight phase={1} x={639} y={280} r={64} colour={amber} />
        <Spotlight phase={2} x={544} y={280} r={126} colour={aqua} />
      </g>
      <Label
        inspect={inspect}
        id="bcell"
        text="B cell"
        x={260}
        y={462}
        width={103}
        colour={aqua}
      />
      <Label
        inspect={inspect}
        id="processing"
        phase={0}
        text="Protein fragments"
        x={208}
        y={84}
        width={240}
        colour={amber}
        line="M208 109V180"
      />
      <Label
        inspect={inspect}
        id="mhc"
        phase={2}
        text="MHC II"
        x={557}
        y={124}
        width={111}
        colour={aqua}
        line="M576 239L557 185V147"
      />
      <Label
        inspect={inspect}
        id="peptide"
        phase={1}
        text="Peptide"
        x={696}
        y={410}
        width={130}
        colour={amber}
        line="M639 323L696 363V387"
      />
    </>
  );
}

export default function Detail({ view, step, inspect, focus }: DetailProps) {
  const id = useId();
  const [Scene, title, description] =
    view === "anatomy"
      ? [
          Anatomy,
          "Lymph node cross-section",
          "The highlighted B cell and helper T cell meet where the B-cell follicle borders the T-cell zone.",
        ]
      : step === 2
        ? [
            Capture,
            "Antigen capture",
            "A B-cell receptor binds a patch on the intact, folded protein.",
          ]
        : step === 3
          ? [
              Processing,
              "Processing and presentation",
              "The B cell breaks the protein into peptides and displays one of these fragments on MHC II at its surface.",
            ]
          : [
              Contact,
              "Recognition at the cell surface",
              "The B cell on the left displays a peptide bound to MHC II. The helper T-cell receptor on the right binds this combination.",
            ];
  return (
    <svg
      viewBox="0 0 840 560"
      width="100%"
      height="100%"
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
    >
      <title id={`${id}-title`}>{title}</title>
      <desc id={`${id}-desc`}>
        {description} Schematic, not to scale. Select a label to inspect it.
      </desc>
      <Definitions />
      <Selection.Provider value={focus}>
        <Scene inspect={inspect} />
      </Selection.Provider>
    </svg>
  );
}

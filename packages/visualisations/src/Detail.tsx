import { useId } from "react";

type DetailProps = {
  view: "anatomy" | "mechanism";
  step: number;
  vector: boolean;
  inspect: (id: string) => void;
};

const aqua = "#4ce1d0";
const lilac = "#bc91ff";
const amber = "#ffb74e";
const white = "#eef4ff";
const outline =
  "M206 271C196 165 274 82 398 69C511 57 635 104 646 195C657 280 552 254 556 323C560 381 590 444 486 474C366 508 218 427 206 271Z";

function Definitions() {
  return (
    <defs>
      <radialGradient id="ig-node" cx=".49" cy=".46" r=".55">
        <stop stopColor="#574478" />
        <stop offset=".46" stopColor="#30274c" />
        <stop offset=".85" stopColor="#193249" />
        <stop offset="1" stopColor="#43677e" />
      </radialGradient>
      <radialGradient id="ig-follicle" cx=".42" cy=".38" r=".67">
        <stop stopColor="#328e92" />
        <stop offset=".65" stopColor="#1c596c" />
        <stop offset="1" stopColor="#102d42" />
      </radialGradient>
      <radialGradient id="ig-amber" cx=".31" cy=".21" r=".8">
        <stop stopColor="#ffedba" />
        <stop offset=".48" stopColor={amber} />
        <stop offset="1" stopColor="#ad550e" />
      </radialGradient>
      {(
        [
          ["b", aqua, "#135364"],
          ["t", lilac, "#543688"],
        ] as const
      ).map(([id, color, shadow]) => (
        <g key={id}>
          <radialGradient id={`ig-${id}-body`} cx=".98" cy=".53" r=".88">
            <stop stopColor={color} stopOpacity=".22" />
            <stop offset=".45" stopColor={shadow} stopOpacity=".52" />
            <stop offset="1" stopColor={shadow} stopOpacity=".12" />
          </radialGradient>
          <linearGradient id={`ig-${id}-domain`} x1="0" x2=".28" y1="0" y2="1">
            <stop stopColor={color} />
            <stop offset=".37" stopColor={shadow} />
            <stop offset=".88" stopColor={shadow} />
            <stop offset="1" stopColor={color} stopOpacity=".75" />
          </linearGradient>
          <radialGradient id={`ig-${id}-halo`}>
            <stop stopColor={color} stopOpacity=".23" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </radialGradient>
          <g id={`ig-${id}-lipid`} stroke={color}>
            <path
              d="M-12 -1.7L-6 -2L0 -1 M-12 1.7L-6 1L0 2M12 -1.7L6 -2L1 -1M12 1.7L6 2L1 1"
              opacity=".58"
              fill="none"
              strokeWidth="1.5"
            />
            <circle cx="-14" r="3.1" fill={shadow} />
            <circle cx="14" r="3.1" fill={shadow} />
          </g>
          <g id={`ig-${id}-cell`} stroke={color}>
            <circle r="19" fill={`url(#ig-${id}-domain)`} strokeWidth="2" />
            <circle cx="-2" cy="1" r="12" fill={shadow} strokeOpacity=".48" />
            <path d="M-14 -7Q-8 -18 4 -15" fill="none" strokeWidth="2" />
          </g>
        </g>
      ))}
      <linearGradient id="ig-fade" x2="0" y2="1">
        <stop stopColor="white" stopOpacity="0" />
        <stop offset=".2" stopColor="white" />
        <stop offset=".8" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <mask
        id="ig-membrane-mask"
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="840"
        height="560"
      >
        <rect width="840" height="560" fill="url(#ig-fade)" />
      </mask>
      <pattern
        id="ig-tissue"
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
      <g id="ig-chain">
        {[0, 3, 0, -3, 1, 3, 0].map((x, i) => (
          <circle
            key={i}
            cx={x}
            cy={i * 11 - 33}
            r="7.5"
            stroke={amber}
            fill="url(#ig-amber)"
          />
        ))}
      </g>
    </defs>
  );
}

// Each label is also the keyboard target for the corresponding illustration.
function Label({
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
  text: string;
  x: number;
  y: number;
  width: number;
  colour: string;
  line?: string;
  inspect: DetailProps["inspect"];
}) {
  return (
    <g
      className="ig-callout"
      role="button"
      aria-label={text}
      tabIndex={0}
      onClick={() => inspect(id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          inspect(id);
        }
      }}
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
  return (
    <>
      <g aria-hidden="true">
        <ellipse
          cx="433"
          cy="279"
          rx="354"
          ry="265"
          fill="url(#ig-b-halo)"
          opacity=".55"
        />
        <path d={outline} stroke="#50788b" strokeWidth="20" fill="#0e2336" />
        <path
          d={outline}
          stroke="#142635"
          strokeWidth="16"
          fill="url(#ig-node)"
        />
        <path
          d={outline}
          stroke="#aed2ec"
          strokeWidth="1.5"
          fill="url(#ig-tissue)"
          opacity=".78"
        />
        <path
          d="M543 165C588 229 463 237 513 352C551 439 358 434 329 321C309 255 364 252 411 232C467 207 492 101 543 165"
          fill="url(#ig-t-halo)"
        />
        <g onClick={() => inspect("location")} cursor="pointer">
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
                fill="url(#ig-follicle)"
                stroke={aqua}
                strokeOpacity=".55"
                strokeWidth="1.5"
              />
              <ellipse rx={rx - 3} ry={ry - 3} fill="url(#ig-tissue)" />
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
        <use
          href="#ig-b-cell"
          x="394"
          y="204"
          onClick={() => inspect("bcell")}
          cursor="pointer"
        />
        <use
          href="#ig-t-cell"
          x="418"
          y="236"
          onClick={() => inspect("tcell")}
          cursor="pointer"
        />
      </g>
      <Label
        inspect={inspect}
        id="location"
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
      mask="url(#ig-membrane-mask)"
      transform={type === "t" ? "translate(840 0) scale(-1 1)" : undefined}
    >
      <path
        d={`M0 0H${x - 112}Q${x + 112} 280 ${x - 112} 560H0Z`}
        fill={`url(#ig-${type}-body)`}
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
            href={`#ig-${type}-lipid`}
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
      <g
        onClick={() => inspect("mhc")}
        cursor="pointer"
        stroke={aqua}
        strokeWidth="2"
      >
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(1 ${side})`}>
            <path
              d="M-39 14Q-31 6 -21 10L32 14V27L-20 21Q-31 26 -39 14Z"
              fill="#1b6772"
            />
            <path
              d="M24 17C26 1 57 -3 80 5C109 16 105 36 83 44C55 54 19 43 24 17Z"
              fill="url(#ig-b-domain)"
            />
            <path
              d="M92 22Q95 3 121 3H148Q160 3 165 24Q171 41 182 38Q195 35 191 49C185 66 138 60 124 48Q94 47 92 22Z"
              fill="url(#ig-b-domain)"
            />
            <path
              d="M32 29Q54 44 82 34M114 15L145 14Q151 15 157 28"
              strokeOpacity=".5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ))}
      </g>
      <g onClick={() => inspect("peptide")} cursor="pointer">
        <use href="#ig-chain" x="177" />
      </g>
    </g>
  );
}

function Contact({ inspect }: Pick<DetailProps, "inspect">) {
  return (
    <>
      <g aria-hidden="true">
        <Membrane edge={236} type="b" />
        <Membrane edge={605} type="t" />
        <Display x={236} inspect={inspect} />
        <g
          transform="translate(605 280) scale(-1 1)"
          stroke={lilac}
          strokeWidth="2"
          fill="url(#ig-t-domain)"
          onClick={() => inspect("tcr")}
          cursor="pointer"
        >
          {[-1, 1].map((side) => (
            <g key={side} transform={`scale(1 ${side})`}>
              <path d="M-35 22Q-42 9 -30 11L43 13L41 27L-19 21Q-29 31 -35 22Z" />
              <path d="M24 15C33 2 58 1 82 10C107 18 104 44 75 49C52 54 13 44 24 15Z" />
              <path d="M93 22C92 5 113 2 139 1Q171 -1 181 10Q188 19 179 28Q164 41 166 53C162 74 94 55 93 22Z" />
              <path
                d="M104 21Q109 11 148 11Q162 10 167 15M34 22Q44 13 73 18"
                fill="none"
                strokeOpacity=".5"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      </g>
      <Label
        inspect={inspect}
        id="bcell"
        text="B cell"
        x={103}
        y={280}
        width={103}
        colour={aqua}
      />
      <Label
        inspect={inspect}
        id="tcell"
        text="Helper T cell"
        x={731}
        y={280}
        width={171}
        colour={lilac}
      />
      <Label
        inspect={inspect}
        id="mhc"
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

function Capture({ inspect, vector }: Pick<DetailProps, "inspect" | "vector">) {
  return (
    <>
      <g aria-hidden="true">
        <Membrane edge={238} type="b" />
        <g
          transform="translate(238 280)"
          fill="url(#ig-b-domain)"
          stroke={aqua}
          strokeWidth="2"
          onClick={() => inspect("bcr")}
          cursor="pointer"
        >
          {[-1, 1].map((side) => (
            <g key={side} transform={`scale(1 ${side})`}>
              <path d="M-37 12Q-28 4 -12 7L42 11V23L-20 19Q-37 23 -37 12Z" />
              <rect x="26" y="3" width="70" height="36" rx="17" />
              <rect x="93" y="3" width="70" height="36" rx="17" />
              <path d="M153 15L189 33" strokeWidth="9" strokeLinecap="round" />
              <g transform="translate(171 28) rotate(37)">
                <rect x="0" y="-17" width="71" height="34" rx="16" />
                <rect x="7" y="20" width="65" height="31" rx="15" />
                <path d="M65 0Q63 -17 84 -17H121Q149 -17 139 -3L132 6Q126 17 111 17H83Q68 17 65 0Z" />
                <path d="M69 35Q70 21 86 21H117Q130 20 136 32Q149 52 126 52H87Q68 52 69 35Z" />
              </g>
            </g>
          ))}
        </g>
        <image
          href={vector ? "/antigen.svg" : "/antigen.webp"}
          x="478"
          y="48"
          width="234"
          height="234"
          onClick={() => inspect("antigen")}
          cursor="pointer"
        />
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
        <g cursor="pointer" onClick={() => inspect("processing")}>
          <circle
            cx="227"
            cy="270"
            r="122"
            fill="url(#ig-b-halo)"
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
          <use
            href="#ig-chain"
            transform="translate(203 213) rotate(68) scale(.8)"
          />
          <use
            href="#ig-chain"
            transform="translate(163 283) rotate(-23) scale(.58)"
          />
          <use href="#ig-chain" transform="translate(237 271) rotate(-51)" />
          <use
            href="#ig-chain"
            transform="translate(226 338) rotate(99) scale(.7)"
          />
          <use
            href="#ig-chain"
            transform="translate(295 243) rotate(12) scale(.6)"
          />
        </g>
        <Display x={462} inspect={inspect} />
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

export default function Detail({ view, step, inspect, vector }: DetailProps) {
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
      style={{ width: "100%", height: "100%" }}
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
    >
      <title id={`${id}-title`}>{title}</title>
      <desc id={`${id}-desc`}>
        {description} Schematic, not to scale. Select a label to inspect it.
      </desc>
      <style>{`
        .ig-callout { cursor: pointer; outline: none; }
        .ig-callout:is(:hover, :focus-visible) rect { stroke: #eef4ff; stroke-width: 2.5; stroke-opacity: 1; fill: #203350; }
        .ig-callout:is(:hover, :focus-visible) path { stroke-width: 3; }
      `}</style>
      <Definitions />
      <Scene inspect={inspect} vector={vector} />
    </svg>
  );
}

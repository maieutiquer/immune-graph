import { Artwork } from "@repo/visualisations/Artwork";

import "./examples.css";

// Each drawing has three captioned stills. Motion connects them without
// changing the order, number or identity of the things being explained.
function Scene({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className="example"
      viewBox="0 0 320 144"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    >
      {children}
    </svg>
  );
}

const mint = "#6ef1d8";
const lilac = "#c2a5ff";
const gold = "#ffc66b";

// C-101. The same strip of mucus tiles across the airway.
function Airway() {
  return (
    <Scene>
      <text x="142" y="19">
        Towards the throat
      </text>
      <path d="M219 14H251M246 9L251 14L246 19" stroke={mint} />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`translate(${40 * i} 101)`}>
          <rect
            y="0"
            width="40"
            height="70"
            rx="8"
            fill="#125965"
            stroke={mint}
          />
          <ellipse
            cx="20"
            cy="31"
            rx="11"
            ry="15"
            stroke="#52c2cb"
            fill="#153568"
          />
          <path
            className="cilia"
            stroke={mint}
            strokeWidth="3"
            d="M5 0Q-2-26 8-38M15 0Q8-26 18-38M25 0Q18-26 28-38M35 0Q28-26 38-38"
          />
        </g>
      ))}
      <g className="mucus">
        {[-160, 0, 160].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path fill="#247879" d="M0 32q40-9 80 0t80 0v34H0Z" />
            <path stroke={mint} d="M0 32q40-9 80 0t80 0M0 66H160" />
            <path stroke="#78e4ec" d="M7 56h17M63 40h8M113 56h28" />
            <path d="M39 43l9-4 6 8-5 9-12-4Z" fill="#e38736" stroke={gold} />
            <circle cx="92" cy="51" r="6" fill="#7c4cbd" stroke={lilac} />
          </g>
        ))}
      </g>
    </Scene>
  );
}

// C-018. A lineage diagram of the first divisions of an activated B cell.
function Clone() {
  return (
    <Scene>
      {[[72], [38, 106], [19, 54, 90, 125]].map((rows, i) => (
        <g
          key={i}
          className={
            i === 0 ? undefined : i === 1 ? "daughters" : "granddaughters"
          }
        >
          {i === 1 && (
            <path
              className="branch"
              pathLength="1"
              stroke={mint}
              d="M68 72C100 72 106 38 142 38M68 72C100 72 106 106 142 106"
            />
          )}
          {i === 2 && (
            <path
              className="branch"
              pathLength="1"
              stroke={mint}
              d="M178 38C212 38 223 19 252 19M178 38C212 38 223 54 252 54M178 106C212 106 223 90 252 90M178 106C212 106 223 125 252 125"
            />
          )}
          {rows.map((y) => (
            <Artwork
              key={y}
              name="bcell"
              size={34}
              x={33 + i * 110}
              y={y - 17}
            />
          ))}
        </g>
      ))}
    </Scene>
  );
}

function Microbe() {
  return (
    <g>
      <rect
        x="-54"
        y="-31"
        width="108"
        height="62"
        rx="31"
        fill="#ac502c"
        stroke={gold}
        strokeWidth="3"
      />
      <rect x="-48" y="-25" width="96" height="50" rx="25" fill="#e98a3b" />
      <path
        d="M-25 4Q-20-12-6 0T19-5M-10 6Q4 19 12 7"
        stroke="#783127"
        strokeWidth="4"
      />
      <path
        d="M-39-5L-32-12M-24-15H-10M25 14L33 9"
        stroke="#ffe59a"
        strokeWidth="5"
      />
    </g>
  );
}

// C-114. Leave the bacterium intact. Uptake alone does not ensure killing.
function Uptake() {
  return (
    <Scene>
      <g fill="#134952" stroke={mint}>
        <path d="M-4-4H134Q230 27 180 38a34 34 0 0 0 0 68Q230 117 134 148H-4Z" />
        <g className="after-first cup">
          <path d="M-4-4H134C280-4 280 148 134 148H-4Z" />
          <circle cx="180" cy="72" r="34" fill="#10243a" />
          <path
            className="fusion"
            d="M148 60A12 12 0 0 0 148 84"
            fill="#10243a"
          />
        </g>
        <ellipse
          cx="23"
          cy="72"
          rx="38"
          ry="49"
          fill="#153568"
          stroke="#369ea8"
        />
        <path
          stroke="#368893"
          strokeWidth="6"
          d="M75 26h1m17 86h1m31-98h1m0 103h1"
        />
      </g>
      <g transform="translate(180 72) rotate(-23) scale(.46)">
        <Microbe />
      </g>
      <g transform="translate(94 72)">
        <circle className="lysosome" r="17" stroke={lilac} fill="#482c71" />
        <path
          className="enzymes"
          stroke="#e9ceff"
          strokeWidth="5"
          d="M-4 5h1M4 3h1M0-6h1"
        />
      </g>
    </Scene>
  );
}

// C-115, C-119 and C-544. Follow a single C3b fragment that attaches.
function Cleavage() {
  return (
    <Scene>
      <path d="M-4 106H324V148H-4Z" fill="#553123" stroke={gold} />
      <text x="160" y="130">
        Bacterial surface
      </text>
      <path
        fill="#186d70"
        stroke={mint}
        d="M126 104V77Q126 61 138 61H180Q198 61 198 79V104Z"
      />
      <path fill="#37aba3" stroke={mint} d="M125 85H198V105H125Z" />
      <path stroke={mint} d="M55 92H126" />
      <text x="62" y="82">
        Convertase
      </text>
      <g className="small-fragment">
        <circle cx="140" cy="43" r="16" stroke={lilac} fill="#6644a1" />
        <text className="after-first" x="140" y="48">
          C3a
        </text>
      </g>
      <g className="large-fragment">
        <rect
          x="148"
          y="25"
          width="52"
          height="36"
          rx="16"
          stroke={gold}
          fill="#984728"
        />
        <text className="first-only" x="174" y="48">
          C3
        </text>
        <text className="after-first" x="174" y="48">
          C3b
        </text>
      </g>
    </Scene>
  );
}

// C-218 and C-540. The Fab tips face the target and the Fc stem faces out.
function Coating() {
  return (
    <Scene>
      <g transform="translate(160 72)">
        <Microbe />
        {[0, 180, 90, 270].map((angle) => (
          <g
            key={angle}
            transform={`rotate(${angle}) translate(0 ${angle % 180 === 0 ? -31 : -53})`}
          >
            <g className={angle === 0 ? "first-grip" : "other-grips"}>
              <path
                d="M-10 0L0-13L10 0M0-13V-28"
                stroke={mint}
                strokeWidth="6"
              />
              <path d="M-10 0L-7-4M10 0L7-4" stroke="#cefff8" strokeWidth="6" />
            </g>
          </g>
        ))}
      </g>
    </Scene>
  );
}

type Example = {
  captions: readonly [string, string, string];
  Drawing: () => React.ReactNode;
};

const cleavage: Example = {
  Drawing: Cleavage,
  captions: [
    "A C3 convertase can cut the protein C3.",
    "The cut releases C3a and produces C3b.",
    "Some C3b can stick to a nearby bacterium.",
  ],
};

export const examples: Partial<Record<string, Example>> = {
  mucus: {
    Drawing: Airway,
    captions: [
      "Airway mucus traps inhaled particles.",
      "Cilia beat beneath the mucus.",
      "The mucus carries particles towards the throat.",
    ],
  },
  "clonal-selection": {
    Drawing: Clone,
    captions: [
      "One B cell recognises a target.",
      "With the right signals it can divide.",
      "Its descendants share the same starting specificity.",
    ],
  },
  phagocytosis: {
    Drawing: Uptake,
    captions: [
      "A macrophage wraps around a bacterium.",
      "A pocket called a phagosome encloses it.",
      "A lysosome can fuse with the pocket and deliver enzymes.",
    ],
  },
  c3b: cleavage,
  "c3-convertase": cleavage,
  igg: {
    Drawing: Coating,
    captions: [
      "Each Y represents an IgG antibody.",
      "IgG can bind to a microbe.",
      "A coat of IgG can make the microbe easier to engulf.",
    ],
  },
};

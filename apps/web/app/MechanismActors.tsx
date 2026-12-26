import { Artwork } from "@repo/visualisations/Artwork";

import {
  At,
  Bead,
  blue,
  Cell,
  coral,
  gold,
  Granules,
  Groove,
  Ig,
  lilac,
  lime,
  Membrane,
  MicroLabel,
  mint,
  Receptor,
  Release,
  Rod,
  Split,
  Tissue,
  Virus,
} from "./MechanismArt";

function Protein({ size = 110 }: { size?: number }) {
  return <Artwork name="antigen" x={-size / 2} y={-size / 2} size={size} />;
}

function Signal({
  message,
  source = lilac,
  color = gold,
  granular = false,
}: {
  message: string;
  source?: string;
  color?: string;
  granular?: boolean;
}) {
  return (
    <>
      <Cell
        x={-28}
        y={4}
        color={source}
        scale={0.82}
        kind={granular ? "granular" : "round"}
      />
      <Release x={10} y={-7} color={color} angle={-15} scale={0.86} />
      <MicroLabel x={34} y={35} text={message} color={color} />
    </>
  );
}

function Pair({
  bottom = mint,
  mhc,
  label,
  cargo = "peptide",
}: {
  mhc?: "I" | "II";
  bottom?: string;
  label?: string;
  cargo?: "peptide" | "lipid" | "metabolite";
}) {
  return (
    <At y={7} scale={0.86}>
      <Groove color={bottom} cargo={cargo} mhc={mhc} />
      <g className="mech-bind" data-receptor="tcr">
        <Membrane y={-76} color={lilac} />
        <Receptor y={-10} color={lilac} />
      </g>
      {label && <MicroLabel y={40} text={label} />}
    </At>
  );
}

function Division({ color = mint }: { color?: string }) {
  return (
    <>
      <Cell x={-46} scale={0.51} color={color} />
      <g className="mech-pulse">
        <Cell x={27} y={-34} scale={0.47} color={color} />
        <Cell x={38} y={37} scale={0.44} color={color} />
      </g>
    </>
  );
}

function Vessel({
  gap = false,
  color = coral,
}: {
  gap?: boolean;
  color?: string;
}) {
  return (
    <g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(0 ${side * 33})`}>
          <path
            d="M-89 0H89"
            stroke={color}
            strokeOpacity=".1"
            strokeWidth="21"
          />
          {[-2, -1, 0, 1, 2].map((n) =>
            n === 0 && gap && side === 1 ? null : (
              <g key={n}>
                <rect
                  x={n * 35 - 17}
                  y="-8"
                  width="34"
                  height="16"
                  rx="8"
                  fill="#293249"
                  stroke={color}
                  strokeWidth="1.8"
                />
                <ellipse cx={n * 35} rx="8" ry="3" fill={color} />
              </g>
            ),
          )}
        </g>
      ))}
    </g>
  );
}

function Discs() {
  return (
    <g className="mech-sweep">
      {[-1, 0, 1].map((n) => (
        <At x={n * 33} y={n === 0 ? 10 : -7} angle={n === 0 ? -10 : 22} key={n}>
          <ellipse
            rx="17"
            ry="11"
            fill="#be4858"
            stroke={coral}
            strokeWidth="3"
          />
          <ellipse rx="10" ry="5" fill="#722f4b" />
        </At>
      ))}
    </g>
  );
}

function Pillars({ color = mint }: { color?: string }) {
  return (
    <At color={color}>
      <Membrane y={61} color={color} />
      {[-42, 0, 42].map((x) => (
        <At x={x} key={x} color={color}>
          <path
            d="M0 74V18Q-22 8 -13 -14M0 18Q22 8 13 -14"
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle r="6" cy="-13" cx="-13" fill="currentColor" />
          <circle r="6" cy="-13" cx="13" fill="currentColor" />
        </At>
      ))}
    </At>
  );
}

function IgPair({ component = false }: { component?: boolean }) {
  return (
    <>
      <Ig x={-37} angle={-90} scale={0.79} color={lilac} />
      <Ig x={37} angle={90} scale={0.79} color={lilac} />
      <path
        d="M-7 -12Q-15 0 2 0T7 12"
        stroke={coral}
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
      {component && (
        <path
          d="M-25 6Q-12 24 11 15L25 5"
          stroke={mint}
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </>
  );
}

// Keep both routes through the middle cell, clear of the junctions and nucleus.
// The lumen is above the epithelium in both views (C-501, C-504).
function GutTransport({ iga = false }: { iga?: boolean }) {
  return (
    <>
      <Tissue count={1} x={-70} />
      <Tissue count={1} x={70} />
      <rect
        data-transport-cell=""
        x="-47"
        y="-35"
        width="94"
        height="70"
        rx="11"
        fill="#173a52"
        stroke={iga ? blue : gold}
        strokeWidth="2"
      />
      <ellipse cx="-35" cy="10" rx="8" ry="15" fill="#16223a" stroke={blue} />
      <g transform="translate(6 0)">
        <g className={iga ? "mech-vesicle to-lumen" : "mech-vesicle"}>
          {iga ? (
            <At scale={0.37}>
              <ellipse
                rx="82"
                ry="53"
                fill="#102037"
                stroke={blue}
                strokeWidth="5"
              />
              <IgPair />
              <path
                d="M-25 6Q0 31 25 6M0 19V58"
                stroke={mint}
                fill="none"
                strokeLinecap="round"
                strokeWidth="9"
              />
            </At>
          ) : (
            <>
              <circle r="20" fill="#102037" stroke={gold} strokeWidth="2" />
              <Protein size={32} />
            </>
          )}
        </g>
      </g>
      {iga ? (
        <MicroLabel y={-56} text="Lumen" />
      ) : (
        <>
          <Cell x={-30} y={63} scale={0.32} />
          <Cell x={30} y={66} color={lilac} scale={0.29} />
        </>
      )}
    </>
  );
}

function Tagged({ color = mint }: { color?: string }) {
  return (
    <>
      <Rod scale={1.4} />
      <Ig x={-20} y={-39} scale={0.5} color={color} angle={180} />
      <Ig x={14} y={-39} scale={0.5} color={color} angle={180} />
      <Ig x={7} y={39} scale={0.5} color={color} />
    </>
  );
}

function Attack({ nk = false }: { nk?: boolean }) {
  return (
    <>
      <Cell
        kind="granular"
        scale={0.7}
        x={-44}
        y={-7}
        color={nk ? blue : lilac}
      />
      <Cell kind="target" scale={0.6} x={47} y={10} color={coral} />
      <Release x={-13} y={-4} scale={0.47} color={gold} angle={15} />
      {nk ? (
        <>
          <Ig scale={0.34} angle={85} x={4} y={-20} />
          <MicroLabel y={64} text="CD16 + IgG" />
        </>
      ) : (
        <>
          <At angle={-90} x={1} y={19} scale={0.22}>
            <Pair mhc="I" bottom={coral} />
          </At>
          <MicroLabel y={65} text="Granules" color={gold} />
        </>
      )}
    </>
  );
}

function SurfacePattern() {
  return (
    <>
      <Rod y={-34} scale={1.45} />
      {[-45, -21, 6, 30].map((n) => (
        <g key={n} transform={`translate(${n} -13)`}>
          <path d="M0 -3V9L8 16" stroke={coral} fill="none" strokeWidth="4" />
          <Bead x={8} y={16} color={coral} r={5} />
        </g>
      ))}
      <At scale={0.7} y={13}>
        <Pillars />
      </At>
    </>
  );
}

function Pore({ inhibited = false }: { inhibited?: boolean }) {
  return (
    <>
      <Membrane y={20} color={inhibited ? mint : coral} />
      <g transform={inhibited ? "translate(0 -20)" : undefined}>
        {Array.from({ length: inhibited ? 7 : 13 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${Math.round(Math.cos(i * 0.49) * 36)} ${Math.round(Math.sin(i * 0.49) * 15)})`}
          >
            <rect
              x="-7"
              y="-35"
              width="15"
              height={inhibited ? 30 : 72}
              rx="7"
              stroke={gold}
              strokeWidth="2"
              fill="#975045"
            />
            <ellipse rx="8" ry="5" cy="-29" fill="#ffe5ab" />
          </g>
        ))}
      </g>
      {inhibited ? (
        <>
          <path
            d="M26 17L10 -14Q-11 -28 -30 -13"
            stroke={lime}
            strokeWidth="13"
            strokeLinecap="round"
            fill="none"
          />
          <MicroLabel text="CD59" y={66} color={lime} />
        </>
      ) : (
        <ellipse
          cy="-30"
          rx="25"
          ry="9"
          fill="#0a1120"
          stroke={gold}
          strokeWidth="2"
          className="mech-pulse"
        />
      )}
    </>
  );
}

function Crosslink({ bridge = false }: { bridge?: boolean }) {
  return (
    <>
      <Membrane y={48} color={lilac} />
      {[-29, 29].map((x) => (
        <At key={x} x={x} y={-10} scale={0.64}>
          <path
            d="M0 113V57L-18 39M0 57L18 39"
            stroke={lilac}
            strokeWidth="9"
            fill="none"
            strokeLinecap="round"
          />
          <Ig color={coral} />
        </At>
      ))}
      {bridge && (
        <g className="mech-bind">
          <At y={-57}>
            <Protein size={63} />
          </At>
        </g>
      )}
    </>
  );
}

function Contact({
  left = mint,
  right = lilac,
  label,
  block = false,
}: {
  left?: string;
  right?: string;
  label: string;
  block?: boolean;
}) {
  return (
    <>
      <Membrane y={46} color={left} />
      <path d="M0 51V30" stroke={left} strokeWidth="12" />
      <ellipse
        cy={14}
        rx={23}
        ry={19}
        fill="#143453"
        stroke={left}
        strokeWidth="5"
      />
      <g className="mech-bind">
        <Membrane y={-54} color={right} />
        <path
          stroke={right}
          strokeWidth="10"
          d="M0 -54V-17M-32 6Q-30 -30 0 -19Q30 -30 32 6"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      {block && (
        <path
          d="M39 -17H65M52 -16V11"
          stroke={coral}
          strokeWidth="6"
          fill="none"
        />
      )}
      <MicroLabel y={82} text={label} />
    </>
  );
}

function DNA({ edited = false }: { edited?: boolean }) {
  return (
    <>
      {[-1, 1].map((n) => (
        <g key={n} transform={`scale(1 ${n})`}>
          <path
            d="M-82 0C-50 -86 -30 -86 0 0S50 86 82 0"
            fill="none"
            stroke={n === 1 ? blue : lilac}
            strokeWidth="7"
            strokeLinecap="round"
          />
        </g>
      ))}
      {[-64, -49, -34, -19, 19, 34, 49, 64].map((x) => (
        <path
          key={x}
          d={`M${x} -${62 - Math.abs(Math.abs(x) - 42)}v${124 - 2 * Math.abs(Math.abs(x) - 42)}`}
          stroke={x === 34 && edited ? coral : mint}
          strokeWidth={x === 34 && edited ? 8 : 4}
          opacity=".9"
          strokeLinecap="round"
        />
      ))}
      {edited && (
        <circle
          cx="34"
          r="20"
          stroke={gold}
          strokeWidth="3"
          fill="none"
          strokeDasharray="4 4"
          className="mech-pulse"
        />
      )}
    </>
  );
}

function AntigenOnCell({
  color = mint,
  size = 50,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <>
      <Cell color={color} kind="target" y={12} scale={0.88} />
      <At x={16} y={-39}>
        <Protein size={size} />
      </At>
    </>
  );
}

function Distress({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <g
        className="mech-pulse"
        fill="none"
        stroke={coral}
        strokeWidth="7"
        strokeLinecap="round"
      >
        <circle r="23" cx="51" cy="40" fill="#471b31" />
        <path d="M40 29L62 51M40 51L62 29" />
      </g>
    </>
  );
}

export function MechanismActor({ topic }: { topic: string }) {
  switch (topic) {
    case "antigen":
      return (
        <g className="mech-drift">
          <Protein size={158} />
        </g>
      );
    case "bcr":
      return (
        <>
          <Membrane y={57} />
          <Ig y={1} scale={1.25} />
          <At x={45} y={-54}>
            <Protein size={61} />
          </At>
        </>
      );
    case "capture":
      return (
        <>
          <Cell kind="target" x={-10} color={mint} />
          <g className="mech-ingest">
            <At x={19}>
              <Protein size={55} />
            </At>
          </g>
        </>
      );
    case "processing":
      return (
        <>
          <circle r="69" fill="#193749" stroke={mint} strokeWidth="3" />
          <g className="mech-break">
            {[-1, 0, 1].map((i) => (
              <At key={i} y={i * 34} angle={i * 15}>
                <Artwork name="peptide" transform="rotate(90)" />
              </At>
            ))}
          </g>
        </>
      );
    case "peptide":
      return (
        <At scale={1.85} angle={65}>
          <Artwork name="peptide" />
        </At>
      );
    case "mhc":
      return <Groove mhc="II" />;
    case "bcell":
      return (
        <>
          <Artwork name="bcell" size={135} x={-68} y={-51} />
          <Groove mhc="II" scale={0.42} y={-59} />
        </>
      );
    case "tcr":
      return (
        <>
          <Membrane color={lilac} y={-61} />
          <Receptor y={18} />
          <Groove mhc="II" scale={0.68} y={22} />
        </>
      );
    case "recognition":
      return <Pair mhc="II" label="MHC II" />;
    case "priming":
      return (
        <>
          <Cell x={-32} kind="dc" scale={0.55} color={blue} />
          <Cell x={41} scale={0.58} color={lilac} />
          <At angle={90} scale={0.28}>
            <Pair mhc="II" bottom={blue} />
          </At>
        </>
      );
    case "tcell":
      return <Artwork name="tcell" size={164} x={-82} y={-82} />;
    case "location":
      return (
        <>
          <path
            d="M0 -86Q-32 0 0 86"
            stroke={mint}
            strokeDasharray="4 5"
            strokeWidth="2.5"
            fill="none"
          />
          <Artwork name="bcell" x={-91} y={-50} size={91} />
          <Artwork name="tcell" x={-4} y={-34} size={91} />
        </>
      );
    case "innate":
    case "pattern-recognition":
      return <SurfacePattern />;
    case "adaptive":
      return (
        <>
          <Ig x={-45} y={-12} color={mint} scale={0.86} />
          <Ig x={43} y={7} scale={0.86} color={lilac} tip={coral} />
          <Bead color={gold} x={-15} y={-52} r={12} />
          <Bead color={coral} x={67} y={-35} r={12} />
        </>
      );
    case "humoral":
      return (
        <>
          <Ig x={-33} y={10} angle={-20} />
          <Ig x={40} y={-18} scale={0.66} angle={27} />
        </>
      );
    case "cell-mediated":
    case "cd8":
      return <Attack />;
    case "haematopoiesis":
      return (
        <>
          <Cell kind="target" scale={0.69} x={-35} color={blue} />
          <Cell x={37} y={-31} scale={0.46} kind="neutrophil" color={lilac} />
          <ellipse
            cx="46"
            cy="34"
            rx="25"
            ry="17"
            fill="#b55069"
            stroke={coral}
            strokeWidth="3"
          />
          <ellipse cx="46" cy="34" rx="14" ry="7" fill="#712c42" />
        </>
      );
    case "marrow":
      return (
        <>
          <Cell kind="dc" x={-27} color={lime} scale={0.65} />
          <Cell x={36} y={-13} color={mint} scale={0.64} />
          <MicroLabel text="B cell" x={34} y={-10} />
        </>
      );
    case "thymus":
      return (
        <>
          <Cell x={-40} scale={0.61} color={lilac} />
          <Split x={46} color={lilac} scale={0.56} />
        </>
      );
    case "recombination":
      return (
        <>
          <At y={-29} scale={0.8}>
            <DNA />
          </At>
          <g className="mech-pulse">
            {["V", "D", "J"].map((letter, i) => (
              <g key={letter} transform={`translate(${i * 48 - 48} 40)`}>
                <rect
                  x="-21"
                  y="-18"
                  width="42"
                  height="36"
                  rx="8"
                  fill="#163248"
                  stroke={[mint, gold, lilac][i]}
                  strokeWidth="3"
                />
                <MicroLabel text={letter} y={6} />
              </g>
            ))}
          </g>
        </>
      );
    case "clonal-selection":
      return <Division />;
    case "lymph":
      return (
        <>
          <Vessel color={mint} />
          <g className="mech-sweep">
            <Protein size={42} />
          </g>
        </>
      );
    case "node":
    case "peyer-patch":
      return (
        <>
          <ellipse
            rx="86"
            ry="62"
            fill="#203149"
            stroke={blue}
            strokeWidth="2"
          />
          <circle cx="-34" r="44" stroke={mint} fill={mint} fillOpacity=".08" />
          {[-30, 0, 30].map((n) => (
            <g key={n}>
              <Cell x={-34} y={n} color={mint} scale={0.22} />
              <Cell x={42} y={n} color={lilac} scale={0.21} />
            </g>
          ))}
          <Cell x={-60} y={0} color={mint} scale={0.18} />
          <Cell x={-8} y={0} color={mint} scale={0.18} />
          <Cell x={65} y={-13} color={lilac} scale={0.17} />
          <Cell x={65} y={13} color={lilac} scale={0.17} />
          <MicroLabel text="B" color={mint} x={-34} y={6} />
          <MicroLabel text="T" color={lilac} x={42} y={6} />
        </>
      );
    case "recirculation":
      return (
        <>
          <Vessel gap />
          <g className="mech-slide">
            <Cell scale={0.32} y={25} color={lilac} />
          </g>
        </>
      );
    case "spleen":
      return (
        <>
          <Vessel />
          <Discs />
          <At x={-12} y={-4}>
            <Protein size={47} />
          </At>
          <Cell x={-23} y={66} scale={0.32} />
          <Cell x={25} y={57} color={lilac} scale={0.26} />
        </>
      );
    case "malt":
    case "microfold":
      return <GutTransport />;
    case "epithelium":
      return (
        <>
          <Tissue y={21} />
          {[-44, 0, 44].map((x) => (
            <path
              key={x}
              d={`M${x - 9} -9h18m-18 6h18`}
              stroke={lime}
              strokeWidth="3.5"
            />
          ))}
          <Rod y={-46} angle={17} scale={0.9} />
        </>
      );
    case "mucus":
      return (
        <>
          <Tissue y={39} />
          <At y={6}>
            <g className="mech-cilia">
              {Array.from({ length: 24 }, (_, i) => (
                <path
                  key={i}
                  d={`M${-80 + i * 7} 0q-5 -14 3 -32`}
                  fill="none"
                  stroke={mint}
                  strokeWidth="2.5"
                />
              ))}
            </g>
          </At>
          <path
            d="M-87 -49Q-35 -65 0 -53T87 -57V-22H-87Z"
            fill={mint}
            opacity=".4"
          />
          <g className="mech-sweep">
            <Rod y={-44} angle={-12} scale={0.73} />
          </g>
        </>
      );
    case "microbiota":
      return (
        <>
          <Rod x={-27} y={-45} angle={-26} color={lime} />
          <Rod x={30} y={38} angle={15} color={blue} />
          <Rod x={-34} y={21} angle={72} />
          <Granules count={7} spread={74} color={mint} />
        </>
      );
    case "defensins":
      return (
        <>
          <Rod y={16} scale={1.6} color={coral} />
          <g className="mech-bind">
            {[-38, -15, 8, 31].map((x) => (
              <path
                key={x}
                d={`M${x} -43l-9 12 13 7 -9 18`}
                stroke={mint}
                strokeWidth="6"
                fill="none"
                strokeLinecap="round"
              />
            ))}
          </g>
        </>
      );
    case "ilc3":
      return (
        <>
          <Tissue y={-48} scale={0.79} />
          <Cell scale={0.6} y={42} color={lilac} />
          <Release x={21} y={22} angle={-90} scale={0.56} />
          <MicroLabel text="IL-22" x={56} y={10} />
        </>
      );
    case "macrophage":
      return <Signal message="TNF" source={blue} />;
    case "cytokines":
      return (
        <>
          <Tissue y={36} />
          <At y={-44} scale={0.75}>
            <Pillars color={lime} />
          </At>
          <MicroLabel y={-65} text="ICAM-1" />
        </>
      );
    case "inflammation":
      return (
        <>
          <Vessel gap />
          <Discs />
          <g className="mech-slide">
            <Bead y={41} color={blue} />
            <Bead x={-10} y={13} color={blue} />
          </g>
        </>
      );
    case "acute-phase":
      return (
        <>
          <path
            d="M-79 9Q-82 -53 -22 -47L59 -32Q54 -7 33 -4L-51 41Q-77 56 -79 9"
            fill="#9b4e56"
            stroke={coral}
            strokeWidth="4"
          />
          <Release x={3} y={1} angle={35} scale={1.04} />
          <MicroLabel text="CRP" x={20} y={63} />
        </>
      );
    case "chemokines":
      return (
        <>
          {Array.from({ length: 17 }, (_, i) => (
            <Bead
              key={i}
              x={Math.round(71 - i * i * 0.49)}
              y={((i * 37) % 95) - 46}
              color={gold}
              r={5}
            />
          ))}
          <Cell kind="neutrophil" x={-56} y={20} scale={0.4} color={lilac} />
        </>
      );
    case "extravasation":
      return (
        <>
          <Vessel gap />
          <Cell x={-48} y={4} color={lilac} kind="neutrophil" scale={0.33} />
          <g className="mech-slide">
            <Cell y={36} kind="neutrophil" scale={0.27} color={lilac} />
          </g>
        </>
      );
    case "neutrophil":
      return (
        <Cell kind="neutrophil" color={lilac} scale={1.16}>
          <Rod angle={20} x={21} y={35} scale={0.48} />
        </Cell>
      );
    case "monocyte":
      return <Cell kind="monocyte" color={blue} scale={1.21} />;
    case "phagocytosis":
      return (
        <Cell kind="phagocyte" color={blue} scale={1.13}>
          <g className="mech-ingest">
            <Rod x={29} y={-4} scale={0.51} angle={56} />
          </g>
          <circle
            cx="27"
            cy="-7"
            r="23"
            fill="none"
            stroke={mint}
            strokeWidth="3"
            className="mech-pulse"
          />
        </Cell>
      );
    case "classical":
      return (
        <>
          <At y={23} scale={0.86}>
            <Tagged />
          </At>
          {[-43, -28, -16, 11, 25, 40].map((x) => (
            <g key={x}>
              <path
                d={`M0 -71V-54L${x} ${Math.abs(x) > 20 ? -38 : -30}`}
                stroke={lilac}
                strokeWidth="4"
                fill="none"
              />
              <Bead
                x={x}
                y={Math.abs(x) > 20 ? -38 : -30}
                color={lilac}
                r={6}
              />
            </g>
          ))}
          <MicroLabel x={34} y={-58} text="C1q" />
        </>
      );
    case "lectin":
      return (
        <>
          <Rod y={25} scale={1.6} />
          {[-38, 0, 38].map((x) => (
            <g key={x}>
              <Bead x={x} y={-6} color={mint} r={10} />
              <path
                d={`M0 -66V-54L${x} -25`}
                stroke={lilac}
                strokeWidth="6"
                fill="none"
              />
              <Bead x={x} y={-25} color={lilac} r={10} />
            </g>
          ))}
          <MicroLabel x={43} y={-51} text="MBL" />
        </>
      );
    case "alternative":
      return (
        <>
          <Bead x={-23} color={lilac} r={47} />
          <Bead x={22} y={-16} color={gold} r={31} />
          <Bead x={23} y={23} color={mint} r={23} />
          <MicroLabel x={-21} text="C3" />
          <MicroLabel x={37} y={61} text="H₂O" />
          <path
            d="M56 42L47 14"
            stroke={blue}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
        </>
      );
    case "c3-convertase":
      return (
        <>
          <Membrane y={63} color={coral} />
          <Bead x={-18} y={30} color={blue} r={30} />
          <Bead x={20} y={30} color={mint} r={23} />
          <g className="mech-break">
            <Bead x={-34} y={-33} color={gold} r={26} />
            <Bead x={35} y={-37} color={lilac} r={16} />
            <MicroLabel x={-34} y={-28} text="C3b" />
            <MicroLabel x={35} y={-32} text="C3a" />
          </g>
        </>
      );
    case "c3b":
      return (
        <>
          <Rod scale={1.7} />
          {[-41, 0, 41].map((x) => (
            <g key={x} className="mech-bind">
              <Bead x={x} y={-36} r={15} color={gold} />
              <Bead x={x + 10} y={-48} r={9} color={mint} />
            </g>
          ))}
          <MicroLabel text="C3b" y={60} />
        </>
      );
    case "c5a":
      return (
        <>
          <Cell x={-37} scale={0.67} kind="neutrophil" color={lilac} />
          <Release x={81} angle={180} scale={1.05} color={mint} />
          <MicroLabel x={40} y={49} text="C5a" />
        </>
      );
    case "mac":
      return <Pore />;
    case "factor-h":
      return (
        <>
          <Membrane y={44} />
          <Bead x={-12} y={10} r={28} color={gold} />
          <Bead x={16} y={6} color={gold} r={21} />
          <path
            className="mech-pulse"
            d="M-59 31Q-75 -6 -37 -21T23 -25"
            fill="none"
            strokeWidth="12"
            stroke={lime}
            strokeLinecap="round"
            strokeDasharray="4 10"
          />
          <Bead y={-35} x={31} r={19} color={lilac} />
          <MicroLabel text="C3b" y={13} />
          <MicroLabel text="H" x={-47} y={-39} />
          <MicroLabel text="I" x={31} y={-30} />
        </>
      );
    case "cd55":
      return (
        <>
          <Membrane y={54} />
          <Bead x={-26} y={20} r={26} color={blue} />
          <g className="mech-transit">
            <Bead x={-20} y={-26} r={19} color={mint} />
          </g>
          <path
            d="M42 46Q64 2 14 -14"
            stroke={lilac}
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
          />
          <MicroLabel text="CD55" x={31} y={-42} />
        </>
      );
    case "cd59":
      return <Pore inhibited />;
    case "interferons":
      return (
        <>
          <Signal message="IFN" color={mint} source={coral} />
          <Virus x={-42} y={-20} scale={0.7} />
        </>
      );
    case "antiviral-state":
      return (
        <>
          <Cell kind="target" color={blue} />
          <At y={-1} scale={0.47}>
            <DNA />
          </At>
          <g className="mech-pulse">
            <Granules color={lime} spread={74} />
          </g>
        </>
      );
    case "missing-self":
      return (
        <>
          <Membrane y={-50} color={blue} />
          <Membrane y={55} color={coral} />
          <path
            d="M0 -60V-25L-22 -8M0 -25L22 -8"
            stroke={blue}
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
          <rect
            x="-18"
            y="-2"
            width="36"
            height="44"
            rx="14"
            stroke={coral}
            strokeWidth="2"
            strokeDasharray="3 4"
            fill="none"
          />
          <path d="M-22 -7L20 39" stroke={coral} strokeWidth="4" />
        </>
      );
    case "nk":
      return (
        <>
          <Cell kind="granular" color={blue} />
          <MicroLabel text="+" color={mint} y={5} x={-16} />
          <MicroLabel text="−" color={coral} y={5} x={13} />
        </>
      );
    case "dendritic":
      return (
        <>
          <Cell kind="dc" scale={0.76} color={blue} />
          <Groove color={blue} y={-52} scale={0.31} />
          <At scale={0.34} angle={57} x={48} y={-29}>
            <Groove color={blue} />
          </At>
        </>
      );
    case "costimulation":
      return <Contact left={blue} label="B7 + CD28" />;
    case "mhc-i":
      return (
        <>
          <Groove mhc="I" color={coral} />
          <MicroLabel y={-46} text="Viral peptide" color={gold} />
        </>
      );
    case "apoptosis":
    case "central-tolerance":
      return (
        <Split scale={1.15} color={topic === "apoptosis" ? coral : lilac} />
      );
    case "cdc1":
      return (
        <>
          <Cell kind="dc" color={blue} scale={0.74} />
          <g className="mech-ingest">
            <At x={18}>
              <Protein size={52} />
            </At>
          </g>
        </>
      );
    case "cross-presentation":
      return <Pair mhc="I" label="MHC I" bottom={blue} />;
    case "pdc":
      return (
        <>
          <circle
            cx="-24"
            r="57"
            fill="#173a52"
            stroke={blue}
            strokeWidth="3"
          />
          <ellipse
            cx="-43"
            cy="12"
            rx="25"
            ry="29"
            fill="#16223a"
            stroke={blue}
          />
          <circle
            cx="-3"
            cy="-19"
            r="22"
            fill="#102037"
            stroke={mint}
            strokeWidth="3"
          />
          <path
            d="M-17 -20q7 -16 14 0t14 0"
            fill="none"
            stroke={gold}
            strokeWidth="4"
          />
          <path
            d="M-6 -11L0 -4L6 -11M0 -4V10"
            fill="none"
            stroke={lilac}
            strokeWidth="4"
          />
          <MicroLabel text="TLR7" x={1} y={27} />
          <Release x={38} y={-9} color={mint} scale={0.68} />
          <MicroLabel text="IFN" x={58} y={25} color={mint} />
        </>
      );
    case "cdc2":
      return (
        <>
          <Cell kind="dc" color={blue} x={-37} scale={0.47} />
          <Cell color={lilac} x={43} scale={0.55} />
          <At scale={0.3} angle={90}>
            <Pair mhc="II" bottom={blue} />
          </At>
          <MicroLabel text="CD4" x={44} y={8} />
        </>
      );
    case "langerhans":
      return (
        <>
          <Tissue color={coral} y={-21} />
          <g className="mech-slide">
            <Cell kind="dc" color={blue} scale={0.45} />
            <At x={-17}>
              <Protein size={33} />
            </At>
          </g>
        </>
      );
    case "th1":
      return <Signal message="IFN γ" />;
    case "th2":
      return <Signal message="IL-4" />;
    case "th17":
      return <Signal message="IL-17" />;
    case "tfh":
      return <Signal message="IL-21" />;
    case "cd40":
      return <Contact label="CD40L + CD40" />;
    case "germinal-centre":
      return (
        <>
          <ellipse
            rx="87"
            ry="78"
            fill="#163048"
            stroke={mint}
            strokeWidth="2"
          />
          <At scale={0.8}>
            <Division />
          </At>
        </>
      );
    case "ilc1":
      return <Signal source={blue} message="IFN γ" color={lime} />;
    case "il-33":
      return (
        <>
          <Tissue y={40} />
          <Release x={-5} y={14} color={lime} angle={-90} />
          <MicroLabel text="IL-33" x={38} y={-29} />
        </>
      );
    case "ilc2":
      return <Signal source={blue} message="IL-13" color={lime} />;
    case "basophil":
      return (
        <>
          <Cell kind="basophil" x={-22} y={8} scale={0.95} color={blue} />
          <Release x={17} y={-8} color={lime} scale={0.84} angle={-22} />
          <MicroLabel text="IL-4" x={47} y={24} />
        </>
      );
    case "basophil-help":
      return <Division color={blue} />;
    case "fdc":
      return (
        <>
          <Cell kind="dc" color={lime} scale={0.72} />
          {[0, 80, 200].map((a) => (
            <At angle={a} key={a}>
              <At y={-70}>
                <Protein size={37} />
              </At>
            </At>
          ))}
        </>
      );
    case "light-zone":
      return (
        <>
          <Cell x={-29} y={20} scale={0.73} />
          <Ig angle={55} scale={0.47} x={25} y={-21} />
          <At x={29} y={-45}>
            <Protein size={46} />
          </At>
        </>
      );
    case "b-competition":
      return (
        <>
          <Cell x={-37} y={-31} scale={0.53} />
          <Cell x={-37} y={41} scale={0.53} />
          <Cell x={42} scale={0.56} color={lilac} />
          <At x={-1} angle={90} y={-32} scale={0.23}>
            <Groove mhc="II" />
          </At>
          <At x={-2} angle={89} y={-13} scale={0.2}>
            <Groove mhc="II" />
          </At>
          <At x={-1} y={37} angle={90} scale={0.22}>
            <Groove mhc="II" />
          </At>
        </>
      );
    case "dark-zone":
      return <Division />;
    case "hypermutation":
      return <DNA edited />;
    case "affinity":
      return (
        <>
          <Ig y={14} scale={1.2} />
          <g className="mech-bind">
            <At x={-43} y={-43}>
              <Protein size={50} />
            </At>
          </g>
          <circle
            cx="-42"
            cy="-23"
            r="20"
            stroke={lime}
            strokeWidth="3"
            strokeDasharray="3 4"
            fill="none"
          />
        </>
      );
    case "switching":
      return (
        <>
          <Ig x={-42} y={-14} scale={0.77} />
          <Ig x={42} y={-14} scale={0.77} color={lilac} light={mint} />
          <MicroLabel text="IgM" x={-42} y={57} />
          <MicroLabel text="IgG" x={42} y={57} />
        </>
      );
    case "plasma":
      return (
        <>
          <Cell x={-31} scale={0.79} kind="target" />
          {[-46, 0, 46].map((y) => (
            <g key={y} className="mech-sweep">
              <Ig x={44} y={y} angle={13 + y} scale={0.4} />
            </g>
          ))}
        </>
      );
    case "antibody":
      return (
        <>
          <Ig scale={1.24} y={17} />
          <At x={38} y={-43}>
            <Protein size={65} />
          </At>
        </>
      );
    case "comparison":
      return <Pair mhc="II" label="MHC II" />;
    case "igd":
      return (
        <>
          <Membrane y={36} />
          <Ig x={-40} scale={0.73} color={lilac} />
          <Ig x={40} scale={0.73} />
          <MicroLabel x={-40} y={-50} text="IgD" />
          <MicroLabel x={40} y={-50} text="IgM" />
        </>
      );
    case "igm":
      return (
        <g className="mech-drift">
          {[0, 72, 144, 216, 288].map((a) => (
            <At angle={a} key={a}>
              <Ig y={-43} scale={0.73} />
            </At>
          ))}
          <Bead r={13} color={mint} />
        </g>
      );
    case "fab-fc":
      return (
        <>
          <Ig scale={1.3} />
          <MicroLabel text="Fab" x={-44} y={-60} />
          <MicroLabel text="Fc" x={37} y={50} />
        </>
      );
    case "igg":
      return <Tagged />;
    case "fc-receptor":
      return (
        <>
          <Membrane color={blue} y={61} />
          <path
            d="M0 65V35L-16 17M0 35L16 17"
            stroke={blue}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <g className="mech-bind">
            <Ig y={-20} scale={0.95} />
          </g>
        </>
      );
    case "adcp":
      return (
        <>
          <Cell color={blue} kind="phagocyte" scale={0.94} x={-17} />
          <g className="mech-ingest">
            <At x={23} scale={0.48}>
              <Tagged />
            </At>
          </g>
          <MicroLabel text="Fcγ" x={54} y={52} />
        </>
      );
    case "adcc":
      return <Attack nk />;
    case "memory-b":
      return (
        <>
          <Division />
          {[-1, 0, 1].map((n) => (
            <Ig key={n} x={n * 45} y={-53} scale={0.35} />
          ))}
        </>
      );
    case "memory-t":
      return <Signal message="Cytokines" />;
    case "vaccination":
      return (
        <>
          <At x={-46}>
            <Protein size={77} />
          </At>
          <Cell x={41} color={mint} scale={0.65} />
        </>
      );
    case "booster":
      return (
        <>
          <At x={-33} y={-15}>
            <Protein size={77} />
          </At>
          <g className="mech-break">
            {[-1, 0, 1].map((n) => (
              <Ig
                key={n}
                x={38 + n * 14}
                y={n * 46}
                scale={0.43}
                color={mint}
              />
            ))}
          </g>
        </>
      );
    case "double-positive":
      return (
        <>
          <Cell color={lilac} />
          <MicroLabel x={-45} y={-38} text="CD4" color={mint} />
          <MicroLabel x={47} y={40} text="CD8" color={gold} />
        </>
      );
    case "positive-selection":
      return <Pair label="Self" bottom={blue} />;
    case "lineage-choice":
      return (
        <>
          <Cell scale={0.57} color={lilac} x={-41} />
          <Cell scale={0.57} color={lilac} x={41} />
          <MicroLabel text="CD4" y={7} x={-41} />
          <MicroLabel text="CD8" y={7} x={41} />
          <MicroLabel text="MHC II" y={66} x={-41} />
          <MicroLabel text="MHC I" y={66} x={41} />
        </>
      );
    case "thymic-medulla":
      return (
        <>
          <Tissue y={30} />
          <Groove y={-30} scale={0.58} color={blue} />
          <MicroLabel text="AIRE" y={45} />
        </>
      );
    case "treg":
      return (
        <>
          <Cell color={lilac} scale={1.08} />
          <MicroLabel text="FOXP3" y={6} />
        </>
      );
    case "alpha-beta":
      return <Pair label="MHC" />;
    case "mait":
      return <Pair cargo="metabolite" label="MR1" bottom={blue} />;
    case "inkt":
      return <Pair cargo="lipid" label="CD1d" bottom={lime} />;
    case "gamma-delta":
      return (
        <>
          <Cell kind="target" x={-119} color={blue} scale={0.96} />
          <Cell x={119} color={lilac} scale={0.96} />
          <path
            d="M-100 -15H-25M-100 15H-25"
            stroke={blue}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <Bead x={-82} y={-13} color={gold} />
          <At angle={90} x={3} scale={0.8}>
            <Receptor />
          </At>
          <path
            d="M-12 -14H9M-12 15H9"
            stroke={gold}
            strokeWidth="3"
            strokeDasharray="4 4"
            className="mech-flow"
          />
          <MicroLabel text="BTN3A1" x={-45} y={-39} />
          <MicroLabel text="BTN2A1" x={-45} y={43} />
          <MicroLabel text="γδ" x={95} y={4} />
        </>
      );
    case "dimeric-iga":
      return (
        <>
          <IgPair />
          <MicroLabel text="J chain" y={64} />
          <path d="M0 42V17" stroke={coral} strokeWidth="2" />
        </>
      );
    case "pigr":
      return <GutTransport iga />;
    case "secretory-component":
      return (
        <>
          <IgPair component />
          <path d="M0 45V21" stroke={mint} strokeWidth="2" />
          <MicroLabel y={67} text="Component" />
        </>
      );
    case "iga":
      return (
        <>
          <At x={-84} y={-8}>
            <IgPair component />
          </At>
          <At x={-19} y={-46}>
            <Protein size={53} />
          </At>
          <At x={106} angle={-90}>
            <Pillars color={blue} />
          </At>
          <path
            d="M11 17H56M56 -3V37"
            fill="none"
            stroke={coral}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <MicroLabel x={-1} y={-76} text="Toxin" />
        </>
      );
    case "receptor-editing":
      return (
        <>
          <Ig x={-44} scale={0.71} />
          <Ig x={44} scale={0.71} light={lilac} lightTip={lime} />
          <MicroLabel y={65} text="Mouse study" />
        </>
      );
    case "peripheral-tolerance":
      return (
        <>
          <At x={-24} scale={0.72}>
            <Pair label="Self" />
          </At>
          <circle
            cx="49"
            r="20"
            stroke={coral}
            strokeWidth="2"
            fill="none"
            strokeDasharray="4 4"
          />
          <path d="M37 -12L61 12" stroke={coral} strokeWidth="4" />
          <MicroLabel text="No co-signal" y={79} />
        </>
      );
    case "autoimmunity":
      return (
        <>
          <Cell x={-107} color={lilac} scale={0.99} />
          <Cell x={73} y={-26} kind="target" color={blue} scale={0.75} />
          <Cell x={122} y={34} kind="target" color={blue} scale={0.67} />
          <Split x={31} y={16} color={blue} scale={0.71} />
          <MicroLabel text="T cell" x={-108} y={5} />
          <MicroLabel text="Beta cells" x={109} y={11} />
        </>
      );
    case "neutrophil-apoptosis":
      return (
        <>
          <Cell kind="neutrophil" color={lilac} x={-38} scale={0.61} />
          <Split x={39} scale={0.55} />
        </>
      );
    case "efferocytosis":
      return (
        <Cell kind="phagocyte" color={blue} scale={1.04}>
          <g className="mech-ingest">
            <Split x={29} y={-8} scale={0.35} />
          </g>
        </Cell>
      );
    case "repair":
      return (
        <>
          <Cell color={blue} kind="phagocyte" x={-27} scale={0.85} />
          <Release x={17} y={-9} color={lime} scale={0.82} angle={-15} />
          <MicroLabel text="IL-10" x={47} y={20} />
        </>
      );
    case "inflammation-resolution":
      return (
        <>
          <Cell x={-119} kind="neutrophil" color={lilac} scale={0.89} />
          <Release x={-59} color={mint} scale={1.4} />
          <MicroLabel y={48} text="Lipoxins" x={-15} />
          <path
            d="M56 -42V42"
            stroke={coral}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <Cell x={127} kind="neutrophil" color={lilac} scale={0.68} />
        </>
      );
    case "ige":
      return <Crosslink />;
    case "immediate-allergy":
      return <Crosslink bridge />;
    case "mast-cell":
      return (
        <>
          <Cell kind="granular" color={lilac} scale={0.78} x={-26} />
          <Release x={11} y={-9} scale={0.84} />
          <MicroLabel text="Histamine" x={27} y={42} />
        </>
      );
    case "eosinophil":
      return (
        <>
          <Cell x={-112} kind="eosinophil" color={coral} scale={1.02} />
          <Release x={-49} color={coral} scale={1.5} />
          <path
            d="M69 51Q144 67 107 -4T154 -65"
            stroke="#67472f"
            strokeWidth="37"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M69 51Q144 67 107 -4T154 -65"
            stroke={gold}
            strokeWidth="28"
            fill="none"
            strokeLinecap="round"
          />
          <MicroLabel text="Parasite" x={125} y={10} />
        </>
      );
    case "type-ii":
      return (
        <>
          <Cell kind="target" y={14} color={coral} scale={0.8} />
          {[-36, 0, 36].map((n) => (
            <At angle={n} key={n}>
              <Ig angle={180} y={-55} scale={0.36} />
            </At>
          ))}
        </>
      );
    case "type-iii":
      return (
        <>
          <Tissue y={48} scale={0.88} />
          <At x={-16} y={-21}>
            <Protein size={51} />
          </At>
          <Ig x={-33} y={-41} scale={0.53} angle={180} />
          <Ig x={18} y={-31} angle={125} scale={0.63} />
          <At x={34} y={-10}>
            <Protein size={40} />
          </At>
        </>
      );
    case "type-iv":
      return (
        <>
          <Cell color={lilac} x={-40} scale={0.65} />
          <Split x={44} y={-1} scale={0.66} color={coral} />
          <MicroLabel text="T cell" x={-43} y={4} />
        </>
      );
    case "inborn-errors":
      return (
        <Distress>
          <Cell kind="neutrophil" color={lilac} scale={0.96} />
          <Rod scale={0.67} />
        </Distress>
      );
    case "antibody-deficiency":
      return (
        <Distress>
          <Cell x={-27} scale={0.75} />
          <g opacity=".43">
            <Ig x={46} y={-24} angle={38} scale={0.6} />
          </g>
        </Distress>
      );
    case "complement-deficiency":
      return (
        <Distress>
          <g opacity=".46">
            <Pore />
          </g>
        </Distress>
      );
    case "scid":
      return (
        <>
          <g opacity=".38">
            <Cell scale={0.6} color={lilac} x={-43} />
          </g>
          <Cell x={43} scale={0.62} />
          <MicroLabel text="T" x={-44} y={6} />
          <MicroLabel text="B" x={43} y={6} />
          <MicroLabel text="Less help" y={65} />
        </>
      );
    case "secondary-deficiency":
      return (
        <>
          <Cell color={lilac} scale={0.91} />
          <MicroLabel text="CD4" y={6} />
          <Virus x={-47} y={-29} scale={0.68} />
          <Virus x={47} y={48} scale={0.74} />
          <Virus x={54} y={-50} scale={0.67} />
        </>
      );
    case "allograft":
      return (
        <>
          <Tissue y={16} color={gold} />
          <Groove y={-49} color={gold} scale={0.56} />
          <MicroLabel text="Donor HLA" y={68} />
        </>
      );
    case "direct-recognition":
      return <Pair label="Donor MHC" bottom={gold} />;
    case "indirect-recognition":
      return <Pair label="Self MHC" bottom={blue} />;
    case "hyperacute-rejection":
      return (
        <>
          <Vessel color={gold} />
          <Ig scale={0.43} y={7} x={-44} angle={180} />
          <Ig x={-19} y={-6} scale={0.47} />
          <At x={39} scale={0.55}>
            <Granules count={25} color={coral} />
          </At>
          <MicroLabel text="Clot" x={42} y={70} />
        </>
      );
    case "gvhd":
      return (
        <>
          <Cell scale={0.8} color={gold} x={-32} />
          <Split x={49} color={coral} scale={0.6} />
          <MicroLabel text="Donor" x={-36} y={5} />
        </>
      );
    case "tumour-antigen":
      return (
        <>
          <Cell kind="target" color={coral} />
          <At scale={0.48}>
            <DNA edited />
          </At>
          <At y={-59} x={28}>
            <Protein size={51} />
          </At>
        </>
      );
    case "immune-surveillance":
      return (
        <>
          <AntigenOnCell color={coral} />
          <Cell color={lilac} scale={0.46} x={-53} y={-35} />
          <Cell scale={0.34} x={50} y={46} />
        </>
      );
    case "immune-evasion":
      return (
        <>
          <Cell kind="target" color={coral} scale={0.78} x={-29} />
          <Cell kind="target" color={blue} scale={0.42} x={42} y={-33} />
          <Cell kind="target" color={blue} scale={0.38} x={52} y={28} />
        </>
      );
    case "pd-l1":
      return <Contact left={coral} label="PD-1 + PD-L1" block />;
    default:
      throw new RangeError("No illustration for mechanism topic");
  }
}

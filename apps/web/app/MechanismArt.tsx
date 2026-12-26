import { type ReactNode, useId } from "react";

export const mint = "#5ce0ce";
export const blue = "#76baff";
export const lilac = "#c59bff";
export const coral = "#ff929d";
export const gold = "#ffc26b";
export const lime = "#b5e58a";

type Piece = {
  x?: number;
  y?: number;
  scale?: number;
  angle?: number;
  color?: string;
};
export function At({
  x = 0,
  y = 0,
  scale = 1,
  angle = 0,
  color = mint,
  children,
}: Piece & { children: ReactNode }) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
      color={color}
    >
      {children}
    </g>
  );
}

export function Bead({ r = 9, ...pos }: Piece & { r?: number }) {
  return (
    <At {...pos}>
      <circle r={r} fill="currentColor" />
      <circle
        cx={-r * 0.25}
        cy={-r * 0.4}
        r={r * 0.33}
        opacity=".53"
        fill="#fff"
      />
      <path
        d={`M${-r * 0.68} ${r * 0.46} Q0 ${r * 1.14} ${r * 0.7} ${r * 0.34}`}
        stroke="#09142a"
        strokeOpacity=".33"
        strokeWidth={r * 0.25}
        fill="none"
      />
    </At>
  );
}

export function Granules({
  color = gold,
  spread = 48,
  count = 10,
}: {
  color?: string;
  spread?: number;
  count?: number;
}) {
  return (
    <g className="mech-drift">
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`rotate(${i * 137})`}>
          <Bead
            color={color}
            x={spread * (0.59 + (0.4 * (i % 4)) / 3)}
            r={3 + (i % 3)}
          />
        </g>
      ))}
    </g>
  );
}

export function Cell({
  kind = "round",
  color = mint,
  children,
  ...pos
}: Piece & {
  kind?:
    | "round"
    | "granular"
    | "eosinophil"
    | "basophil"
    | "neutrophil"
    | "monocyte"
    | "dc"
    | "phagocyte"
    | "target";
  children?: ReactNode;
}) {
  const id = useId();
  const granular =
    kind === "granular" ||
    kind === "eosinophil" ||
    kind === "basophil" ||
    kind === "neutrophil";
  const phagocyte = kind === "phagocyte";
  return (
    <At color={color} {...pos}>
      <defs>
        <radialGradient id={id} cx=".38" cy=".29" r=".75">
          <stop stopColor="currentColor" stopOpacity=".84" />
          <stop offset=".68" stopColor="currentColor" stopOpacity=".32" />
          <stop offset=".91" stopColor="currentColor" stopOpacity=".16" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".68" />
        </radialGradient>
      </defs>
      {kind === "dc" &&
        Array.from({ length: 9 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 40})`}>
            <path
              d="M-23 -52 Q-5 -63 -7 -88 L-15 -104 L-2 -90 L9 -109 Q4 -89 6 -78 L19 -86 Q4 -70 23 -55"
              fill="#18384b"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>
        ))}
      <circle r="65" fill="#102037" />
      <circle
        r="65"
        fill={`url(#${id})`}
        stroke="currentColor"
        strokeWidth="2.6"
      />
      <circle
        r="60"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity=".8"
        strokeDasharray="1 3"
      />
      {kind === "round" && (
        <circle
          r="66"
          stroke="currentColor"
          strokeWidth="8"
          opacity=".8"
          strokeDasharray="2.5 9"
          fill="none"
        />
      )}
      <path
        d="M-50 -20Q-27 -65 18 -52"
        stroke="white"
        opacity=".4"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <g
        fill="#15213d"
        stroke="currentColor"
        strokeOpacity=".7"
        strokeWidth="2"
      >
        {kind === "neutrophil" ? (
          <path d="M-18 25C-32 48 -56 32 -47 7Q-45 -13 -25 -4C-32 -31 -5 -46 10 -29Q21 -19 12 -5C54 -29 58 22 35 26Q17 31 8 7Q-4 14 -20 9Z" />
        ) : kind === "basophil" || kind === "eosinophil" ? (
          <path d="M-3 -5C-21 -48 -59 -22 -37 11C-27 32 -4 17 2 6C18 51 59 20 40 -9C32 -26 11 -23 -3 -5Z" />
        ) : kind === "monocyte" || phagocyte ? (
          <path d="M0 -43C-45 -44 -62 12 -25 36C-4 50 21 41 13 24C7 12 -15 12 -10 -4C-6 -19 15 -13 19 -28Q23 -41 0 -43Z" />
        ) : (
          <ellipse
            cx="-5"
            cy="2"
            rx={kind === "target" ? 26 : 37}
            ry={kind === "dc" ? 26 : 34}
          />
        )}
      </g>
      {granular ? (
        <Granules
          color={
            kind === "eosinophil" ? coral : kind === "basophil" ? lilac : gold
          }
          count={kind === "neutrophil" ? 13 : 26}
          spread={54}
        />
      ) : (
        <g fill="currentColor" opacity=".42">
          {Array.from({ length: 20 }, (_, i) => (
            <ellipse
              key={i}
              transform={`rotate(${i * 137})`}
              cx={i % 3 === 0 ? 19 : 45 + (i % 8)}
              cy="3"
              rx={1 + (i % 3)}
              ry={2 + (i % 4)}
            />
          ))}
        </g>
      )}
      {children}
    </At>
  );
}

export function Virus(pos: Piece) {
  return (
    <At color={coral} {...pos}>
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${(i * 360) / 11})`}
          d="M0 -21V-31M-3 -31H3"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ))}
      <circle r="22" fill="#5b3047" stroke="currentColor" strokeWidth="4" />
      <path
        d="M-11 0 Q-6 -16 0 0 T11 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </At>
  );
}

export function Rod(pos: Piece) {
  return (
    <At color={gold} {...pos}>
      <path
        d="M28 0C48 0 38 20 58 12"
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
      />
      <rect
        x="-32"
        y="-16"
        width="64"
        height="32"
        fill="#523126"
        stroke="currentColor"
        strokeWidth="3"
        rx="16"
      />
      <rect
        x="-27"
        y="-11"
        width="54"
        height="22"
        fill="currentColor"
        opacity=".42"
        rx="11"
      />
      <path
        d="M-19 0Q-16 -9 -12 0T-4 0T4 0T12 0T20 0"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="none"
      />
    </At>
  );
}

export function Ig({
  light = "currentColor",
  tip = gold,
  lightTip = tip,
  ...pos
}: Piece & { light?: string; tip?: string; lightTip?: string }) {
  return (
    <At {...pos}>
      <path
        d="M-5 46V-1L-35 -34M5 46V-1L35 -34M-23 0L-46 -25M23 0L46 -25"
        stroke="#0f2136"
        strokeWidth="14"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-5 46V-1L-35 -34M5 46V-1L35 -34"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M-23 0L-46 -25M23 0L46 -25"
        stroke={light}
        strokeLinecap="round"
        strokeWidth="9"
        fill="none"
      />
      <path
        d="M-26 -24L-35 -34M26 -24L35 -34"
        stroke={tip}
        strokeLinecap="round"
        strokeWidth="9"
        fill="none"
      />
      <path
        d="M-37 -15L-46 -25M37 -15L46 -25"
        stroke={lightTip}
        strokeLinecap="round"
        strokeWidth="9"
        fill="none"
      />
      <path d="M-6 7H6M-6 12H6" stroke="#f8ffff" strokeWidth="2" />
    </At>
  );
}

export function Membrane(pos: Piece) {
  return (
    <At {...pos}>
      <rect
        x="-86"
        y="-8"
        width="172"
        height="16"
        fill="currentColor"
        opacity=".18"
      />
      {Array.from({ length: 17 }, (_, i) => (
        <g key={i} transform={`translate(${i * 10 - 80} 0)`}>
          <path
            d="M-2 -8V-2M2 -8V-2M-2 2V8M2 2V8"
            stroke="currentColor"
            opacity=".6"
            strokeWidth="2.3"
          />
          <circle cy="-10" r="4.3" fill="currentColor" />
          <circle cy="10" r="4.3" fill="currentColor" />
        </g>
      ))}
    </At>
  );
}

// A schematic groove anchored in a local patch of membrane. Its cargo
// is shown separately to distinguish lipid, metabolite and peptide.
export function Groove({
  cargo = "peptide",
  color = mint,
  mhc,
  ...pos
}: Piece & {
  cargo?: "peptide" | "lipid" | "metabolite" | "none";
  mhc?: "I" | "II" | undefined;
}) {
  return (
    <At color={color} {...pos}>
      <Membrane y={61} color={color} />
      {/* Only the alpha chain of MHC I spans the membrane (C-801).
          Use a plain base when the class is unspecified. */}
      <g
        data-mhc={mhc}
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
      >
        {mhc ? (
          <>
            <path d="M-12 75V34" />
            {mhc === "II" && <path d="M12 75V34" />}
          </>
        ) : (
          <path d="M-17 35H17L10 61H-10Z" fill="currentColor" />
        )}
      </g>
      <path
        d="M-45 -11Q-35 -19 -27 1Q0 24 27 1Q35 -19 45 -11L37 29Q0 53 -37 29Z"
        fill="#14324d"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        d="M-35 11Q0 46 35 11"
        stroke="currentColor"
        strokeOpacity=".42"
        strokeWidth="10"
        fill="none"
      />
      <g className="mech-pulse">
        {cargo === "lipid" ? (
          <>
            <path
              d="M-6 -20L-9 10L0 21M6 -20L14 0L9 16"
              stroke={gold}
              strokeWidth="6"
              fill="none"
            />
            <Bead y={-21} color={gold} r={15} />
          </>
        ) : cargo === "metabolite" ? (
          <path d="M-17 -12L-7 -26H10L21 -10L7 3H-8Z" fill={gold} />
        ) : cargo === "peptide" ? (
          [-3, -2, -1, 0, 1, 2, 3].map((i) => (
            <Bead
              key={i}
              x={12 * i}
              y={-7 - i * i}
              color={i % 2 === 0 ? gold : coral}
              r={7}
            />
          ))
        ) : null}
      </g>
    </At>
  );
}

export function Receptor(pos: Piece) {
  return (
    <At color={lilac} {...pos}>
      <path
        d="M-12 -80V-38L-29 -14M12 -80V-38L29 -14"
        fill="none"
        stroke="currentColor"
        strokeWidth="13"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <rect
        x="-24"
        y="-66"
        rx="10"
        width="22"
        height="34"
        fill="#594287"
        stroke="currentColor"
        strokeWidth="3"
      />
      <rect
        x="2"
        y="-66"
        rx="10"
        width="22"
        height="34"
        fill="#594287"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M-43 -31Q-20 -48 -8 -19L-20 -3L-51 -16ZM43 -31Q20 -48 8 -19L20 -3L51 -16Z"
        stroke="currentColor"
        strokeWidth="3"
        fill="#594287"
      />
    </At>
  );
}

// Moving particles fade in at their origin, then travel towards the recipient.
// Distinct positions remain visible in still and reduced-motion views.
export function Release({ color = gold, ...pos }: Piece) {
  return (
    <At {...pos}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} className="mech-signal">
          <Bead
            x={i * 13}
            y={[-10, 9, -2, 14, -13, -5][i] ?? 0}
            r={i % 2 ? 7 : 5}
            color={color}
          />
        </g>
      ))}
    </At>
  );
}

export function Tissue({
  count = 4,
  color = blue,
  ...pos
}: Piece & { count?: number }) {
  return (
    <At color={color} {...pos}>
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${(i - (count - 1) / 2) * 44} 0)`}>
          <rect
            x="-21"
            y="-35"
            width="42"
            height="70"
            rx="11"
            fill="#142d47"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="-16"
            y="-31"
            width="32"
            height="59"
            rx="9"
            fill="currentColor"
            opacity=".24"
          />
          <ellipse
            cy="9"
            rx="11"
            ry="15"
            fill="#16223a"
            stroke="currentColor"
            strokeOpacity=".65"
          />
        </g>
      ))}
    </At>
  );
}

export function Split({ color = lilac, ...pos }: Piece) {
  return (
    <At color={color} {...pos}>
      <g className="mech-break">
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i} transform={`rotate(${(i * 360) / 7})`}>
            <circle
              cy="-40"
              r={i % 2 ? 15 : 19}
              fill="#302e55"
              stroke="currentColor"
              strokeWidth="2.8"
            />
            <circle cy="-42" r="7" fill="currentColor" opacity=".65" />
          </g>
        ))}
      </g>
      <circle r="19" fill="currentColor" opacity=".8" />
    </At>
  );
}

export function MicroLabel({
  x = 0,
  y = 0,
  text,
  color = "#deefff",
}: {
  x?: number;
  y?: number;
  text: string;
  color?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fill={color}
      fontSize="18"
      fontWeight="650"
      stroke="#0b1626"
      strokeWidth="5"
      paintOrder="stroke"
    >
      {text}
    </text>
  );
}

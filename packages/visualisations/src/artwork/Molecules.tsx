import { useId } from "react";

export const aqua = "#4ce1d0",
  lilac = "#bc91ff",
  amber = "#ffb74e";

function DomainGradient({ id, color }: { id: string; color: string }) {
  const shadow = color === aqua ? "#135364" : "#543688";
  return (
    <linearGradient id={id} x1="0" x2=".28" y1="0" y2="1">
      <stop stopColor={color} />
      <stop offset=".37" stopColor={shadow} />
      <stop offset=".88" stopColor={shadow} />
      <stop offset="1" stopColor={color} stopOpacity=".75" />
    </linearGradient>
  );
}

export function MHCII() {
  const id = useId();
  const fill = "url(#" + id + ")";
  return (
    <g stroke={aqua} strokeWidth="2" fill={fill}>
      <defs>
        <DomainGradient color={aqua} id={id} />
      </defs>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(1 ${side})`}>
          <path
            d="M-39 14Q-31 6 -21 10L32 14V27L-20 21Q-31 26 -39 14Z"
            fill="#1b6772"
          />
          <path
            d="M24 17C26 1 57 -3 80 5C109 16 105 36 83 44C55 54 19 43 24 17Z"
            fill={fill}
          />
          <path
            d="M92 22Q95 3 121 3H148Q160 3 165 24Q171 41 182 38Q195 35 191 49C185 66 138 60 124 48Q94 47 92 22Z"
            fill={fill}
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
  );
}

export function TCellReceptor() {
  const id = useId();
  const fill = "url(#" + id + ")";
  return (
    <g stroke={lilac} strokeWidth="2" fill={fill}>
      <defs>
        <DomainGradient color={lilac} id={id} />
      </defs>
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
  );
}

export function BCellReceptor() {
  const id = useId();
  const fill = "url(#" + id + ")";
  return (
    <g stroke={aqua} strokeWidth="2" fill={fill}>
      <defs>
        <DomainGradient color={aqua} id={id} />
      </defs>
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
  );
}

export function Peptide() {
  const id = useId();
  return (
    <g>
      <defs>
        <radialGradient id={id} cx=".31" cy=".21" r=".8">
          <stop stopColor="#ffedba" />
          <stop offset=".48" stopColor={amber} />
          <stop offset="1" stopColor="#ad550e" />
        </radialGradient>
      </defs>

      {[0, 3, 0, -3, 1, 3, 0].map((x, i) => (
        <circle
          key={i}
          cx={x}
          cy={i * 11 - 33}
          r="7.5"
          stroke={amber}
          fill={"url(#" + id + ")"}
        />
      ))}
    </g>
  );
}

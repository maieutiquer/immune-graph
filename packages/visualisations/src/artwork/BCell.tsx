import { useId } from "react";

import CellSurface from "./CellSurface.js";

export default function BCell() {
  const id = useId();
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-body`} cx=".28" cy=".2" r=".84">
          <stop stopColor="#99fbee" />
          <stop offset=".23" stopColor="#28c4ba" />
          <stop offset=".54" stopColor="#078488" />
          <stop offset=".86" stopColor="#05485d" />
          <stop offset="1" stopColor="#0b9396" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1=".2" x2=".8" y1="0" y2="1">
          <stop stopColor="#f0fffa" />
          <stop offset=".46" stopColor="#58f3d9" />
          <stop offset="1" stopColor="#21a7b3" />
        </linearGradient>
        <radialGradient id={`${id}-core`} cx=".32" cy=".17" r=".87">
          <stop stopColor="#138fa9" />
          <stop offset=".45" stopColor="#095980" />
          <stop offset=".9" stopColor="#092b52" />
          <stop offset="1" stopColor="#0c4665" />
        </radialGradient>
        <linearGradient id={`${id}-receptor`} x2="0" y2="1">
          <stop stopColor="#efffbe" />
          <stop offset=".52" stopColor="#86f7be" />
          <stop offset="1" stopColor="#34c9ab" />
        </linearGradient>
        <path
          id={`${id}-y`}
          d="M-9 0V-24L-28-43Q-34-49-28-56Q-22-62-15-56L0-39L15-56Q22-62 28-56Q34-49 28-43L9-24V0Q0 6-9 0Z"
          fill={`url(#${id}-receptor)`}
          stroke="#066b71"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        <g id={`${id}-vesicle`} stroke="#9afbeb" strokeWidth="3">
          <circle r="16" fill="#55efdb" fillOpacity=".29" strokeOpacity=".48" />
          <path d="M-9 -4Q-7 -10 0 -10" fill="none" strokeLinecap="round" />
        </g>
      </defs>
      <g transform="translate(360 360)">
        <circle
          r="294"
          fill={`url(#${id}-body)`}
          stroke={`url(#${id}-rim)`}
          strokeWidth="10"
        />
        <circle
          r="278"
          fill="none"
          stroke="#9dffed"
          strokeOpacity=".56"
          strokeWidth="3"
        />
        <path
          d="M-248 63C-281-62-190-241-38-250M-230 128Q-180 217-80 237"
          fill="none"
          stroke="#c1fff4"
          strokeOpacity=".48"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M-151-8C-59-62-95-132 18-158C129-183 219-76 209 36S95 207-16 185C-127 163-255 53-151-8Z"
          fill="#00394d"
          opacity=".58"
        />
        <path
          d="M-164-26C-80-73-110-148 6-178C121-208 219-86 194 29C171 136 89 184-19 166S-269 32-164-26Z"
          fill={`url(#${id}-core)`}
          stroke="#2bb8bc"
          strokeWidth="5"
        />
        <path
          d="M-178 31C-179-19-99-29-79-92S13-171 52-158M-120 95C-45 153 89 171 142 58"
          fill="none"
          stroke="#42aabd"
          strokeOpacity=".54"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <ellipse
          cx="46"
          cy="-19"
          rx="74"
          ry="81"
          fill="#083561"
          opacity=".56"
          transform="rotate(25)"
        />
        <path
          d="M6-69Q38-106 82-75"
          stroke="#72dcea"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
          opacity=".29"
        />
        <CellSurface
          vesicleId={`${id}-vesicle`}
          receptorId={`${id}-y`}
          vesicles={[
            [-161, -106],
            [-84, -207, 0.67],
            [146, -157],
            [224, 83, 0.76],
            [-39, 214],
            [-196, 102, 0.66],
          ]}
          receptors={[
            [-197, -11, -58, 0.85],
            [-112, 162, 25, 0.79],
            [55, -196, 15, 0.82],
            [197, -74, 47, 0.82],
            [107, 202, 25, 0.8],
          ]}
          radius={288}
          phase={-6}
        />
      </g>
    </g>
  );
}

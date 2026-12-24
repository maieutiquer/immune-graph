import { useId } from "react";

import CellSurface from "./CellSurface.js";

export default function HelperTCell() {
  const id = useId();
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-body`} cx=".25" cy=".19" r=".87">
          <stop stopColor="#eed9ff" />
          <stop offset=".22" stopColor="#bc86f2" />
          <stop offset=".52" stopColor="#8446c3" />
          <stop offset=".88" stopColor="#422576" />
          <stop offset="1" stopColor="#9c59d0" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1=".3" x2=".65" y1="0" y2="1">
          <stop stopColor="#fff5ff" />
          <stop offset=".46" stopColor="#dbabff" />
          <stop offset="1" stopColor="#a56def" />
        </linearGradient>
        <radialGradient id={`${id}-core`} cx=".29" cy=".18" r=".94">
          <stop stopColor="#b853e8" />
          <stop offset=".38" stopColor="#7226ad" />
          <stop offset=".86" stopColor="#3b125f" />
          <stop offset="1" stopColor="#591e84" />
        </radialGradient>
        <linearGradient id={`${id}-stem`} x2="0" y2="1">
          <stop stopColor="#f9deff" />
          <stop offset=".54" stopColor="#db9fff" />
          <stop offset="1" stopColor="#ad71e6" />
        </linearGradient>
        <g
          id={`${id}-chains`}
          fill={`url(#${id}-stem)`}
          stroke="#6b3b97"
          strokeWidth="3.5"
        >
          <rect x="-18" y="-55" width="18" height="60" rx="9" />
          <rect x="0" y="-55" width="18" height="60" rx="9" />
          <path d="M-16-29H16" strokeOpacity=".54" />
        </g>

        <path
          id={`${id}-edge`}
          d="M0-291C31-291 24-314 60-300S85-261 111-269S148-301 169-262S169-229 206-206S240-211 264-170S255-140 269-111S303-96 301-58S291-38 291 0S313 29 301 60S263 80 269 111S296 155 262 170S212 179 206 206S201 258 169 264S133 253 111 269S90 310 60 302S28 284 0 291S-33 313-60 301S-83 265-111 269S-165 290-169 263S-175 212-206 206S-262 204-264 169S-254 134-269 111S-316 85-302 60S-285 29-291 0S-314-28-301-60S-268-80-269-111S-288-147-263-169S-216-176-206-206S-201-259-169-263S-136-248-111-269S-89-311-60-301S-31-291 0-291Z"
        />
        <g id={`${id}-vesicle`} stroke="#f4cbff" strokeWidth="3">
          <circle r="17" fill="#e69aff" fillOpacity=".34" strokeOpacity=".45" />
          <path d="M-10-4Q-7-11 0-11" fill="none" strokeLinecap="round" />
        </g>
      </defs>
      <g transform="translate(360 360)">
        <use
          href={`#${id}-edge`}
          fill={`url(#${id}-body)`}
          stroke={`url(#${id}-rim)`}
          strokeWidth="9"
        />
        <use
          href={`#${id}-edge`}
          transform="scale(.93)"
          stroke="#e7c2ff"
          strokeOpacity=".71"
          strokeWidth="4"
          fill="none"
        />
        <path
          d="M-223 110C-243 47-217 11-253-24S-229-116-168-161S-174-208-67-218S-3-240 60-251M134 212C168 171 204 192 197 141S233 105 232 58"
          fill="none"
          stroke="#f8dfff"
          strokeOpacity=".43"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M-165-8C-143-129-39-196 92-144C215-95 204 52 137 142S-210 222-165-8Z"
          fill="#28134d"
          opacity=".5"
        />
        <path
          d="M-178-22C-155-138-29-215 88-164C213-110 187 45 126 116S-223 210-178-22Z"
          fill={`url(#${id}-core)`}
          stroke="#cb78ee"
          strokeWidth="5"
        />
        <path
          d="M-151-28Q-112-152 16-155M-95 94C2 162 122 95 138 31"
          fill="none"
          stroke="#d879ff"
          strokeOpacity=".42"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <ellipse
          cx="-18"
          cy="-32"
          rx="73"
          ry="84"
          fill="#46106c"
          opacity=".56"
          transform="rotate(37)"
        />
        <path
          d="M-59-71Q-13-127 33-95"
          stroke="#ecadff"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
          opacity=".33"
        />
        <CellSurface
          vesicleId={`${id}-vesicle`}
          receptorId={`${id}-chains`}
          vesicles={[
            [-184, -97],
            [-134, 125, 0.69],
            [2, 207],
            [224, 13, 0.61],
            [155, -137],
          ]}
          receptors={[
            [-194, 31, -53, 0.8],
            [-69, -180, -15, 0.8],
            [193, -64, 30, 0.79],
            [91, 188, 33, 0.84],
          ]}
          radius={287}
        />
      </g>
    </g>
  );
}

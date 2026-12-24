import { useId } from "react";

export default function ProteinAntigen() {
  const id = useId();
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-outer`} x1=".09" x2=".95" y1=".85" y2=".18">
          <stop stopColor="#f88019" />
          <stop offset=".39" stopColor="#ffbe47" />
          <stop offset=".6" stopColor="#ffdd74" />
          <stop offset=".91" stopColor="#ff9026" />
          <stop offset="1" stopColor="#f2680e" />
        </linearGradient>
        <linearGradient id={`${id}-inner`} x1=".4" x2=".6" y1="0" y2="1">
          <stop stopColor="#ed7318" />
          <stop offset=".49" stopColor="#96340b" />
          <stop offset="1" stopColor="#e36514" />
        </linearGradient>
        <linearGradient id={`${id}-loop`} x2=".3" y2="1">
          <stop stopColor="#ffd969" />
          <stop offset="1" stopColor="#ed6417" />
        </linearGradient>
        <path
          id={`${id}-underside`}
          d="M25 35C4 35 14-35 60-35H25C-21-35-31 35-10 35Z"
          fill={`url(#${id}-inner)`}
          stroke="#ff9d30"
          strokeWidth="2"
        />
        <g id={`${id}-turn`}>
          <path
            d="M0-35C47-35 60 35 25 35H-10C25 35 12-35-35-35Z"
            fill={`url(#${id}-outer)`}
            stroke="#ffbb48"
            strokeWidth="2"
          />
          <path
            d="M-25-33Q3-29 12-6"
            fill="none"
            stroke="#fff1a1"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
        <g id={`${id}-helix`}>
          {[0, 60, 120].map((x) => (
            <use key={x} href={`#${id}-underside`} x={x} />
          ))}
          {[180, 120, 60, 0].map((x) => (
            <use key={x} href={`#${id}-turn`} x={x} />
          ))}
        </g>
        <path
          id={`${id}-folds`}
          d="M47 227C0 166 75 174 72 135S144 151 158 78S214 68 247 61S302 61 302 97S354 89 355 134S409 235 355 227Q334 226 331 264C326 321 299 285 261 337S215 373 186 367S110 343 114 313S69 302 60 273Q59 255 47 227Z"
        />
      </defs>
      <g strokeLinejoin="round">
        <use
          href={`#${id}-folds`}
          fill="none"
          stroke="#ad400a"
          strokeWidth="13"
        />
        <use
          href={`#${id}-folds`}
          fill="none"
          stroke={`url(#${id}-loop)`}
          strokeWidth="8"
        />
        <path
          d="M63 212C84 112 157 71 230 96S354 153 353 214S270 324 202 328S40 276 63 212Z"
          fill="#952f11"
        />
        <use
          href={`#${id}-helix`}
          transform="translate(200 80) rotate(34) scale(.8)"
        />
        <use
          href={`#${id}-helix`}
          transform="translate(81 228) rotate(-57) scale(.86)"
        />
        <path
          d="M67 261Q151 226 143 163C137 104 223 134 234 155S325 224 343 159"
          stroke="#f68223"
          strokeWidth="14"
          fill="none"
        />
        <use
          href={`#${id}-helix`}
          transform="translate(121 269) rotate(-51) scale(.95)"
        />
        <path
          d="M88 275C111 255 90 319 133 312S134 242 173 245S175 184 218 192S266 132 309 139"
          fill="none"
          stroke="#ffbd4e"
          strokeWidth="9"
        />
        <use href={`#${id}-helix`} transform="translate(178 313) rotate(-33)" />
        <path
          d="M134 303C167 294 142 347 168 353S199 342 215 344"
          stroke="#f79027"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </g>
  );
}

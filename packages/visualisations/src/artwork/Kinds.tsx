// Category emblems, not anatomical models. Draw each once in the atlas sprite.
const mint = "#6ef1d8";
const gold = "#ffc66b";
const blue = "#83caff";
const lilac = "#c2a5ff";
const rose = "#ff91ae";

export const emblems = {
  Cell: (
    <>
      <path
        d="M7 23C8 10 18 4 28 6S45 17 42 28S32 45 19 42S3 35 7 23Z"
        fill="#197e80"
        stroke={mint}
      />
      <path
        d="M9 22Q14 5 29 9Q41 13 40 25Q33 40 19 38Q7 36 9 22"
        fill="#30bfb2"
      />
      <path
        d="M18 29C15 21 24 16 31 19S37 33 31 34Q21 37 18 29"
        fill="#25598a"
        stroke="#88efed"
      />
      <path d="M13 21Q14 15 21 13" stroke="#dbfff6" />
      <path d="M13 29h.1M30 14h.1M23 25h.1" stroke="#adfff2" strokeWidth="3" />
    </>
  ),
  Interaction: (
    <g transform="rotate(-35 24 24)">
      <rect
        x="3"
        y="15"
        width="25"
        height="18"
        rx="9"
        stroke={mint}
        strokeWidth="5"
      />
      <rect
        x="20"
        y="15"
        width="25"
        height="18"
        rx="9"
        stroke={gold}
        strokeWidth="5"
      />
      <path d="M24 17Q29 20 27 27" stroke={mint} strokeWidth="5" />
      <path d="M10 15h6m16 0h5" stroke="white" />
    </g>
  ),
  Molecule: (
    <>
      <path
        d="M10 16L26 26L37 10M26 26L20 39M26 26L39 35"
        stroke={gold}
        strokeWidth="4"
      />
      <g fill="#e78633" stroke={gold}>
        <circle cx="10" cy="16" r="6" />
        <circle cx="37" cy="10" r="5" />
        <circle cx="20" cy="39" r="5" />
        <circle cx="39" cy="35" r="4" />
        <circle cx="26" cy="26" r="8" />
      </g>
      <path d="M8 14h.1M23 24l2-2M36 9h.1" stroke="#fff4cc" strokeWidth="3" />
    </>
  ),
  Process: (
    <>
      <path
        d="M8 23A16 16 0 0 1 36 13L40 18M40 25A16 16 0 0 1 12 35L8 30"
        stroke={blue}
        strokeWidth="4"
      />
      <path d="M41 8L42 20L30 19M7 40L6 28L18 29" fill={blue} />
      <path d="M27 12L15 26H23L21 36L33 21H25Z" fill={gold} />
    </>
  ),
  Defence: (
    <>
      <path
        d="M24 3Q30 9 41 10V22Q40 35 24 44Q8 35 7 22V10Q18 9 24 3Z"
        fill="#246d91"
        stroke={blue}
      />
      <path d="M24 8V39Q12 31 12 22V14Q19 13 24 8" fill="#3ec7c0" />
      <path d="M16 23L22 29L33 17" stroke="#e0fff8" strokeWidth="4" />
    </>
  ),
  Location: (
    <>
      <ellipse cx="24" cy="40" rx="17" ry="4" stroke="#6b88b2" />
      <path
        d="M24 39Q9 25 9 17A15 14 0 1 1 39 17Q39 25 24 39"
        fill="#bf4979"
        stroke={rose}
      />
      <circle cx="24" cy="17" r="6" fill="#ffe4ea" />
    </>
  ),
  Transport: (
    <>
      <path
        d="M6 38C2 4 41 44 38 10M14 39C9 19 49 48 45 12"
        stroke={mint}
        strokeWidth="3"
      />
      <path d="M4 20Q11 12 19 14" stroke={blue} strokeDasharray="2 5" />
      <circle cx="29" cy="11" r="6" fill="#e38f41" stroke={gold} />
      <circle cx="20" cy="31" r="4" fill="#fff3cd" />
    </>
  ),
  Tissue: (
    <g fill="#a44d78" stroke={rose}>
      <path d="M24 3L34 9V20L24 26L14 20V9Z M13 22L23 28V39L13 45L3 39V28Z M35 22L45 28V39L35 45L25 39V28Z" />
      <path d="M24 14h.1M13 33h.1M35 33h.1" strokeWidth="7" stroke="#ffd1c9" />
    </g>
  ),
  Organ: (
    <>
      <path
        d="M10 12C18 3 26 9 24 15C24 7 37 5 41 16C47 29 30 39 24 43C15 37-1 24 10 12Z"
        fill="#b14e73"
        stroke={rose}
      />
      <path
        d="M5 24H16L21 16L26 32L31 24H43"
        stroke="#ffe0bd"
        strokeWidth="3"
      />
    </>
  ),
  Receptor: (
    <>
      <path
        d="M6 36Q24 32 42 36M6 41Q24 37 42 41"
        stroke={blue}
        strokeWidth="3"
      />
      <path
        d="M24 39V22M13 11Q12 24 24 24Q36 24 35 11"
        stroke={mint}
        strokeWidth="6"
      />
      <circle cx="24" cy="11" r="6" fill="#e18c34" stroke={gold} />
    </>
  ),
  Community: (
    <g transform="rotate(32 24 24)">
      <rect
        x="6"
        y="16"
        width="10"
        height="24"
        rx="5"
        fill="#238b84"
        stroke={mint}
      />
      <rect
        x="20"
        y="5"
        width="10"
        height="21"
        rx="5"
        fill="#7753bc"
        stroke={lilac}
      />
      <circle cx="26" cy="36" r="6" fill="#bb7843" stroke={gold} />
      <circle cx="39" cy="23" r="5" fill="#b45383" stroke={rose} />
      <path d="M10 22v4M24 10v4" stroke="white" />
    </g>
  ),
  Complex: (
    <g fill="#684ba9" stroke={lilac}>
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <circle
          key={angle}
          cx="24"
          cy="10"
          r="7"
          transform={"rotate(" + angle + " 24 24)"}
        />
      ))}
    </g>
  ),
  Structure: (
    <>
      <path d="M5 14L24 4L43 14V34L24 44L5 34Z" fill="#51428b" stroke={lilac} />
      <path d="M6 14L24 24L42 14L24 5Z" fill="#927edf" />
      <path d="M6 14L24 24L42 14M24 24V43" stroke="#ebe4ff" />
    </>
  ),
  Concept: (
    <>
      <path
        d="M17 33C17 28 10 25 10 17A14 14 0 0 1 38 17C38 25 31 28 31 33Z"
        fill="#b5742f"
        stroke={gold}
      />
      <path d="M18 38H30M21 43H27" stroke={mint} strokeWidth="3" />
      <path d="M21 32V23L17 17L24 21L31 17L27 23V32" stroke="#fff3bc" />
    </>
  ),
};

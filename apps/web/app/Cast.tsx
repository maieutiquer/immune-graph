import { MessageCircleMore, MessageCircleOff } from "lucide-react";

// These portraits belong to the fictional commentary, never the diagrams.
function Protein() {
  return (
    <>
      <path
        fill="#f69736"
        stroke="#ffd28a"
        strokeWidth="2"
        d="M12 17C12 6 27 3 33 11C43 5 54 14 51 24C62 29 58 45 49 46C46 59 32 60 25 54C13 60 4 48 9 40C0 32 3 21 12 17Z"
      />
      <path
        fill="#ffbe57"
        d="M11 30C12 14 41 9 49 26S37 52 25 49S10 42 11 30"
      />
      <path
        stroke="#b65523"
        d="M12 17Q18 14 24 18M33 11Q29 14 30 18M51 24Q49 21 44 21M9 40Q12 44 18 42M25 54Q31 51 31 48M49 46Q49 41 45 40"
      />
      <path stroke="#fff1ba" d="M16 13Q20 9 24 11M11 25L9 29" />
      <path
        fill="#432426"
        stroke="#432426"
        d="M26 35Q32 37 39 33Q35 46 26 35Z"
      />
      <path stroke="#432426" strokeWidth="4" d="M22 28v3m19-5v3" />
      <path
        fill="#fff1ae"
        d="M53 1L55 7L61 9L55 11L53 17L51 11L45 9L51 7ZM9 45L11 50L16 52L11 54L9 59L7 54L2 52L7 50Z"
      />
    </>
  );
}

function BCell() {
  return (
    <>
      <path
        stroke="#69ecdb"
        strokeWidth="3"
        d="M32 13V6L27 2M32 6L37 2M12 23L6 20L5 14M6 20L1 22M51 23L57 20L58 14M57 20L62 22M17 49L12 55L6 54M12 55L13 61M47 49L52 55L58 54M52 55L51 61"
      />
      <circle cx="32" cy="33" r="23" fill="#28b6ae" stroke="#91ffed" />
      <circle cx="32" cy="30" r="20" fill="#6ce8cf" />
      <path stroke="#d4fff0" d="M17 23Q20 17 26 16" />
      <path
        fill="#ee4879"
        stroke="#85274d"
        strokeWidth="1.5"
        d="M22 36C7 26 19 21 22 27C26 20 37 26 22 36ZM42 36C27 26 39 21 42 27C46 20 57 26 42 36Z"
      />
      <path stroke="#103443" d="M27 39Q32 45 37 39" />
    </>
  );
}

function Peptide() {
  return (
    <g transform="rotate(-15 32 32)">
      <path
        stroke="#ffb346"
        strokeWidth="13"
        strokeDasharray="1 9"
        d="M6 32H59"
      />
      <rect
        x="14"
        y="21"
        width="36"
        height="22"
        rx="11"
        fill="#ffbc5a"
        stroke="#ffe0a2"
        strokeWidth="2"
      />
      <path stroke="#442625" d="M23 30v2m18-2v2m-12 4h6" />
    </g>
  );
}

function Mhc() {
  return (
    <>
      <path
        fill="#32b7ac"
        stroke="#89fbea"
        d="M15 54L10 22Q9 11 18 11Q25 11 26 19Q32 33 38 19Q39 11 46 11Q55 11 54 22L49 54Q32 61 15 54Z"
      />
      <path fill="#69e8d2" d="M12 23Q32 41 52 23L49 42Q32 54 15 42Z" />
      <path
        stroke="#ffbc52"
        strokeWidth="8"
        strokeDasharray="1 7"
        d="M24 13H41"
      />
      <path
        stroke="#103443"
        d="M19 36Q22 31 25 36M39 36Q42 31 45 36M28 40Q32 44 36 40"
      />
      <path
        fill="#fff1ae"
        d="M56 31L58 37L64 39L58 41L56 47L54 41L48 39L54 37ZM7 1L9 6L14 8L9 10L7 15L5 10L0 8L5 6Z"
      />
    </>
  );
}

const cast = {
  antigen: {
    name: "Protein",
    Portrait: Protein,
    line: "My agent promised me a big part.",
  },
  bcell: {
    name: "B cell",
    Portrait: BCell,
    line: "We just met and I’m already attached.",
  },
  peptide: {
    name: "Peptide",
    Portrait: Peptide,
    line: "This is my big part? I’m calling my agent.",
  },
  mhc: {
    name: "MHC II",
    Portrait: Mhc,
    line: "Finally, some recognition for the supporting cast!",
  },
};

export function Cast({
  speaker,
  enabled,
  toggle,
}: {
  speaker: keyof typeof cast;
  enabled: boolean;
  toggle: () => void;
}) {
  const { name, Portrait, line } = cast[speaker];
  return (
    <>
      <button
        className="cast-toggle"
        aria-label="Cast commentary"
        aria-pressed={enabled}
        title={enabled ? "Hide cast commentary" : "Show cast commentary"}
        onClick={toggle}
      >
        {enabled ? <MessageCircleMore /> : <MessageCircleOff />}
      </button>
      {enabled && (
        <figure key={speaker} className="cast" aria-label="Fictional dialogue">
          <svg
            width="52"
            height="52"
            viewBox="0 0 64 64"
            aria-hidden="true"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          >
            <Portrait />
          </svg>
          <figcaption>
            <b>{name}</b> “{line}”
          </figcaption>
        </figure>
      )}
    </>
  );
}

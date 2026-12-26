export function AtlasBook() {
  return (
    <>
      <path
        fill="#27849d"
        stroke="#77dfed"
        d="M4 13Q18 7 32 16Q46 7 60 13V54Q46 50 32 58Q18 50 4 54Z"
      />
      <path
        fill="#fff1d2"
        stroke="#fdd897"
        d="M8 9Q22 6 32 14Q42 6 56 9V48Q44 45 32 53Q20 45 8 48Z"
      />
      <path stroke="#e1ae76" strokeWidth="2" d="M32 15V49" />
      <path fill="#ff6374" d="M42 10V25L46 21L50 24V9Z" />
      <g stroke="#17263a">
        <circle cx="21" cy="30" r="7" />
        <circle cx="43" cy="30" r="7" />
        <path d="M28 29H36M28 39Q32 44 36 39" />
        <path className="book-eyes" d="M22 30v1M44 30v1" />
        <path
          className="book-blink"
          display="none"
          d="M18 31Q21 34 24 31M40 31Q43 34 46 31"
        />
      </g>
    </>
  );
}

export function BookIcon({ size = 36 }: { size?: number }) {
  return (
    <svg
      className="book-icon"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    >
      <AtlasBook />
    </svg>
  );
}

import type { KeyboardEvent } from "react";

const nodes = [
  {
    id: "antigen",
    x: 420,
    y: 99,
    r: 65,
    color: "#ffb751",
    name: "Protein antigen",
  },
  { id: "bcell", x: 173, y: 319, r: 114, color: "#44e5d4", name: "B cell" },
  {
    id: "tcell",
    x: 667,
    y: 319,
    r: 112,
    color: "#bf98ff",
    name: "Helper T cell",
  },
];

type Props = { inspect: (id: string) => void; topic: string; vector: boolean };

export default function Network({ inspect, topic, vector }: Props) {
  function control(id: string, label: string) {
    return {
      role: "button",
      "aria-label": label,
      tabIndex: 0,
      className: "target",
      onClick: () => inspect(id),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          inspect(id);
        }
      },
    };
  }
  function edge(
    id: string,
    label: string,
    x: number,
    y: number,
    d: string,
    col: string,
    w: number,
    marker: string,
  ) {
    return (
      <g {...control(id, label)} color={col}>
        <path d={d} fill="none" stroke="transparent" strokeWidth="30" />
        <path
          d={d}
          className="wire"
          fill="none"
          stroke={col}
          strokeWidth="2"
          strokeDasharray="6 6"
          markerEnd={"url(#" + marker + ")"}
        />
        <g transform={"translate(" + x + " " + y + ")"}>
          <rect
            x={-w / 2}
            y="-18"
            width={w}
            height="36"
            rx="18"
            fill="#101c2a"
            stroke={col}
            strokeOpacity={topic === id ? 1 : 0.32}
          />
          <text y="6" fill={col} fontSize={16} fontWeight={550}>
            {label}
          </text>
        </g>
      </g>
    );
  }

  return (
    <svg
      className="network"
      viewBox="0 0 840 560"
      width="100%"
      height="100%"
      textAnchor="middle"
      aria-label="Linked recognition network"
      role="group"
    >
      <desc>
        The B cell binds the protein, then presents a peptide on MHC II to a
        helper T cell. The helper T cell can provide help to the B cell. Select
        an object or relationship for evidence.
      </desc>
      <defs>
        {nodes.map(({ id, color }) => (
          <g key={id}>
            <radialGradient id={id + "-halo"}>
              <stop offset="0" stopColor={color} stopOpacity=".33" />
              <stop offset=".54" stopColor={color} stopOpacity=".115" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </radialGradient>
            <marker
              id={id + "-arrow"}
              viewBox="0 0 12 12"
              refX="10"
              refY="6"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path fill={color} d="M0 0L12 6 0 12 3 6Z" />
            </marker>
          </g>
        ))}
      </defs>
      {nodes.map(({ id, x, y, r }) => (
        <circle
          key={id}
          cx={x}
          cy={y}
          r={id === "antigen" ? r * 1.6 : r * 2}
          fill={"url(#" + id + "-halo)"}
          pointerEvents="none"
        />
      ))}
      {edge(
        "capture",
        "Binds",
        200,
        133,
        "M169 196 Q173 69 341 94",
        "#ffbe65",
        82,
        "antigen-arrow",
      )}
      {edge(
        "processing",
        "Presents peptide",
        420,
        256,
        "M287 277 Q420 235 549 277",
        "#5ae3d2",
        169,
        "bcell-arrow",
      )}
      {edge(
        "recognition",
        "Provides help",
        420,
        390,
        "M553 357 Q420 423 288 357",
        "#c09aff",
        145,
        "tcell-arrow",
      )}
      {nodes.map(({ id, x, y, r, color, name }) => (
        <g
          key={id}
          transform={"translate(" + x + " " + y + ")"}
          {...control(id, name)}
          color={color}
        >
          <circle
            r={r + 6}
            fill="transparent"
            stroke={color}
            strokeOpacity={topic === id ? 1 : 0.23}
            strokeWidth={topic === id ? 2 : 1}
            className="orbit"
          />
          <circle
            r={r + 13}
            strokeDasharray="1 6"
            strokeLinecap="round"
            fill="none"
            stroke={color}
            opacity=".42"
          />
          <image
            href={"/" + id + (vector ? ".svg" : ".webp")}
            x={-r}
            y={-r}
            width={r * 2}
            height={r * 2}
            className="cell-art"
          />
          <text
            fill={color}
            y={r + 48}
            fontWeight="700"
            fontSize="22"
            letterSpacing="-.45"
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  );
}

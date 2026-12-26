import { type KeyboardEvent, useId } from "react";

import { Artwork } from "./Artwork.js";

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
] as const;

type Props = { inspect: (id: string) => void; topic: string };

export default function Network({ inspect, topic }: Props) {
  const prefix = useId();
  function control(id: string, label: string) {
    return {
      role: "button",
      "aria-label": label,
      tabIndex: 0,
      className: "target",
      "data-concept": id,
      "data-focus": topic === id ? id : undefined,
      "aria-current": topic === id ? ("true" as const) : undefined,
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
          markerEnd={"url(#" + prefix + marker + ")"}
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
            <radialGradient id={prefix + id + "-halo"}>
              <stop offset="0" stopColor={color} stopOpacity=".33" />
              <stop offset=".54" stopColor={color} stopOpacity=".115" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </radialGradient>
            <marker
              id={prefix + id + "-arrow"}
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
          fill={"url(#" + prefix + id + "-halo)"}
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
        "Can help",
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
            className="constellation"
            r={r + 13}
            strokeDasharray="1 6"
            strokeLinecap="round"
            fill="none"
            stroke={color}
            opacity=".42"
          />
          <circle
            className="reticle"
            r={r + 14}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="5 20"
            opacity="0"
            pointerEvents="none"
          />
          <circle
            className="tracker"
            r={r + 13}
            pathLength="100"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="7 2 0.1 90.9"
            fill="none"
            opacity="0"
            pointerEvents="none"
          />
          <g className="cell-art">
            <Artwork name={id} x={-r} y={-r} size={r * 2} />
          </g>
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

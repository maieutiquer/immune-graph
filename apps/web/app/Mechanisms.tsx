import type { Entry } from "@repo/knowledge-base";
import { mechanismFor } from "@repo/knowledge-base/mechanisms";
import { useId } from "react";

import { MechanismActor } from "./MechanismActors";
import { blue, gold, lilac, mint } from "./MechanismArt";

type Props = {
  focus: string;
  catalog: Record<string, Entry>;
  inspect: (id: string) => void;
};

function Between({ link, x, gap }: { link: string; x: number; gap: number }) {
  if (link === "·")
    return (
      <path
        d={`M${x} 182v156`}
        stroke="#41556d"
        strokeWidth="1.5"
        strokeDasharray="3 7"
      />
    );
  if (link === "+")
    return (
      <path
        d={`M${x - 12} 260h24 M${x} 248v24`}
        fill="none"
        stroke="#9eafca"
        strokeWidth="4"
        strokeLinecap="round"
      />
    );
  return (
    <g
      transform={`translate(${x} 260) scale(${link === "<" ? -1 : 1} 1)`}
      fill="none"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={`M${-gap} 0H${gap - 4}`} stroke="#46627e" />
      <path
        d={`M${-gap} 0H${gap - 4}`}
        stroke={mint}
        strokeDasharray="3 12"
        className="mech-flow"
      />
      <path d={`M${gap - 10} -9l10 9 -10 9`} stroke={mint} />
    </g>
  );
}

export function Mechanisms({ focus, catalog, inspect }: Props) {
  const scene = mechanismFor(focus);
  const uid = useId();
  const count = scene.actors.length;
  const stride = count === 3 ? 246 : 370;
  const radius = count === 3 ? 100 : 119;
  const colors = [mint, lilac, gold];
  return (
    <svg
      className="mech"
      viewBox="0 0 840 560"
      width="100%"
      height="100%"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- SVG has no fieldset equivalent.
      role="group"
      aria-labelledby={uid + "-title"}
      aria-describedby={uid + "-desc"}
      textAnchor="middle"
    >
      <title id={uid + "-title"}>{scene.title}</title>
      <desc id={uid + "-desc"}>
        {scene.caption}{" "}
        {scene.actors
          .map(
            ([topic, name, detail]) =>
              (catalog[topic]?.title ?? name) + " — " + detail,
          )
          .join(". ")}
        . Schematic examples, sizes and counts are illustrative.
      </desc>
      <defs>
        <radialGradient id={uid + "-light"}>
          <stop stopColor={blue} stopOpacity=".17" />
          <stop stopColor={mint} offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      {scene.actors.map(([topic, name, detail], i) => {
        const x = 420 + (i - (count - 1) / 2) * stride;
        const active = topic === focus;
        const color = colors[i] ?? mint;
        const link = scene.flow[i];
        return (
          <g key={topic}>
            {link && (
              <Between
                x={x + stride / 2}
                link={link}
                gap={stride / 2 - radius - 7}
              />
            )}
            <g
              transform={`translate(${x} 260)`}
              data-focus={active ? focus : undefined}
              className="mech-target"
              color={color}
            >
              <g aria-hidden="true">
                <ellipse
                  rx={count === 1 ? 258 : radius + 22}
                  ry={radius + 18}
                  fill={`url(#${uid}-light)`}
                />
                <g
                  className="mech-beacon"
                  transform={count === 1 ? "scale(2 1)" : undefined}
                >
                  <circle
                    r={radius}
                    stroke="currentColor"
                    strokeOpacity=".44"
                    strokeWidth="1.8"
                    fill="none"
                    strokeDasharray="1 6"
                    strokeLinecap="round"
                  />
                  <circle
                    className="mech-dial"
                    r={radius}
                    fill="none"
                    strokeWidth="3"
                    stroke="currentColor"
                    strokeDasharray="7 18"
                    pathLength={100}
                    strokeLinecap="round"
                  />
                </g>
                <path
                  d={`M0 ${-radius}V-130M0 ${radius}V131`}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeOpacity=".6"
                />
                <g transform={`scale(${radius / 100})`}>
                  <g className="mech-actor">
                    <MechanismActor topic={topic} />
                  </g>
                </g>

                <rect
                  className="mech-label"
                  x={-Math.max(72, name.length * 6.2 + 16)}
                  width={Math.max(144, name.length * 12.4 + 32)}
                  y="-174"
                  height="44"
                  rx="14"
                  fill="#111f32"
                  stroke="currentColor"
                  strokeOpacity=".43"
                  strokeWidth="1.5"
                />
                <text
                  y="-144"
                  fontSize="22"
                  fontWeight="650"
                  fill="currentColor"
                >
                  {name}
                </text>
                <text
                  id={uid + "-" + topic}
                  y="161"
                  fontSize={detail.length > 16 ? 19 : 21}
                  fontWeight="550"
                  fill="#d2dfef"
                >
                  {detail}
                </text>
              </g>
              <rect
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- SVG targets support Enter and Space below.
                role="button"
                aria-label={
                  catalog[topic]?.title === name
                    ? name
                    : name + " · " + catalog[topic]?.title
                }
                aria-describedby={uid + "-" + topic}
                aria-current={active ? "true" : undefined}
                tabIndex={0}
                onClick={() => inspect(topic)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    inspect(topic);
                  }
                }}
                x={count === 1 ? -244 : -110}
                y={-178}
                width={count === 1 ? 488 : 220}
                height={355}
                fill="transparent"
              />
            </g>
          </g>
        );
      })}
      <text
        x="420"
        y="489"
        fontSize="22"
        fill="#d7e8f4"
        fontWeight="500"
        aria-hidden="true"
      >
        {scene.caption}
      </text>
    </svg>
  );
}

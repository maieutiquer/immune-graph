import { useState, useRef, type PointerEvent } from "react";
import {
  Waypoints,
  MapPin,
  Dna,
  Minus,
  Plus,
  Maximize,
  Minimize,
  Scan,
  MousePointer2,
  Layers,
} from "lucide-react";
import Detail from "@repo/visualisations/Detail";
import Network from "@repo/visualisations/Network";
import type { AtlasState, View } from "./journey";

const modes = [
  ["network", "Network", Waypoints],
  ["anatomy", "Anatomy", MapPin],
  ["mechanism", "Mechanism", Dna],
] as const;

export function Canvas({
  state,
  change,
  expanded,
  toggle,
}: {
  state: AtlasState;
  change: (next: Partial<AtlasState>) => void;
  expanded: boolean;
  toggle: () => void;
}) {
  const { scene, view, topic, vector } = state;
  return (
    <section className="canvas" aria-label="Interactive atlas">
      <div className="top-controls">
        <div className="switch box">
          {modes.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => change({ view: id })}
            >
              <Icon />
              {label}
            </button>
          ))}
        </div>
        <button
          className="place"
          onClick={() => {
            if (expanded) toggle();
            change({ topic: "location", view: "anatomy" });
          }}
        >
          <MapPin />
          Lymph node
        </button>
      </div>
      <Stage
        key={view + scene}
        step={scene}
        vector={vector}
        view={view}
        topic={topic}
        inspect={(id) => {
          if (expanded) toggle();
          change({ topic: id });
        }}
      />
      {(view === "network" || (view === "mechanism" && scene === 2)) && (
        <button
          className="art box"
          aria-pressed={vector}
          title="Toggle vector artwork"
          onClick={() => change({ vector: !vector })}
        >
          <Layers />
          Vector
        </button>
      )}
      <button
        className="square box expand"
        title={expanded ? "Show journey" : "Expand canvas"}
        aria-label={expanded ? "Show journey" : "Expand canvas"}
        onClick={toggle}
      >
        {expanded ? <Minimize /> : <Maximize />}
      </button>
    </section>
  );
}

function Stage({
  step,
  view,
  topic,
  inspect,
  vector,
}: {
  vector: boolean;
  step: number;
  view: View;
  topic: string;
  inspect: (id: string) => void;
}) {
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  function scale(n: number) {
    setZoom(n);
    setPan({ x: 0, y: 0 });
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const box = e.currentTarget;
    const clamp = (n: number, bound: number) =>
      Math.max(-bound, Math.min(n, bound));
    setPan({
      x: clamp(
        e.clientX - drag.current.x,
        (box.clientWidth * (zoom - 100)) / 200,
      ),
      y: clamp(
        e.clientY - drag.current.y,
        (box.clientHeight * (zoom - 100)) / 200,
      ),
    });
  }
  return (
    <>
      <div
        className="viewport"
        style={zoom > 100 ? { cursor: "grab", touchAction: "none" } : undefined}
        onPointerDown={(e) => {
          if (zoom <= 100 || (e.target as Element).closest("[role=button]"))
            return;
          drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <div
          className="diagram"
          style={{
            transform:
              "translate(" +
              pan.x +
              "px," +
              pan.y +
              "px) scale(" +
              zoom / 100 +
              ")",
          }}
        >
          {view === "network" ? (
            <Network vector={vector} inspect={inspect} topic={topic} />
          ) : (
            <Detail vector={vector} view={view} step={step} inspect={inspect} />
          )}
        </div>
      </div>
      <div className="zoom box">
        <button
          title="Zoom out"
          aria-label="Zoom out"
          disabled={zoom <= 75}
          onClick={() => scale(zoom - 25)}
        >
          <Minus />
        </button>
        <button title="Reset zoom" onClick={() => scale(100)}>
          {zoom}%
        </button>
        <button
          aria-label="Zoom in"
          title="Zoom in"
          disabled={zoom >= 225}
          onClick={() => scale(zoom + 25)}
        >
          <Plus />
        </button>
        <button
          aria-label="Fit view"
          title="Fit view"
          onClick={() => scale(100)}
        >
          <Scan />
        </button>
      </div>
      <span className="hint">
        <MousePointer2 />
        {zoom > 100
          ? "Drag the background to pan"
          : "Select an element to explore"}
      </span>
    </>
  );
}

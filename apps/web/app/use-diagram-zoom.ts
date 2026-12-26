import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
type Camera = Point & { zoom: number; gesture: boolean };

function bound(n: number, max: number) {
  return Math.max(-max, Math.min(max, n));
}

// Work in CSS pixels relative to the centre of the viewport. Keep the point
// beneath the fingers fixed when the distance between them changes.
export function useDiagramZoom(initial: number, max: number) {
  const diagram = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState<Camera>();
  const zoom = camera?.zoom ?? initial;

  function scale(next: number) {
    setCamera({ zoom: next, x: 0, y: 0, gesture: false });
  }
  useEffect(() => {
    const box = viewport.current!;
    const art = diagram.current!;
    const observer = new ResizeObserver(() => {
      const { offsetWidth, offsetHeight } = art;
      setCamera((prev) => {
        if (!prev) return prev;
        const excess = Math.max(0, prev.zoom - 100) / 200;
        const x = bound(prev.x, offsetWidth * excess);
        const y = bound(prev.y, offsetHeight * excess);
        return x === prev.x && y === prev.y ? prev : { ...prev, x, y };
      });
    });
    observer.observe(art);
    const origin = { x: 0, y: 0, zoom: initial, gesture: false };
    function transform(from: Point, to: Point, factor: number) {
      const { width, height, left, top } = box.getBoundingClientRect();
      const { offsetWidth, offsetHeight } = art;
      const cx = left + width / 2,
        cy = top + height / 2;
      setCamera((prev) => {
        const old = prev ?? origin;
        const zoom = Math.max(75, Math.min(max, old.zoom * factor));
        const ratio = zoom / old.zoom;
        const excess = Math.max(0, zoom - 100) / 200;
        return {
          zoom,
          gesture: true,
          x: bound(
            to.x - cx - (from.x - cx - old.x) * ratio,
            offsetWidth * excess,
          ),
          y: bound(
            to.y - cy - (from.y - cy - old.y) * ratio,
            offsetHeight * excess,
          ),
        };
      });
    }
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey || !event.cancelable) return;
      event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      transform(at, at, Math.exp(-delta * 0.01));
    }
    function touches(list: TouchList) {
      const a = list[0],
        b = list[1];
      if (
        !a ||
        !b ||
        list.length !== 2 ||
        !box.contains(a.target as Node) ||
        !box.contains(b.target as Node)
      )
        return;
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        distance: Math.max(
          1,
          Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        ),
      };
    }
    let pinch: ReturnType<typeof touches>;
    function reset(event: TouchEvent) {
      pinch = touches(event.touches);
      if (pinch && event.cancelable) event.preventDefault();
    }
    function move(event: TouchEvent) {
      const next = touches(event.touches);
      if (pinch && next) {
        if (event.cancelable) event.preventDefault();
        transform(pinch, next, next.distance / pinch.distance);
      }
      pinch = next;
    }
    box.addEventListener("wheel", wheel, { passive: false });
    box.addEventListener("touchstart", reset, { passive: false });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", reset);
    box.addEventListener("touchcancel", reset);
    return () => {
      observer.disconnect();
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("touchstart", reset);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", reset);
      box.removeEventListener("touchcancel", reset);
    };
  }, [initial, max]);
  function pan(x: number, y: number) {
    const art = diagram.current!;
    const excess = Math.max(0, zoom - 100) / 200;
    setCamera({
      zoom,
      gesture: true,
      x: bound(x, art.offsetWidth * excess),
      y: bound(y, art.offsetHeight * excess),
    });
  }
  return { viewport, diagram, camera, zoom: Math.round(zoom), scale, pan };
}

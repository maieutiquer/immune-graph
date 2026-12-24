type SurfaceProps = {
  vesicleId: string;
  vesicles: [x: number, y: number, scale?: number][];
  receptorId: string;
  receptors: [x: number, y: number, rotation: number, scale: number][];
  radius: number;
  phase?: number;
};

// Coordinates are relative to the centre of the 720 × 720 illustration.
export default function CellSurface({
  vesicleId,
  vesicles,
  receptorId,
  receptors,
  radius,
  phase = 0,
}: SurfaceProps) {
  return (
    <g>
      {vesicles.map(([x, y, scale = 1]) => (
        <use
          key={`vesicle-${x}-${y}`}
          href={`#${vesicleId}`}
          transform={`translate(${x} ${y}) scale(${scale})`}
        />
      ))}
      {receptors.map(([x, y, rotation, scale]) => (
        <use
          key={`receptor-${x}-${y}`}
          href={`#${receptorId}`}
          transform={`translate(${x} ${y}) rotate(${rotation}) scale(${scale})`}
        />
      ))}
      {[0, 90, 180, 270].map((quadrant) => (
        <g key={quadrant} transform={`rotate(${quadrant + phase})`}>
          {[0, 22.5, 45, 67.5].map((angle) => (
            <use
              key={angle}
              href={`#${receptorId}`}
              transform={`rotate(${angle}) translate(0 -${radius})`}
            />
          ))}
        </g>
      ))}
    </g>
  );
}

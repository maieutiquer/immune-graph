import {
  createContext,
  type ReactNode,
  type SVGProps,
  useContext,
  useId,
} from "react";

import BCell from "./artwork/BCell.js";
import HelperTCell from "./artwork/HelperTCell.js";
import { emblems } from "./artwork/Kinds.js";
import {
  BCellReceptor,
  MHCII,
  Peptide,
  TCellReceptor,
} from "./artwork/Molecules.js";
import ProteinAntigen from "./artwork/ProteinAntigen.js";

// Molecular artwork is anchored at the cell membrane or the peptide centre.
// Preserve these drawing coordinates when composing a contact at native scale.
const drawings = {
  bcell: { bounds: [0, 0, 720, 720], Shape: BCell },
  tcell: { bounds: [0, 0, 720, 720], Shape: HelperTCell },
  antigen: { bounds: [0, 0, 420, 420], Shape: ProteinAntigen },
  bcr: { bounds: [-42, -162, 348, 324], Shape: BCellReceptor },
  tcr: { bounds: [-40, -60, 236, 120], Shape: TCellReceptor },
  mhc: { bounds: [-45, -66, 245, 132], Shape: MHCII },
  peptide: { bounds: [-13, -44, 26, 88], Shape: Peptide },
} as const;

export type ArtworkName = keyof typeof drawings;
export function hasArtwork(id: string): id is ArtworkName {
  return Object.hasOwn(drawings, id);
}

const Namespace = createContext<string | null>(null);

// Include the geometry once per atlas. A single cell can appear simultaneously
// in the diagram, the journey and a search result.
export function ArtworkProvider({ children }: { children: ReactNode }) {
  const prefix = useId();
  return (
    <Namespace.Provider value={prefix}>
      <svg
        aria-hidden="true"
        focusable="false"
        width={0}
        height={0}
        className="ir-definitions"
      >
        <defs>
          {Object.entries(drawings).map(([name, { bounds, Shape }]) => (
            <symbol
              key={name}
              id={prefix + "-" + name}
              viewBox={bounds.join(" ")}
            >
              <Shape />
            </symbol>
          ))}
          {Object.entries(emblems).map(([kind, drawing]) => (
            <symbol
              key={kind}
              id={prefix + "-kind-" + kind}
              viewBox="0 0 48 48"
            >
              <g
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                {drawing}
              </g>
            </symbol>
          ))}
        </defs>
      </svg>
      {children}
    </Namespace.Provider>
  );
}

type ArtworkProps = Pick<
  SVGProps<SVGSVGElement>,
  "className" | "cursor" | "transform" | "onClick" | "x" | "y"
> & {
  name: ArtworkName;
  size?: number;
};

// An adjacent label or the containing button supplies the accessible name.
export function Artwork({ name, size, ...props }: ArtworkProps) {
  const prefix = useContext(Namespace);
  if (!prefix) throw new Error("Artwork must be inside an ArtworkProvider");
  const [x, y, width, height] = drawings[name].bounds;
  return (
    <svg
      data-artwork={name}
      aria-hidden="true"
      focusable="false"
      x={size === undefined ? x : 0}
      y={size === undefined ? y : 0}
      width={size ?? width}
      height={size ?? height}
      {...props}
    >
      <use href={"#" + prefix + "-" + name} width="100%" height="100%" />
    </svg>
  );
}

// The adjacent kind or title identifies the topic even without this decoration.
export function KindIcon({ kind }: { kind: string }) {
  const prefix = useContext(Namespace);
  if (!prefix) throw new Error("KindIcon must be inside an ArtworkProvider");
  const name = Object.hasOwn(emblems, kind) ? kind : "Concept";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="kind-icon"
      data-artwork={name}
      width="40"
      height="40"
    >
      <use href={"#" + prefix + "-kind-" + name} width="100%" height="100%" />
    </svg>
  );
}

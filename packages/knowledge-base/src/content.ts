import { adaptiveClaims, adaptiveEntries, adaptiveRoutes } from "./adaptive.ts";
import {
  effectorClaims,
  effectorEntries,
  effectorRoutes,
} from "./effectors.ts";
import {
  follicleClaims,
  follicleEntries,
  follicleRoutes,
} from "./follicles.ts";
import {
  foundationClaims,
  foundationEntries,
  foundationRoutes,
} from "./foundations.ts";
import { innateClaims, innateEntries, innateRoutes } from "./innate.ts";
import {
  lymphocyteClaims,
  lymphocyteEntries,
  lymphocyteRoutes,
} from "./lymphocytes.ts";
import type { Claim, Entry } from "./model.ts";
import {
  regulationClaims,
  regulationEntries,
  regulationRoutes,
} from "./regulation.ts";
import {
  sentinelClaims,
  sentinelEntries,
  sentinelRoutes,
} from "./sentinels.ts";
export { type Claim, type Entry, type StudyRoute } from "./model.ts";

// The original illustrated journey follows one T-dependent response in a lymph node.
// The passages have been checked, but independent scientific review is pending.
export const entries: Record<string, Entry> = {
  bcell: {
    title: "B cell",
    kind: "Cell",
    description:
      "This B cell captures a protein with its surface receptors. It then displays a fragment of the protein on MHC II for a helper T cell to recognise.",
    claims: ["C-002", "C-004"],
    aliases: ["B lymphocyte", "B-cell"],
  },
  tcell: {
    title: "Helper T cell",
    kind: "Cell",
    description:
      "This CD4 T cell recognises a peptide bound to MHC II on the B cell. It can then send signals that help the B cell divide.",
    claims: ["C-005", "C-006"],
    aliases: ["CD4 helper T cell", "CD4+ T cell", "T helper cell", "Th cell"],
  },
  antigen: {
    title: "Protein antigen",
    kind: "Molecule",
    description:
      "Here, the antigen is a folded protein. The B cell binds a patch on its surface called an epitope and can later show a different piece to a T cell.",
    claims: ["C-002", "C-001"],
    aliases: ["Intact protein", "Folded protein", "Native antigen"],
  },
  bcr: {
    title: "B-cell receptor",
    kind: "Receptor",
    description:
      "The B-cell receptor (BCR) binds a specific patch on the intact protein. This helps the B cell take in the protein.",
    claims: ["C-002", "C-003"],
    aliases: [
      "BCR",
      "B cell receptor",
      "Surface immunoglobulin",
      "Membrane antibody",
    ],
  },
  peptide: {
    title: "Peptide",
    kind: "Molecule",
    description:
      "A peptide is a short chain of amino acids. This one comes from the protein the B cell captured and now sits on MHC II.",
    claims: ["C-002", "C-004"],
    aliases: ["Protein fragment", "Antigen fragment", "Amino acid chain"],
  },
  mhc: {
    title: "MHC II",
    kind: "Molecule",
    description:
      "This molecule holds a peptide at the B-cell surface. Together they form the complex that the helper T-cell receptor recognises.",
    claims: ["C-004", "C-005"],
    aliases: [
      "MHC class II",
      "MHC II complex",
      "MHC 2",
      "Major histocompatibility complex class II",
    ],
  },
  tcr: {
    title: "T-cell receptor",
    kind: "Receptor",
    description:
      "The T-cell receptor (TCR) on this helper T cell recognises the combination of a particular peptide and MHC II on the B cell.",
    claims: ["C-005", "C-004"],
    aliases: ["TCR", "T cell receptor"],
  },
  capture: {
    title: "Antigen capture",
    kind: "Interaction",
    description:
      "A receptor on the B cell binds a patch on the folded protein. The B cell draws the bound protein inside.",
    claims: ["C-002", "C-003"],
    aliases: [
      "Binding",
      "Antigen uptake",
      "Internalisation",
      "Internalization",
    ],
  },
  processing: {
    title: "Antigen processing",
    kind: "Process",
    description:
      "The B cell breaks the captured protein into shorter pieces called peptides. It displays one of these peptides on MHC II at its surface.",
    claims: ["C-004", "C-003"],
    aliases: ["Antigen presentation", "Peptide display", "Peptide loading"],
  },
  recognition: {
    title: "T-cell recognition",
    kind: "Interaction",
    description:
      "The helper T-cell receptor binds the peptide–MHC II complex on the B cell. The helper T cell can then deliver signals to the B cell.",
    claims: ["C-005", "C-006"],
    aliases: ["T cell recognition", "T-cell help", "Peptide–MHC II", "pMHC"],
  },
  location: {
    title: "T–B border",
    kind: "Location",
    description:
      "In a lymph node, the B cell and helper T cell can meet where a B-cell follicle borders the T-cell zone.",
    claims: ["C-007", "C-008", "C-020"],
    aliases: [
      "Follicle",
      "T-cell zone",
      "T-B border",
      "B-T border",
      "Follicle boundary",
    ],
  },
  comparison: {
    title: "Linked recognition",
    kind: "Concept",
    description:
      "The B cell binds a patch on the folded protein. The helper T cell can recognise a different part of that protein as a peptide on MHC II and send signals to the B cell.",
    claims: ["C-001", "C-002", "C-005", "C-006"],
    aliases: ["Compare", "Cooperation", "Linked epitopes"],
  },
  priming: {
    title: "T-cell priming",
    kind: "Process",
    description:
      "Earlier, a dendritic cell presented antigen to a naïve CD4 T cell in the T-cell zone. This encounter helped prepare the T cell to support a B cell.",
    claims: ["C-007"],
    aliases: ["Naive T cell", "Naïve T cell", "T cell priming"],
  },
  ...foundationEntries,
  ...innateEntries,
  ...adaptiveEntries,
  ...sentinelEntries,
  ...lymphocyteEntries,
  ...follicleEntries,
  ...effectorEntries,
  ...regulationEntries,
};

const janeway = "Janeway et al. · Immunobiology, 5th ed. (2001)";
const receptors = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27098/";
const activation = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27142/";

export const claims: Record<string, Claim> = {
  "C-001": {
    text: "The B cell and helper T cell can recognise different parts of the same captured protein.",
    source: janeway,
    locator: "§9-2, paragraphs 2–3 on distinct epitopes and physical linkage",
    url: activation,
    limit:
      "One protein is an example. The two parts can also come from different components of a physically linked complex.",
  },
  "C-002": {
    text: "A B-cell receptor can bind the surface of an intact, folded protein. Processing can expose short amino acid sequences from inside the protein.",
    source: janeway,
    locator: "§3-11, opening paragraph and Figure 3.14",
    url: receptors,
    limit:
      "The illustrated patch and peptide are examples. They need not be separate in every response.",
  },
  "C-003": {
    text: "Surface antibodies helped human B cells take up and concentrate antigen. The cells then processed it before presenting it to T cells.",
    source: "Lanzavecchia · Nature (1985)",
    locator: "Abstract, final three sentences on uptake and processing",
    url: "https://www.nature.com/articles/314537a0",
    limit:
      "Only the abstract was used. This experiment used human cells in culture and does not establish where the cells meet in tissue.",
  },
  "C-004": {
    text: "A B cell can break down the captured antigen and display the resulting peptides bound to MHC class II at its surface.",
    source: janeway,
    locator:
      "Chapter 9, B-cell activation by armed helper T cells, opening paragraph",
    url: activation,
    limit:
      "This example follows one peptide. A B cell can present many peptide–MHC complexes.",
  },
  "C-005": {
    text: "A conventional CD4 helper T cell uses its receptor to recognise a peptide together with the MHC II molecule holding it.",
    source: janeway,
    locator: "§3-11 on peptide–MHC recognition and §3-12 on CD4 binding",
    url: receptors,
    limit:
      "This example concerns a CD4 helper T cell. Other T cells can recognise different types of complexes.",
  },
  "C-006": {
    text: "After recognition, helper T cells can send signals that promote B-cell division.",
    source: janeway,
    locator:
      "§9-3, opening paragraphs and Figure 9.5 on signals that stimulate B-cell proliferation",
    url: activation,
    limit:
      "The recognition step enables help. Binding alone does not guarantee that the B cell divides.",
  },
  "C-007": {
    text: "A CD4 T cell developing into a follicular helper can first meet a dendritic cell in the T-cell zone and later an activated B cell at the follicle border.",
    source: "Deenick et al. · Current Opinion in Immunology (2011)",
    locator: "Review abstract, sentence 3 on successive encounters",
    url: "https://pubmed.ncbi.nlm.nih.gov/21115333/",
    limit:
      "Only the abstract was used. This is a typical sequence for this helper pathway, not the fate of every CD4 T cell.",
  },
  "C-008": {
    text: "Researchers observed B cells gathering near the boundary between the follicle and T-cell zone in mouse lymph nodes after antigen exposure.",
    source: "Okada et al. · PLOS Biology (2005)",
    locator: "Results, first subsection on directional migration, Figure 1B",
    url: "https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.0030150",
    limit:
      "The researchers imaged excised mouse lymph nodes. The diagram does not depict a measured human lymph node.",
  },
  ...foundationClaims,
  ...innateClaims,
  ...adaptiveClaims,
  ...sentinelClaims,
  ...lymphocyteClaims,
  ...follicleClaims,
  ...effectorClaims,
  ...regulationClaims,
};

export const studies = [
  ...foundationRoutes.map((route) => ({ ...route, section: "Foundations" })),
  ...[...innateRoutes, ...sentinelRoutes].map((route) => ({
    ...route,
    section: "Innate defence",
  })),
  ...[...adaptiveRoutes, ...lymphocyteRoutes].map((route) => ({
    ...route,
    section: "Adaptive immunity",
  })),
  ...[...follicleRoutes, ...effectorRoutes].map((route) => ({
    ...route,
    section: "Cells working together",
  })),
  ...regulationRoutes.map((route) => ({
    ...route,
    section: "Regulation and disease",
  })),
];

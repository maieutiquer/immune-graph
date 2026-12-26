import type { Claim, Entry, StudyRoute } from "./model.ts";

export const effectorRoutes: StudyRoute[] = [
  {
    id: "antibody-partners",
    title: "Antibodies call for help",
    question: "How can the same class of antibody cue two different responses?",
    topics: ["fab-fc", "fc-receptor", "adcp", "adcc"],
    quiz: {
      prompt:
        "An NK cell attacks a cell coated with IgG. What does its CD16 receptor bind?",
      options: [
        "The antigen at the tip of an IgG arm",
        "The Fc region of IgG on the target",
        "A peptide on MHC I",
      ],
      answer: 1,
      topic: "adcc",
      hints: [
        "The Fab tips bind antigen on the target. Which region of IgG remains available to the NK cell?",
        null,
        "CD16 engages the antibody coating the target. Which part of that antibody faces the NK cell?",
      ],
      summary:
        "IgG can engage receptors on different cells. A phagocyte can take up a coated bacterium, while an NK cell can kill a coated target cell.",
      feedbackClaims: ["C-540", "C-542"],
      next: "complement",
    },
  },
  {
    id: "complement-control",
    title: "Keeping complement in check",
    question: "How do our cells limit damage from our own complement proteins?",
    topics: ["c3-convertase", "factor-h", "cd55", "cd59"],
    quiz: {
      prompt:
        "Which protein can help break up a C3 convertase already assembled on a host cell?",
      options: ["CD55", "C9", "CD59"],
      answer: 0,
      topic: "cd55",
      hints: [
        null,
        "C9 participates in the membrane pore. Which protein separates the components of a C3 convertase?",
        "CD59 can block pore formation. Look for a regulator that acts earlier, on the enzyme that splits C3.",
      ],
      summary:
        "Host cells can limit complement at several points, from reducing C3 convertase activity to blocking a membrane pore.",
      feedbackClaims: ["C-121"],
      next: "immunodeficiency",
    },
  },
];

export const effectorEntries: Record<string, Entry> = {
  "fab-fc": {
    title: "Fab and Fc",
    kind: "Structure",
    description:
      "Picture an IgG antibody as a flexible Y. Each arm (Fab) has a tip that binds antigen. The stem (Fc) can connect the antibody to an immune cell.",
    claims: ["C-540"],
    aliases: [
      "Fab fragment",
      "Fc region",
      "Antibody structure",
      "Antigen-binding site",
    ],
  },
  "fc-receptor": {
    title: "Fc receptor",
    kind: "Receptor",
    description:
      "An immune cell can use an Fc receptor to bind the stem of an antibody. Fc gamma receptors recognise IgG. Clustering several activating receptors can trigger a response. Some Fc receptors send inhibitory signals instead.",
    claims: ["C-541", "C-542"],
    aliases: ["FcR", "FcγR", "Fc gamma receptor", "Fc receptor clustering"],
  },
  adcp: {
    title: "Antibody-guided uptake",
    kind: "Interaction",
    description:
      "A bacterium coated in IgG offers a macrophage many places to grip. As more Fc gamma receptors bind the antibodies, the macrophage can wrap its membrane around the bacterium and swallow it.",
    claims: ["C-542"],
    aliases: [
      "ADCP",
      "Antibody-dependent cellular phagocytosis",
      "Antibody-dependent phagocytosis",
    ],
  },
  adcc: {
    title: "Antibody-guided killing",
    kind: "Interaction",
    description:
      "A natural killer (NK) cell can use its CD16 receptor to bind the Fc region of IgG on a target cell. This can prompt the NK cell to release granules that kill the target. This is one example of antibody-dependent cellular cytotoxicity (ADCC).",
    claims: ["C-541", "C-543"],
    aliases: [
      "ADCC",
      "Antibody-dependent cellular cytotoxicity",
      "Antibody-dependent cell-mediated cytotoxicity",
      "CD16",
      "FcγRIII",
    ],
  },
  "c3-convertase": {
    title: "C3 convertase",
    kind: "Complex",
    description:
      "Each complement pathway can assemble an enzyme complex that cuts C3 into C3a and C3b. Some C3b sticks to nearby surfaces. There it can help build more C3 convertase, amplifying the response.",
    claims: ["C-544", "C-118"],
    aliases: ["C3 cleavage", "C3bBb"],
  },
  "factor-h": {
    title: "Factors H and I",
    kind: "Interaction",
    description:
      "What if C3b lands on one of our own cells? Certain sugars on the cell surface help factor H bind C3b. With help from factor H, an enzyme called factor I can cut C3b into iC3b. This fragment can still tag a target but can no longer build a C3 convertase.",
    claims: ["C-545", "C-119"],
    aliases: ["Factor H", "Factor I", "iC3b", "Complement regulation"],
  },
  cd55: {
    title: "CD55",
    kind: "Molecule",
    description:
      "A host cell can carry CD55, also called decay-accelerating factor. It helps break apart C3 convertases on the cell surface. That slows the production of fresh C3b nearby.",
    claims: ["C-546", "C-544"],
    aliases: ["DAF", "Decay-accelerating factor"],
  },
  cd59: {
    title: "CD59",
    kind: "Molecule",
    description:
      "Even as a membrane attack complex starts to assemble, a host cell has another defence. CD59 can deflect parts of C8 and C9 that would otherwise enter the membrane, helping prevent a pore from forming.",
    claims: ["C-121", "C-547"],
    aliases: ["Protectin", "MAC inhibition"],
  },
};

const source = "Janeway et al. · Immunobiology, 5th ed. (2001)";
const receptors = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27171/";
const complement = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27100/";

export const effectorClaims: Record<string, Claim> = {
  "C-540": {
    source,
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27144/",
    locator:
      "Figures 3.1–3.3 on heavy and light chains and Fab and Fc, §3-4 on flexibility and the section summary",
    text: "The two Fab arms of a typical IgG each contain parts of a heavy and a light chain. Both chains contribute to the binding site at the tip. The Fc stem can interact with effector cells.",
    limit:
      "The Y represents a single IgG molecule. Some other antibody classes form larger assemblies.",
  },
  "C-541": {
    source,
    url: receptors,
    locator:
      "§9-19, Figure 9.30 and discussion of inhibitory FcγRII-B receptors",
    text: "Fc receptors bind the Fc portion of particular antibody classes. Among the receptors for IgG, some promote activation and others can dampen it.",
    limit:
      "The receptors a cell carries affect its response. Binding alone need not activate the cell.",
  },
  "C-542": {
    source,
    url: receptors,
    locator:
      "§9-20, Figures 9.31 and 9.32 and the following paragraph on successive receptor binding",
    text: "IgG on bacteria can cluster activating Fc gamma receptors on phagocytes. Successive contacts let the membrane extend around the particle during uptake.",
    limit:
      "This describes one route to phagocytosis. Other receptors can also participate.",
  },
  "C-543": {
    source,
    url: receptors,
    locator:
      "§9-21, second paragraph on peripheral blood, Figure 9.34 and paragraph on cytotoxic granules",
    text: "NK cells circulate in blood. On human NK cells, CD16 can engage target-bound IgG, including IgG1 and IgG3, and trigger killing by granule release.",
    limit:
      "This is an antibody-dependent route to killing. NK cells can also respond without antibody.",
  },
  "C-544": {
    source,
    url: complement,
    locator: "§2-10, opening paragraphs and Figure 2.11 on C3b deposition",
    text: "Different C3 convertases split C3 into C3a and C3b. Newly generated C3b can bind to nearby surfaces.",
    limit: "Only a fraction of C3b attaches before its reactive site is lost.",
  },
  "C-545": {
    source,
    url: complement,
    locator:
      "§2-9 on iC3b and §2-14 on sialic acids and competition between factors H and B",
    text: "Surface sialic acids can favour factor H binding to C3b on host cells. Factor H assists factor I in cleaving C3b to iC3b, which cannot form the alternative pathway convertase.",
    limit:
      "Surface composition influences this interaction. Other cofactors can also assist factor I.",
  },
  "C-546": {
    source,
    url: complement,
    locator:
      "§2-9 on displacement of Bb and §2-14, paragraph on convertase dissociation",
    text: "Cell-surface CD55 accelerates the separation of components of C3 convertases, limiting their activity on host cells.",
    limit:
      "CD55 acts on convertases. Other proteins regulate the final stages of pore formation.",
  },
  "C-547": {
    source: "Couves et al. · Nature Communications (2023)",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9935631/",
    locator: "Results, C5b8–CD59 complex and Figure 4E on deflection of C9",
    text: "In reconstructed membrane attack complexes, human CD59 diverts membrane-inserting regions of C8α and C9. C9 can join the assembly without completing the pore.",
    limit:
      "The structures come from complexes assembled in lipid nanodiscs. They show a mechanism, not the frequency of protection on living cells.",
  },
};

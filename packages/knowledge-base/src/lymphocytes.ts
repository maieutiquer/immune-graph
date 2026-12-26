import type { Claim, Entry, StudyRoute } from "./model.ts";

export const lymphocyteRoutes: StudyRoute[] = [
  {
    id: "thymic-selection",
    title: "T cells in training",
    question:
      "Why does a developing T cell need to recognise some of your own molecules?",
    topics: [
      "double-positive",
      "positive-selection",
      "thymic-medulla",
      "lineage-choice",
    ],
    quiz: {
      prompt:
        "What can help a double-positive thymocyte survive positive selection?",
      options: [
        "No signal at all from its T-cell receptor",
        "A modest signal from recognising a self peptide on MHC",
        "The strongest possible reaction to a self peptide on MHC",
      ],
      answer: 1,
      topic: "positive-selection",
      hints: [
        "Developing conventional T cells need a receptor signal to survive. What strength of recognition can provide it?",
        null,
        "Strong self-recognition can trigger cell death. How much recognition would help a cell pass positive selection?",
      ],
      summary:
        "Positive selection favours some self-recognition. The class of MHC recognised can also influence whether a conventional T cell develops into a CD4 or CD8 cell.",
      feedbackClaims: ["C-443"],
      next: "tolerance",
    },
  },
  {
    id: "unconventional",
    title: "Beyond peptides",
    question: "What else can T cells recognise besides protein fragments?",
    topics: ["alpha-beta", "mait", "inkt", "gamma-delta"],
    quiz: {
      prompt:
        "Which pairing can a MAIT cell recognise through its T-cell receptor?",
      options: [
        "A peptide on MHC II",
        "A glycolipid on CD1d",
        "A molecule derived from microbial riboflavin synthesis on MR1",
      ],
      answer: 2,
      topic: "mait",
      hints: [
        "A peptide on MHC II is a conventional pairing. Which example involves a product of microbial metabolism?",
        "Invariant NKT cells can recognise glycolipids on CD1d. Which display molecule goes with a MAIT cell?",
        null,
      ],
      summary:
        "Different T cells can recognise different cargo. MAIT cells can recognise a microbial metabolite on MR1 and invariant NKT cells a glycolipid on CD1d.",
      feedbackClaims: ["C-447"],
      next: "defences",
    },
  },
];

export const lymphocyteEntries: Record<string, Entry> = {
  "double-positive": {
    title: "Double-positive thymocyte",
    kind: "Cell",
    description:
      "A developing T cell in the thymus is called a thymocyte. On the way to becoming a conventional T cell, it displays both CD4 and CD8 on its surface. That earns it the name ‘double positive’.",
    claims: ["C-440", "C-443"],
    aliases: ["DP thymocyte", "CD4+ CD8+ thymocyte", "Double positive"],
  },
  "positive-selection": {
    title: "Positive selection",
    kind: "Process",
    description:
      "In the outer thymus, or cortex, epithelial cells display the body’s own peptides on MHC. When a thymocyte recognises one of these pairs, a modest signal can keep it alive. Too little or too much can lead to cell death.",
    claims: ["C-440", "C-441", "C-442"],
    aliases: ["Cortical thymic epithelial cell", "cTEC", "Thymic cortex"],
  },
  "thymic-medulla": {
    title: "Thymic medulla",
    kind: "Location",
    description:
      "In the inner thymus, a regulator called AIRE helps epithelial cells make proteins usually found in other tissues. These cells can display fragments of the proteins to thymocytes. A strong response to a self peptide can lead to deletion of the thymocyte or, in some cases, development into a regulatory T cell.",
    claims: ["C-440", "C-442", "C-444"],
    aliases: ["AIRE", "Medullary thymic epithelial cell", "mTEC"],
  },
  "lineage-choice": {
    title: "CD4 or CD8",
    kind: "Process",
    description:
      "As a conventional T cell matures, it keeps one of the two surface markers. Cells selected on peptides bound to MHC I usually keep CD8. Those selected on peptides bound to MHC II usually keep CD4.",
    claims: ["C-443"],
    aliases: [
      "Lineage choice",
      "Single-positive thymocyte",
      "CD4/CD8 commitment",
    ],
  },
  "alpha-beta": {
    title: "Conventional T cell",
    kind: "Cell",
    description:
      "A conventional T cell has a receptor with two chains called alpha and beta. It recognises a peptide held by MHC I or MHC II. Some other T cells use the same two kinds of chain to recognise quite different pairs.",
    claims: ["C-445", "C-446", "C-447"],
    aliases: ["Conventional αβ T cell", "Alpha beta T-cell receptor", "αβ TCR"],
  },
  mait: {
    title: "MAIT cell",
    kind: "Cell",
    description:
      "Some bacteria and yeasts make riboflavin. A molecule called MR1 can hold a chemical derived from a step in that process. A mucosal-associated invariant T cell, or MAIT cell, can recognise this pair with its receptor.",
    claims: ["C-446"],
    aliases: [
      "Mucosal-associated invariant T cell",
      "MR1",
      "Riboflavin",
      "MAIT",
    ],
  },
  inkt: {
    title: "Invariant NKT cell",
    kind: "Cell",
    description:
      "An invariant natural killer T cell can recognise a lipid held by a molecule called CD1d. One example is a glycolipid, a lipid with one or more sugars attached. The cell can quickly release signals called cytokines.",
    claims: ["C-447", "C-448"],
    aliases: ["Invariant natural killer T cell", "iNKT", "CD1d", "Glycolipid"],
  },
  "gamma-delta": {
    title: "Gamma delta T cell",
    kind: "Cell",
    description:
      "These T cells use gamma and delta chains in their receptor. One human group, called Vγ9Vδ2, can sense changes inside another cell. When a phosphoantigen binds inside that cell, proteins called butyrophilins can relay the signal to the T-cell receptor at the surface.",
    claims: ["C-445", "C-449"],
    aliases: ["γδ T cell", "Vγ9Vδ2", "Butyrophilin", "Phosphoantigen"],
  },
};

const selection = {
  source: "Bosselut · Frontiers in Immunology (2019)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2019.00688/full",
};
const migration = {
  source: "Hu, Lancaster & Ehrlich · Frontiers in Immunology (2015)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2015.00398/full",
};
const recognition = {
  source: "Garner, Klenerman & Provine · Frontiers in Immunology (2018)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2018.01478/full",
};

export const lymphocyteClaims: Record<string, Claim> = {
  "C-440": {
    text: "The thymus has an outer cortex and an inner medulla. Developing T cells here are called thymocytes. In the conventional pathway they pass through a stage with both CD4 and CD8.",
    source: "Shah · British Society for Immunology (2022)",
    url: "https://www.immunology.org/public-information/bitesized-immunology/immune-development/t-cell-development-thymus",
    locator:
      "T-cell development in thymus, opening two paragraphs and Figure 1",
    limit:
      "The figure illustrates mouse αβ T-cell development. Other T-cell lineages can follow different paths.",
  },
  "C-441": {
    text: "Developing conventional T cells need a signal through their receptor to survive. Recognition of self peptide on MHC can supply this signal. Too strong a response can instead trigger cell death.",
    ...selection,
    locator:
      "Conventional T Cell Differentiation From Early αβ Lineage Precursors, paragraphs before Figure 1",
    limit:
      "This account of thymic selection draws on mouse studies. There is no single signal strength specified here for all cells.",
  },
  "C-442": {
    text: "Cortical thymic epithelial cells promote positive selection through relatively weak recognition of self peptide on MHC. Self-reactive thymocytes can undergo negative selection in either cortex or medulla.",
    ...migration,
    locator:
      "Figure 1 and opening paragraph of Migratory Cues and APCs Governing Cortical Negative Selection",
    limit:
      "Much of the evidence comes from mouse models. Negative selection need not wait for entry into the medulla.",
  },
  "C-443": {
    text: "In conventional αβ T-cell development, selection on MHC I favours the CD8 lineage and selection on MHC II favours the CD4 lineage. The cells lose the other marker.",
    ...selection,
    locator:
      "Figure 1 caption and first paragraph after the figure on CD4 and CD8 lineages",
    limit:
      "This describes the usual pairing in conventional T cells. It does not specify what an individual mature cell will do.",
  },
  "C-444": {
    text: "AIRE helps medullary thymic epithelial cells express proteins associated with other tissues. Display of self peptides by these cells can promote deletion of strongly self-reactive thymocytes or the development of regulatory T cells.",
    ...migration,
    locator:
      "APCs Governing Medullary Negative Selection and Treg Generation, discussion of AIRE and direct presentation, references 73–96",
    limit:
      "The review includes mouse experiments with model antigens. Dendritic cells can also present these antigens.",
  },
  "C-445": {
    text: "The chains forming a T-cell receptor can be alpha and beta or gamma and delta.",
    ...selection,
    locator: "αβ T Cell Development, Early Stages, opening paragraph",
    limit:
      "The chain names distinguish two broad groups. They do not identify a particular antigen.",
  },
  "C-446": {
    text: "Conventional T cells recognise peptides bound to MHC I or II. MAIT cells use an αβ receptor that can recognise MR1 carrying a molecule derived from microbial riboflavin synthesis.",
    ...recognition,
    locator:
      "TCR Usage, Table 1, and Activation, Figure 2A and text on bacterial and yeast metabolites",
    limit:
      "The review compares human and mouse cells. This is one route to recognition. Cytokines can also activate MAIT cells independently of their receptor.",
  },
  "C-447": {
    text: "Invariant natural killer T cells use an αβ receptor that can recognise glycolipids bound to CD1d. They can release cytokines rapidly after activation.",
    ...recognition,
    locator:
      "Abstract, Table 1, Figure 2A and Effector Functions, Cytokine Production",
    limit:
      "The review covers human and mouse cells. Cytokine production varies between subsets and with the activating signal.",
  },
  "C-448": {
    text: "A glycolipid contains a carbohydrate linked to a lipid.",
    source: "IUPAC · Compendium of Chemical Terminology",
    url: "https://goldbook.iupac.org/terms/view/09817",
    locator: "Glycolipid, entry 09817, definition",
    limit:
      "The chemical definition does not predict whether a particular glycolipid can activate an invariant NKT cell.",
  },
  "C-449": {
    text: "Human Vγ9Vδ2 T cells can respond to phosphoantigens sensed inside another cell. The butyrophilin BTN3A1 binds a phosphoantigen on its intracellular side and cooperates with BTN2A1 to activate the T cell.",
    source: "Biały & Bogunia-Kubik · Frontiers in Immunology (2025)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2025.1543454/full",
    locator:
      "§2.3 on human blood subsets and §2.4.3, B7-like molecules, opening three paragraphs",
    limit:
      "This mechanism concerns one human γδ subset. The exact contacts between the proteins and the receptor are under study.",
  },
};

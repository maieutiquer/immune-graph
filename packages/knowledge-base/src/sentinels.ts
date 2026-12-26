import type { Claim, Entry, StudyRoute } from "./model.ts";

export const sentinelRoutes: StudyRoute[] = [
  {
    id: "dendritic-specialists",
    title: "Sentinels on duty",
    question: "Who sounds the alarm and who shows T cells what turned up?",
    topics: ["pdc", "cdc1", "cdc2", "langerhans"],
    quiz: {
      prompt:
        "A cDC1 takes up material from another cell. What does it display for a conventional CD8 T cell to recognise?",
      options: ["A peptide on MHC II", "A peptide on MHC I", "A free peptide"],
      answer: 1,
      topic: "cdc1",
      hints: [
        "MHC II can display peptides to conventional CD4 T cells. Which T-cell type is in this example?",
        null,
        "The peptide needs a display molecule on the dendritic cell. Which one goes with CD8?",
      ],
      summary:
        "Plasmacytoid dendritic cells can signal through interferons. Other dendritic cells can show peptides to T cells, as cDC1s do with external material in mice.",
      feedbackClaims: ["C-400"],
      next: "presentation",
    },
  },
  {
    id: "innate-signals",
    title: "Innate cells in conversation",
    question: "Which messages can get an innate lymphoid cell to respond?",
    topics: ["ilc1", "il-33", "ilc2", "basophil", "basophil-help"],
    quiz: {
      prompt:
        "In the mouse study, what did basophils supply to help ILC2s accumulate in inflamed skin?",
      options: ["IL-4", "Interferon gamma", "IL-33"],
      answer: 0,
      topic: "basophil-help",
      hints: [
        null,
        "Some ILC1s can release interferon gamma. In the skin study, which signal came from basophils?",
        "Epithelial IL-33 can activate ILC2s in the airways. Think about the cells supplying the signal in the mouse skin study.",
      ],
      summary:
        "An ILC2 can respond to different neighbours. Compare the epithelial signal in the airways with basophil help in the mouse skin model.",
      feedbackClaims: ["C-404", "C-405"],
      next: "inflammation",
    },
  },
];

export const sentinelEntries: Record<string, Entry> = {
  pdc: {
    title: "Plasmacytoid dendritic cell",
    kind: "Cell",
    description:
      "A pDC can detect single-stranded viral RNA with a sensor called TLR7 in a compartment called an endosome. It can respond by releasing large amounts of type I interferons, signals that warn other cells.",
    claims: ["C-400"],
    aliases: ["pDC", "TLR7", "Toll-like receptor 7"],
  },
  cdc1: {
    title: "Type 1 conventional dendritic cell",
    kind: "Cell",
    description:
      "A cDC1 can take up material from another cell and show a peptide from it on MHC I. This is cross-presentation. A CD8 T cell with a matching receptor can recognise the pair.",
    claims: ["C-401"],
    aliases: ["cDC1", "Conventional dendritic cell 1"],
  },
  cdc2: {
    title: "Type 2 conventional dendritic cell",
    kind: "Cell",
    description:
      "A cDC2 can help activate a naïve CD4 T cell. One part of the encounter is showing a peptide on MHC II. The dendritic cell can also release chemical messages such as interleukin 12.",
    claims: ["C-402", "C-401"],
    aliases: ["cDC2", "Conventional dendritic cell 2", "IL-12"],
  },
  langerhans: {
    title: "Langerhans cell",
    kind: "Cell",
    description:
      "A Langerhans cell can pick up an antigen in the epidermis, the outer layer of skin. It can then travel to a nearby lymph node and present processed antigen to T cells.",
    claims: ["C-403"],
    aliases: ["Epidermis", "Epidermal Langerhans cell"],
  },
  ilc1: {
    title: "Group 1 innate lymphoid cell",
    kind: "Cell",
    description:
      "An innate lymphoid cell can receive one message and send another. For example, some ILC1s respond to the combination of interleukins 12 and 18 by releasing interferon gamma.",
    claims: ["C-404"],
    aliases: ["ILC1", "IL-18"],
  },
  "il-33": {
    title: "Interleukin 33",
    kind: "Molecule",
    description:
      "Damage to a tissue can release an alarm signal called IL-33. In the airways, cells in the lining can supply IL-33, which can activate group 2 innate lymphoid cells.",
    claims: ["C-405"],
    aliases: ["IL-33", "IL33", "Alarmin"],
  },
  ilc2: {
    title: "Group 2 innate lymphoid cell",
    kind: "Cell",
    description:
      "An activated ILC2 can release interleukins 5 and 13. These cells take part in type 2 immune responses, both in defence against parasites and in allergic inflammation.",
    claims: ["C-406", "C-405"],
    aliases: ["ILC2", "Type 2 immunity"],
  },
  basophil: {
    title: "Basophil",
    kind: "Cell",
    description:
      "This rare white blood cell circulates in the blood. When an allergen links IgE antibodies on its surface, the basophil can release histamine from tiny packets called granules. It can also make interleukin 4.",
    claims: ["C-407"],
    aliases: ["Basophilic granulocyte", "Basophils"],
  },
  "basophil-help": {
    title: "Basophils and ILC2s",
    kind: "Interaction",
    description:
      "In a mouse study, interleukin 4 (IL-4) from basophils helped group 2 innate lymphoid cells (ILC2s) accumulate in inflamed skin. The same signal helped ILC2s divide in cell culture.",
    claims: ["C-408"],
    aliases: ["Basophil-derived IL-4", "ILC2 proliferation"],
  },
};

const dendritic = "https://pmc.ncbi.nlm.nih.gov/articles/PMC10510335/";
const lymphoid =
  "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2022.909275/full";

export const sentinelClaims: Record<string, Claim> = {
  "C-400": {
    text: "Human plasmacytoid dendritic cells can sense viral RNA through endosomal TLR7 and produce abundant type I interferons that signal to other cells.",
    source: "Guo et al. · Immunity, Inflammation and Disease (2023)",
    url: dendritic,
    locator:
      "Introduction on endosomal sensing, §2.3.2, Table 3 on TLR7 and Figure 1 on interferon signalling",
    limit:
      "This is one sensing pathway. These cells can also respond to certain DNA sequences through TLR9.",
  },
  "C-401": {
    text: "Dendritic cells can show peptides on MHC II to CD4 T cells or on MHC I to CD8 T cells. In mice, cDC1s efficiently display peptides from external material on MHC I.",
    source: "Embgenbroich and Burgdorf · Frontiers in Immunology (2018)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2018.01643/full",
    locator:
      "Introduction, opening paragraphs and Cross-Presenting DC Subsets, discussion of cell-associated antigens",
    limit:
      "Human cDC1s can also cross-present. Several cell types share this ability, and their relative roles in humans are less clear.",
  },
  "C-402": {
    text: "Human cDC2s can present antigen, activate naïve CD4 T cells and produce cytokines including IL-12. Mature cDC2s express MHC II.",
    source: "Guo et al. · Immunity, Inflammation and Disease (2023)",
    url: dendritic,
    locator:
      "Table 1, MHC class II expression and Function in human rows, and §2.3.1 on cDC2s",
    limit:
      "This example highlights CD4 T cells. In culture, cDC2s can also stimulate CD8 T cells.",
  },
  "C-403": {
    text: "Langerhans cells in the epidermis can capture and process skin antigens and migrate to local lymph nodes to present antigen to T cells.",
    source: "Wei et al. · Frontiers in Immunology (2025)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2025.1685633/full",
    locator:
      "Figure 1 on skin layers and §2.2, opening paragraphs and discussion of antigen capture before Figure 2",
    limit:
      "This review draws on mouse and human data. Langerhans cells share features with both macrophages and dendritic cells. Their effects on T cells vary.",
  },
  "C-404": {
    text: "In mice and humans, a subset of ILC1s can release interferon gamma in response to IL-12 and IL-18 together.",
    source: "Sadeghi Hassanabadi et al. · Frontiers in Immunology (2022)",
    url: lymphoid,
    locator:
      "ILC1, opening comparison with NK cells and final sentence on CD127-positive cells",
    limit:
      "Natural killer cells can also make interferon gamma. The signal alone cannot identify the cell.",
  },
  "C-405": {
    text: "IL-33 can be released after injury. In the airways, epithelial IL-33 can activate ILC2s, which can release IL-5 and IL-13.",
    source: "Gu et al. · Frontiers in Immunology (2024)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2024.1436437/full",
    locator:
      "Figure 1 on tissue damage and §4.1 on epithelial signals and lung ILC2s",
    limit:
      "The airway example concerns allergic inflammation. Much of the evidence for how IL-33 activates lung ILC2s comes from mice.",
  },
  "C-406": {
    text: "Activated ILC2s in humans and mice can make type 2 cytokines including IL-5 and IL-13. ILC2s contribute to defence against parasites as well as allergic responses.",
    source: "Sadeghi Hassanabadi et al. · Frontiers in Immunology (2022)",
    url: lymphoid,
    locator: "ILC2, paragraph immediately before the ILC3s section",
    limit:
      "These are examples of ILC2 activity. Which messengers the cells release depends on their stimulation.",
  },
  "C-407": {
    text: "Basophils are scarce in human blood. An antigen that links surface-bound IgE molecules can trigger release of histamine from granules. Activated basophils can also produce IL-4.",
    source: "British Society for Immunology · Basophils",
    url: "https://www.immunology.org/public-information/bitesized-immunology/cells/basophils",
    locator:
      "Opening paragraphs, basophil activation table and paragraph on recruitment to inflamed tissue",
    limit:
      "IgE is one route to activation. Other signals, including the complement fragment C5a, can activate basophils.",
  },
  "C-408": {
    text: "In a mouse model of skin inflammation, basophils clustered with ILC2s. Basophil-derived IL-4 helped ILC2s accumulate in the skin and promoted their division in cell culture.",
    source: "Kim et al. · Journal of Immunology (2014)",
    url: "https://pubmed.ncbi.nlm.nih.gov/25156365/",
    locator:
      "Abstract, results on skin accumulation in vivo and ILC2 proliferation ex vivo",
    limit:
      "Only the abstract was used. The authors also observed clusters in human skin. They tested the role of basophil IL-4 in mice.",
  },
};

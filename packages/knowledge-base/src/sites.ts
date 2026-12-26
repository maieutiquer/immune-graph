import type { Claim } from "./model.ts";

// Each point identifies a region of the drawing. Topics share a setting, not
// necessarily a cell, a time point or a site of action. The first is a link
// from the region label. The first point also supplies the site's entry topic.
type Point = [label: string, x: number, y: number, topics: string[]];

function place(
  id: string,
  title: string,
  description: string,
  claims: string[],
  points: [Point, ...Point[]],
) {
  return {
    id,
    title,
    description,
    claims,
    points,
    topics: points.flatMap(([, , , ids]) => ids),
  };
}

export const sites = [
  place(
    "node",
    "Lymph node",
    "A follicle meets the T-cell area. The follicle marker locates B cells. In mice, class switching often begins before B cells enter a germinal centre.",
    ["C-020", "C-007", "C-019", "C-700", "C-701", "C-715", "C-211", "C-212"],
    [
      ["Lymph node", 300, 182, ["node"]],
      [
        "B-cell follicle",
        475,
        165,
        [
          "bcell",
          "antigen",
          "capture",
          "bcr",
          "processing",
          "igd",
          "adaptive",
          "clonal-selection",
          "switching",
        ],
      ],
      [
        "T-cell zone",
        372,
        307,
        [
          "priming",
          "dendritic",
          "costimulation",
          "peripheral-tolerance",
          "cross-presentation",
          "direct-recognition",
          "indirect-recognition",
        ],
      ],
      [
        "T–B border",
        463,
        237,
        [
          "location",
          "tcell",
          "peptide",
          "mhc",
          "tcr",
          "comparison",
          "recognition",
        ],
      ],
    ],
  ),
  place(
    "follicle",
    "Germinal centre",
    "A closer look inside an active follicle. The light zone contains a branching network and the dark zone contains many dividing cells.",
    ["C-212", "C-506", "C-508", "C-511", "C-702", "C-716"],
    [
      [
        "Germinal centre",
        306,
        192,
        ["germinal-centre", "vaccination", "booster"],
      ],
      [
        "Light zone",
        506,
        185,
        ["light-zone", "b-competition", "affinity", "tfh", "cd40"],
      ],
      ["Dark zone", 366, 360, ["dark-zone", "hypermutation"]],
      ["Support cell", 503, 243, ["fdc"]],
    ],
  ),
  place(
    "marrow",
    "Bone marrow",
    "A cutaway through red marrow. Blood cells develop among supporting cells and vascular channels.",
    ["C-703", "C-014", "C-015", "C-017"],
    [
      ["Red marrow", 312, 153, ["marrow"]],
      ["Blood formation", 513, 177, ["haematopoiesis"]],
      ["Developing B cell", 336, 343, ["receptor-editing"]],
      ["Receptor genes", 512, 363, ["recombination"]],
    ],
  ),
  place(
    "thymus",
    "Thymus",
    "One thymic lobule in section. A densely populated outer cortex surrounds the medulla.",
    ["C-016", "C-440", "C-442", "C-444"],
    [
      ["Thymus", 316, 160, ["thymus"]],
      ["Cortex", 517, 174, ["positive-selection", "double-positive"]],
      ["Medulla", 389, 289, ["thymic-medulla", "central-tolerance", "treg"]],
      ["Thymocyte", 505, 361, ["lineage-choice"]],
    ],
  ),
  place(
    "spleen",
    "Spleen",
    "White pulp surrounds branches of the blood supply. The surrounding red pulp helps clear old red blood cells.",
    ["C-022", "C-704"],
    [
      ["Spleen", 284, 200, ["spleen"]],
      ["White pulp", 493, 180, ["bcell", "adaptive"]],
      ["Red pulp", 363, 348, ["macrophage", "phagocytosis"]],
      ["Blood supply", 548, 278, ["antigen"]],
    ],
  ),
  place(
    "lymph",
    "Lymphatic vessels",
    "A collecting vessel carries lymph from tissue towards a draining lymph node. Paired valve leaflets help keep fluid moving in one direction.",
    ["C-019", "C-021", "C-200", "C-705", "C-024"],
    [
      ["Lymph vessel", 309, 175, ["lymph"]],
      ["Dendritic cell", 476, 218, ["dendritic"]],
      ["Memory T cell", 384, 322, ["recirculation"]],
      ["Draining node", 543, 368, ["node"]],
    ],
  ),
  place(
    "blood",
    "Bloodstream",
    "A blood vessel in section. The coloured white cells represent examples from circulating populations, including rare immune cells.",
    ["C-706", "C-707", "C-708", "C-113", "C-407", "C-543"],
    [
      ["Monocyte", 324, 192, ["monocyte"]],
      [
        "Lymphocyte",
        504,
        191,
        [
          "alpha-beta",
          "th1",
          "th2",
          "th17",
          "mait",
          "inkt",
          "gamma-delta",
          "memory-b",
          "memory-t",
          "nk",
          "treg",
          "scid",
          "secondary-deficiency",
          "adcc",
        ],
      ],
      ["Basophil", 312, 334, ["basophil"]],
      ["Dendritic cell", 495, 340, ["pdc", "cdc1", "cdc2"]],
    ],
  ),
  place(
    "plasma",
    "Blood plasma",
    "An enlarged view of blood. Soluble proteins surround cells. Complement can mark a microbial surface while host cells have protective proteins.",
    ["C-709", "C-218", "C-216", "C-545", "C-546", "C-547"],
    [
      [
        "Complement",
        315,
        187,
        ["classical", "lectin", "alternative", "complement-deficiency"],
      ],
      [
        "Antibody",
        505,
        195,
        ["antibody", "humoral", "igm", "igg", "fab-fc", "antibody-deficiency"],
      ],
      ["Tagged surface", 331, 332, ["c3b", "c3-convertase", "mac"]],
      ["Host cell", 506, 342, ["cd55", "cd59", "factor-h", "type-ii"]],
    ],
  ),
  place(
    "skin",
    "Skin",
    "The outer epidermis forms a barrier. Langerhans cells sample this layer, while mast cells can reside deeper in the skin.",
    ["C-100", "C-403", "C-710", "C-408", "C-314", "C-711"],
    [
      ["Epidermis", 287, 160, ["epithelium", "innate", "type-iv", "gvhd"]],
      ["Langerhans cell", 497, 180, ["langerhans"]],
      ["Mast cell", 329, 319, ["mast-cell", "immediate-allergy", "ige"]],
      ["Inflamed skin", 514, 347, ["basophil-help", "ilc2"]],
    ],
  ),
  place(
    "gut",
    "Small intestine",
    "Distinct examples along the gut lining. An M cell lies above a Peyer’s patch. Elsewhere, a plasma cell below the lining releases IgA. Epithelial cells carry it towards the lumen.",
    ["C-500", "C-501", "C-502", "C-503", "C-504", "C-103"],
    [
      ["Peyer’s patch", 333, 339, ["peyer-patch", "malt"]],
      ["Gut lumen", 520, 139, ["microbiota", "secretory-component", "iga"]],
      ["M cell", 296, 225, ["microfold"]],
      ["IgA transport", 527, 235, ["pigr", "dimeric-iga"]],
      ["Plasma cell", 514, 354, ["plasma"]],
    ],
  ),
  place(
    "crypt",
    "Intestinal crypt",
    "A fold in the small intestinal lining. Paneth cells near its base supply antimicrobial peptides.",
    ["C-102", "C-104", "C-103"],
    [
      ["Paneth cells", 389, 378, ["defensins"]],
      ["Gut lumen", 500, 135, ["microbiota"]],
      ["Gut tissue", 289, 312, ["ilc3"]],
      ["Lining", 503, 280, ["epithelium"]],
    ],
  ),
  place(
    "airway",
    "Airway",
    "Cilia at the surface of an airway move mucus. Epithelial cells also respond to damage and viral infection.",
    ["C-101", "C-123", "C-124", "C-405", "C-406"],
    [
      ["Mucus", 302, 173, ["mucus"]],
      ["Cilia", 508, 200, ["epithelium"]],
      [
        "Epithelial cell",
        338,
        314,
        ["antiviral-state", "interferons", "il-33"],
      ],
      ["Local defences", 503, 369, ["ilc2"]],
    ],
  ),
  place(
    "tissue",
    "Inflamed tissue",
    "White cells can leave a small vessel to enter inflamed tissue. Recruitment and later clearance are shown in the same cutaway.",
    ["C-108", "C-111", "C-106", "C-307", "C-308", "C-311"],
    [
      ["Vessel wall", 302, 213, ["inflammation", "cytokines", "type-iii"]],
      ["Leaving blood", 484, 222, ["extravasation", "chemokines", "c5a"]],
      [
        "Macrophage",
        327,
        353,
        [
          "macrophage",
          "phagocytosis",
          "pattern-recognition",
          "adcp",
          "fc-receptor",
          "repair",
          "efferocytosis",
        ],
      ],
      [
        "Granulocyte",
        504,
        324,
        [
          "neutrophil",
          "neutrophil-apoptosis",
          "inflammation-resolution",
          "inborn-errors",
          "eosinophil",
        ],
      ],
    ],
  ),
  place(
    "liver",
    "Liver",
    "The liver changes its protein output during inflammation. Immune cells are also found in liver tissue.",
    ["C-109", "C-712"],
    [
      ["Liver", 303, 199, ["acute-phase"]],
      ["Liver tissue", 502, 215, ["ilc1"]],
      ["Cytokine input", 331, 339, ["cytokines"]],
      ["Protein output", 502, 339, ["humoral"]],
    ],
  ),
  place(
    "islet",
    "Pancreatic islet",
    "In autoimmune type 1 diabetes, lymphocytes can gather around and within pancreatic islets containing insulin-producing beta cells.",
    ["C-304", "C-713"],
    [
      ["Islet", 300, 190, ["autoimmunity"]],
      ["T cell", 518, 209, ["cd8", "cell-mediated"]],
      ["Macrophage", 314, 356, ["macrophage"]],
      ["B cell", 516, 335, ["bcell"]],
    ],
  ),
  place(
    "tumour",
    "Tumour tissue",
    "A tissue example with abnormal cells and nearby lymphocytes. A checkpoint interaction can restrain a T-cell response.",
    [
      "C-323",
      "C-324",
      "C-325",
      "C-326",
      "C-714",
      "C-204",
      "C-205",
      "C-125",
      "C-126",
    ],
    [
      [
        "Tumour cells",
        311,
        197,
        ["tumour-antigen", "mhc-i", "apoptosis", "missing-self"],
      ],
      ["Lymphocyte", 495, 171, ["immune-surveillance", "cell-mediated", "cd8"]],
      ["Local tissue", 314, 350, ["immune-evasion"]],
      ["Checkpoint", 516, 305, ["pd-l1"]],
    ],
  ),
  place(
    "graft",
    "Transplanted organ",
    "A blood vessel inside an organ graft. In hyperacute rejection, recipient antibodies bind the lining and clotting can block blood flow.",
    ["C-319", "C-322", "C-701", "C-312"],
    [
      ["Donor tissue", 287, 143, ["allograft"]],
      ["Vessel lining", 524, 202, ["hyperacute-rejection"]],
      ["Antibody", 334, 332, ["antibody"]],
      ["Graft vessel", 514, 358, ["type-ii"]],
    ],
  ),
];

export function siteFor(id: string) {
  const match =
    sites.find((site) => site.topics[0] === id) ??
    sites.find((site) => site.topics.includes(id));
  if (!match) throw new RangeError("Unknown anatomy topic");
  return match;
}

const janeway = "Janeway et al. · Immunobiology, 5th ed. (2001)";
const bsi =
  "https://www.immunology.org/public-information/bitesized-immunology/";
export const siteClaims: Record<string, Claim> = {
  "C-700": {
    source: janeway,
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27118/",
    locator:
      "§8-1, Figure 8.3 and discussion of dendritic cells and follicular B cells",
    text: "In a draining lymph node, dendritic cells can present antigen to naïve T cells in T-cell areas. B cells in follicles can take up soluble antigen through their receptors.",
    limit:
      "The node combines examples of possible encounters. It does not show the itinerary of a single cell.",
  },
  "C-701": {
    source:
      "Immune recognition and rejection of allogeneic skin grafts · Immunotherapy (2011)",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3738014/",
    locator:
      "Abstract and Figure 2 on recognition in secondary lymphoid tissues",
    text: "In models of skin transplantation, recipient T cells can encounter donor antigens in lymph nodes draining the graft.",
    limit:
      "This illustrates one setting for allorecognition. The vessel view illustrates a different process in a vascularised graft.",
  },
  "C-702": {
    source: "Turner et al. · Nature (2021)",
    url: "https://pubmed.ncbi.nlm.nih.gov/34182569/",
    locator:
      "Abstract, observations from samples of draining axillary lymph nodes",
    text: "Researchers found antigen-specific germinal centre B cells in lymph nodes draining the injection site after mRNA vaccination in people.",
    limit:
      "Only the abstract was used. This study followed two doses of one vaccine. The marker shows a response site rather than the injection site.",
  },
  "C-703": {
    source: "British Society for Immunology · Bone Marrow",
    url: bsi + "organs-tissues/bone-marrow",
    locator: "Opening paragraphs and Figures 1 and 2 on red marrow structure",
    text: "Red marrow occupies spaces in bone. It contains supporting cells, blood cells at different developmental stages and a network of vascular sinuses.",
    limit:
      "This is a schematic patch of active marrow. Blood formation varies with age and the bone examined.",
  },
  "C-704": {
    source: "British Society for Immunology · Macrophages",
    url: bsi + "cells/macrophages",
    locator: "Tissue macrophage table, splenic macrophages row",
    text: "Splenic macrophages help remove old or damaged red blood cells.",
    limit:
      "Red pulp illustrates one location. Macrophages also occur elsewhere in the spleen.",
  },
  "C-705": {
    source:
      "Lymphatic Vessel Network Structure and Physiology · Comprehensive Physiology",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6459625/",
    locator: "Lymphatic Valve Formation, opening paragraph",
    text: "Paired leaflets in collecting lymphatic vessels help prevent reverse flow.",
    limit:
      "This segment represents a collecting vessel. The smallest initial lymphatics have a different structure.",
  },
  "C-706": {
    source:
      "Advanced immunophenotyping of lymphocyte and monocyte subsets in healthy Australian adults · Frontiers in Immunology (2025)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2025.1577206/full",
    locator:
      "Results, Panel design and Healthy adults, including immune subset definitions",
    text: "Human blood samples contain diverse lymphocytes including CD4 and CD8 T cells and memory B cells.",
    limit:
      "The marker denotes a circulating population. Blood counts cannot locate where a cell first developed, became active or encountered its target.",
  },
  "C-707": {
    source:
      "Lymphocyte innateness defined by transcriptional states reflects a balance between proliferation and effector functions · Nature Communications",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6368609/",
    locator:
      "Results, Human ITC immunophenotyping, first paragraph and Figure 1",
    text: "A study of blood from 101 healthy adults identified MAIT cells, invariant NKT cells and gamma delta T-cell populations.",
    limit:
      "Their frequencies varied between people. The drawing does not indicate their relative abundance.",
  },
  "C-708": {
    source:
      "Guidelines for mouse and human DC generation · European Journal of Immunology",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10704271/",
    locator:
      "Human blood dendritic cell subsets, discussion of CD123, CD1c and CD141",
    text: "Circulating dendritic cell populations include pDCs, cDC1s and cDC2s.",
    limit:
      "The drawing stands for several rare populations. Researchers distinguish them using laboratory markers.",
  },
  "C-709": {
    source: janeway,
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27100/",
    locator: "Introduction and §2-5, complement proteins in plasma",
    text: "Blood plasma contains complement proteins. Activation can mark a microbial surface for uptake by phagocytes.",
    limit:
      "This view pairs an example microbial target with a protected host cell. Complement also works outside blood vessels.",
  },
  "C-710": {
    source: "British Society for Immunology · Mast Cells",
    url: bsi + "cells/mast-cells",
    locator: "Opening paragraph on tissue distribution",
    text: "Mast cells reside in the skin and other tissues and can respond to allergens.",
    limit:
      "Skin is one example. An immediate allergic reaction and delayed contact dermatitis have different mechanisms.",
  },
  "C-711": {
    source: "MedlinePlus · Graft-versus-host disease",
    url: "https://medlineplus.gov/ency/article/001309.htm",
    locator: "Symptoms, skin manifestations of acute and chronic disease",
    text: "The skin can be affected by graft-versus-host disease after transplantation.",
    limit:
      "This identifies a possible affected organ. The drawing does not diagnose a rash or show a particular lesion.",
  },
  "C-712": {
    source:
      "Single-cell RNA sequencing identifies a population of human liver-type ILC1s",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9950534/",
    locator:
      "Results, analysis of liver-derived lymphocytes and section on liver-type ILC1 cells in fibrotic areas",
    text: "Researchers identified a population of type 1 innate lymphoid cells in human liver tissue.",
    limit:
      "The marker identifies the organ. These cells differ from NK cells. The acute-phase response is a separate example.",
  },
  "C-713": {
    source: "Arif · British Society for Immunology, Type 1 Diabetes",
    url: bsi + "immune-dysfunction/type-1-diabetes",
    locator: "Paragraphs on insulitis in human pancreatic samples and Figure 2",
    text: "Inflamed islets in type 1 diabetes can contain T cells, B cells and macrophages. Cytotoxic T cells can kill insulin-producing beta cells.",
    limit:
      "The cells are an illustrative sample. Infiltration varies between islets and the picture does not represent every autoimmune condition.",
  },
  "C-715": {
    source:
      "Lymph node stromal cells constrain immunity via MHC class II self-antigen presentation",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4270074/",
    locator: "Abstract, opening sentence on CD4 T-cell anergy",
    text: "Presentation of self antigens by lymph node stromal cells can render some CD4 T cells unresponsive.",
    limit:
      "Only the abstract was used. This mouse study provides one example of a peripheral site of tolerance. The marker indicates the broader T-cell area, not an observed cell contact.",
  },
  "C-714": {
    source: "Tumor immunotherapy · New aspects of natural killer cells",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5953955/",
    locator:
      "Discussion of the missing-self theory and reduced MHC class I expression on tumour cells",
    text: "Reduced MHC I expression on some tumour cells can weaken an inhibitory interaction with NK cells.",
    limit:
      "Killing depends on the balance of signals. This example is distinct from checkpoint signalling through PD-1 in T cells.",
  },
  "C-716": {
    source: "Alsoussi et al. · Nature (2023)",
    url: "https://pubmed.ncbi.nlm.nih.gov/37011668/",
    locator:
      "Abstract, findings on spike-specific germinal centre B cells after boosting",
    text: "Researchers observed germinal centre B-cell responses to the spike protein after an mRNA vaccine booster in people.",
    limit:
      "This claim uses the abstract. The marker shows where B cells respond. The study does not establish how every vaccine or dose affects germinal centres.",
  },
};

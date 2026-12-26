import type { Claim, Entry, StudyRoute } from "./model.ts";

export const foundationRoutes: StudyRoute[] = [
  {
    id: "defences",
    title: "Two arms of immunity",
    question:
      "How do rapid defences work with cells that recognise a specific target?",
    topics: ["innate", "adaptive", "humoral", "cell-mediated"],
    quiz: {
      prompt: "Which example illustrates cell-mediated adaptive defence?",
      options: [
        "Mucus traps particles.",
        "Complement proteins coat a microbe.",
        "A cytotoxic T cell targets an infected cell.",
      ],
      answer: 2,
      topic: "cell-mediated",
      hints: [
        "Trapping particles is a barrier defence. Which choice involves a cell recognising an infected target?",
        "Complement proteins act in body fluids. Which choice uses a lymphocyte to target another cell?",
        null,
      ],
      summary:
        "Early defences can shape adaptive responses. B and T cells bring receptors that recognise specific targets.",
      feedbackClaims: ["C-010", "C-011", "C-012"],
      next: "barriers",
    },
  },
  {
    id: "development",
    title: "Making immune cells",
    question:
      "Where do B and T cells come from, and why can they recognise so many targets?",
    topics: [
      "haematopoiesis",
      "marrow",
      "thymus",
      "recombination",
      "clonal-selection",
    ],
    quiz: {
      prompt:
        "How can an initially rare lymphocyte give rise to many cells that recognise the same target?",
      options: [
        "Clonal expansion after activation",
        "Leaving the thymus",
        "Travelling through a lymph vessel",
      ],
      answer: 0,
      topic: "clonal-selection",
      hints: [
        null,
        "Leaving the thymus changes where a cell is. What would increase the number of cells with its specificity?",
        "Travel moves a cell from place to place. How could one activated lymphocyte produce many descendants?",
      ],
      summary:
        "B cells develop first in bone marrow and T cells develop in the thymus. Rearrangement of receptor genes gives both groups a wide range of specificities.",
      feedbackClaims: ["C-015", "C-016", "C-017"],
      next: "thymic-selection",
    },
  },
  {
    id: "organs",
    title: "Immune meeting places",
    question:
      "Where can lymphocytes encounter material from a cut, the bloodstream or the gut?",
    topics: ["lymph", "node", "recirculation", "spleen", "malt"],
    quiz: {
      prompt:
        "Which organ samples antigens from blood and removes ageing red blood cells in its red pulp?",
      options: ["Thymus", "Spleen", "A lymph node draining the skin"],
      answer: 1,
      topic: "spleen",
      hints: [
        "The clue is red pulp. Which organ uses it to clear ageing cells from circulating blood?",
        null,
        "A skin-draining node receives material in lymph. Which organ samples blood directly?",
      ],
      summary:
        "A cut can send antigen to a draining node. The spleen samples blood, and Peyer’s patches receive samples from the gut.",
      feedbackClaims: ["C-019", "C-023"],
      next: "dendritic-specialists",
    },
  },
];

export const foundationEntries: Record<string, Entry> = {
  innate: {
    title: "Innate immunity",
    kind: "Defence",
    description:
      "A barrier can stop a microbe at the surface. Innate immune cells can quickly detect molecular patterns shared by many microbes, even on a first encounter. These early responses also help shape adaptive immunity.",
    aliases: ["Innate defences", "Innate defenses"],
    claims: ["C-010"],
  },
  adaptive: {
    title: "Adaptive immunity",
    kind: "Defence",
    description:
      "Different B and T cells carry receptors with different specificities. A response can focus on the cells that recognise a particular target and leave memory that changes a later encounter.",
    aliases: ["Acquired immunity", "Specific immunity"],
    claims: ["C-011", "C-018"],
  },
  humoral: {
    title: "Humoral immunity",
    kind: "Defence",
    description:
      "Soluble molecules can defend us. In adaptive immunity, antibodies from the B-cell lineage can target microbes in body fluids. Innate defences also use soluble proteins, including complement.",
    aliases: ["Antibody-mediated immunity", "Soluble defences"],
    claims: ["C-012"],
  },
  "cell-mediated": {
    title: "Cell-mediated immunity",
    kind: "Defence",
    description:
      "An infected cell can itself become a target for a cytotoxic T cell. Helper T cells can also direct other cells through the signals they release, linking different parts of the response.",
    aliases: ["Cellular immunity", "Cell mediated defence"],
    claims: ["C-013"],
  },
  haematopoiesis: {
    title: "Blood cell formation",
    kind: "Process",
    description:
      "In adult bone marrow, blood-forming stem cells give rise to many types of white blood cells. They also give rise to red blood cells and the cells that produce platelets.",
    aliases: [
      "Haematopoiesis",
      "Hematopoiesis",
      "Haematopoietic stem cell",
      "HSC",
      "Leukocyte",
      "Leucocyte",
      "White blood cell",
    ],
    claims: ["C-014"],
  },
  marrow: {
    title: "Bone marrow",
    kind: "Organ",
    description:
      "Developing B cells receive support from nearby cells in the marrow. Immature B cells can then leave and complete their maturation in other tissues such as the spleen.",
    aliases: ["B-cell development", "Stromal cells"],
    claims: ["C-015"],
  },
  thymus: {
    title: "Thymus",
    kind: "Organ",
    description:
      "T-cell precursors travel from the marrow to the thymus. Here they develop and undergo selection. Only a fraction leave as mature T cells, and production slows with age.",
    aliases: ["Thymocyte", "T-cell development", "Thymic selection"],
    claims: ["C-016"],
  },
  recombination: {
    title: "V(D)J recombination",
    kind: "Process",
    description:
      "Developing B and T cells assemble receptor genes from segments of DNA. Different combinations help generate many binding sites. A B cell joins V, D and J segments for its heavy chain, and V and J for its light chain.",
    aliases: ["Receptor diversity", "VDJ", "Gene rearrangement", "Repertoire"],
    claims: ["C-017"],
  },
  "clonal-selection": {
    title: "Clonal selection",
    kind: "Process",
    description:
      "A lymphocyte may already have a receptor that recognises a new target. With the right activation signals it can divide many times. This clonal expansion produces a family of cells with the same starting specificity.",
    aliases: ["Clonal expansion", "Proliferation"],
    claims: ["C-018"],
  },
  lymph: {
    title: "Lymphatic vessels",
    kind: "Transport",
    description:
      "Fluid from tissues enters lymphatic vessels as lymph. Incoming vessels can carry antigen and cells from an injured patch of skin to a draining lymph node. Lymph eventually returns to the blood.",
    aliases: ["Lymph", "Lymphatics", "Afferent lymphatic", "Lymphatic system"],
    claims: ["C-019"],
  },
  node: {
    title: "Lymph node",
    kind: "Organ",
    description:
      "Antigen arriving from nearby tissues can meet lymphocytes here. B cells gather in follicles, while T cells and dendritic cells are common in the neighbouring area called the paracortex.",
    aliases: ["Draining lymph node", "Paracortex"],
    claims: ["C-019", "C-020"],
  },
  recirculation: {
    title: "Lymphocyte recirculation",
    kind: "Transport",
    description:
      "Many B and T cells enter a lymph node from blood through specialised vessels called high endothelial venules. They can leave in outgoing lymph and return to the blood. Memory T cells can also enter a node in lymph arriving from tissues.",
    aliases: [
      "HEV",
      "High endothelial venule",
      "Efferent lymphatic",
      "Lymphocyte trafficking",
    ],
    claims: ["C-020", "C-021", "C-024"],
  },
  spleen: {
    title: "Spleen",
    kind: "Organ",
    description:
      "The spleen collects antigens directly from blood. Its white pulp contains areas rich in B and T cells. Its red pulp helps remove ageing red blood cells.",
    aliases: ["White pulp", "Red pulp", "Splenic"],
    claims: ["C-022"],
  },
  malt: {
    title: "Mucosal lymphoid tissue",
    kind: "Tissue",
    description:
      "Immune cells also gather near mucosal surfaces. In the small intestine, specialised M cells sample material from the gut for groups of lymphocytes in Peyer’s patches.",
    aliases: [
      "MALT",
      "GALT",
      "Gut-associated lymphoid tissue",
      "Mucosa-associated lymphoid tissue",
    ],
    claims: ["C-023"],
  },
};

const society = {
  source: "British Society for Immunology · What is immunology?",
  url: "https://www.immunology.org/public-information/bitesized-immunology/special-topics/what-immunology",
};
const book = "Janeway et al. · Immunobiology, 5th ed. (2001)";
const organs = {
  source: book,
  url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27092/",
};
const development = {
  source: book,
  url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27123/",
};

export const foundationClaims: Record<string, Claim> = {
  "C-010": {
    ...society,
    locator:
      "Introduction, paragraphs 2–5 and Innate immunity, paragraph on pattern recognition",
    text: "Physical barriers and recognition of common microbial patterns contribute to early defence. Innate responses can influence adaptive responses.",
    limit:
      "These examples overlap in time. A barrier does not have to fail before every innate response.",
  },
  "C-011": {
    ...society,
    locator:
      "Introduction on the two branches and Adaptive immunity, paragraphs 1–3",
    text: "Variation in the receptors of B and T cells helps account for specific recognition. Adaptive responses can generate memory.",
    limit: "Memory does not guarantee lasting protection against infection.",
  },
  "C-012": {
    ...society,
    locator:
      "Innate immunity on complement and The humoral adaptive response, paragraph 2",
    text: "Soluble defences include complement and the antibodies of adaptive responses.",
    limit:
      "Humoral here describes the soluble component. Cells still make and respond to these molecules.",
  },
  "C-013": {
    ...society,
    locator:
      "Adaptive immunity, paragraphs on cellular responses and helper T cells",
    text: "Cytotoxic T cells can target infected cells. Helper T cells secrete signals that guide other immune cells.",
    limit: "Killing infected cells is one example of a cellular response.",
  },
  "C-014": {
    ...organs,
    locator: "§1-1, opening two paragraphs and Figure 1.3",
    text: "Blood cells of several lineages, including leukocytes, can arise from marrow stem cells.",
    limit:
      "This account of adult blood formation does not trace the embryonic origins of tissue-resident populations.",
  },
  "C-015": {
    ...development,
    locator: "§7-2, Figure 7.3 and paragraph preceding Figure 7.4",
    text: "Marrow stromal cells support early B-cell development. Further maturation occurs in peripheral lymphoid organs.",
    limit:
      "This mammalian overview omits the fetal liver and species differences in growth signals.",
  },
  "C-016": {
    ...development,
    locator:
      "Opening two paragraphs and section summary on thymic development and selection",
    text: "Marrow-derived precursors develop in the thymus, where many cells are lost during selection. Output declines after puberty.",
    limit:
      "A decline in new thymic output does not imply loss of all mature T cells.",
  },
  "C-017": {
    ...development,
    locator:
      "§7-1 on productive rearrangements, heavy-chain VDJ and light-chain V to J joining",
    text: "B and T cells generate receptor diversity through gene rearrangement. Only some chains use D segments.",
    limit:
      "An attempted rearrangement may fail to encode a functional chain. The example uses B-cell immunoglobulin.",
  },
  "C-018": {
    source: book,
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27090/",
    locator: "§1-7, Figure 1.14 and §§1-12 to 1-13 on expansion and activation",
    text: "An appropriate antigen-specific lymphocyte can proliferate after activation and generate effector and memory populations.",
    limit:
      "Recognition alone need not trigger division. B-cell descendants can later acquire changes to their binding sites.",
  },
  "C-019": {
    ...organs,
    locator:
      "§1-3 on afferent vessels, Figure 1.8 and §1-4 on dendritic cell migration",
    text: "Lymphatic drainage can bring antigen and antigen-bearing cells from tissue to a node.",
    limit:
      "Skin illustrates a tissue drainage route. Blood-borne antigens can reach different organs.",
  },
  "C-020": {
    source: "British Society for Immunology · Lymph Node",
    url: "https://www.immunology.org/public-information/bitesized-immunology/organs-tissues/lymph-node",
    locator:
      "Lymph node structure, Figure 1 and Co-ordinated movement of cells in lymph nodes",
    text: "In a lymph node, B cells gather in follicles, while T cells and dendritic cells are common in the paracortex. Many lymphocytes enter through high endothelial venules and leave through efferent lymphatic vessels.",
    limit:
      "The areas are enriched for particular cells. Their boundaries allow movement and contact.",
  },
  "C-021": {
    ...organs,
    locator: "§1-4, first paragraph and Figure 1.11",
    text: "Naïve lymphocytes can travel through lymph nodes and return to blood via lymph.",
    limit:
      "This circuit describes recirculating cells. Routes through the spleen differ.",
  },
  "C-022": {
    ...organs,
    locator: "§1-3, paragraphs introducing Figure 1.9",
    text: "The spleen samples blood, houses lymphocytes in white pulp and clears old red cells in red pulp.",
    limit:
      "This functional division leaves out finer differences in splenic compartments between species.",
  },
  "C-023": {
    ...organs,
    locator: "§1-3, gut-associated lymphoid tissues and Figure 1.10",
    text: "M cells collect intestinal antigen for Peyer’s patches in the small bowel.",
    limit:
      "This illustrates one sampling route in organised gut tissue. Other mucosal sites differ.",
  },
  "C-024": {
    source: "Afferent Lymphatic Transport and Peripheral Tissue Immunity",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7789254/",
    locator:
      "Figure 1 and paragraph immediately before Lymph Transport to Lymph Nodes on memory lymphocytes",
    text: "Memory T cells can travel from peripheral tissues to a draining lymph node in incoming lymph.",
    limit:
      "This is a different route from entry of naïve lymphocytes through blood vessels. The mix of cells varies with the tissue.",
  },
};

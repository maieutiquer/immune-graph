import type { Claim, Entry, StudyRoute } from "./model.ts";

export const adaptiveRoutes: StudyRoute[] = [
  {
    id: "presentation",
    title: "Finding infected cells",
    question: "How can a T cell detect a virus inside another cell?",
    topics: [
      "dendritic",
      "costimulation",
      "mhc-i",
      "cross-presentation",
      "cd8",
      "apoptosis",
    ],
    quiz: {
      prompt:
        "What makes a dendritic cell’s presentation of a peptide on MHC I an example of cross-presentation?",
      options: [
        "The peptide comes from a protein made by the dendritic cell.",
        "The dendritic cell is in a lymph node.",
        "The peptide comes from material the cell took up from outside.",
      ],
      answer: 2,
      topic: "cross-presentation",
      hints: [
        "A cell can display its own proteins on MHC I. What distinguishes the source of the protein in cross-presentation?",
        "The location tells you where cells can meet. To identify cross-presentation, ask where the dendritic cell got the protein.",
        null,
      ],
      summary:
        "An infected cell can display a viral peptide on MHC I. A cytotoxic CD8 T cell that recognises the complex can trigger death of the infected cell.",
      feedbackClaims: ["C-200", "C-203", "C-204"],
      next: "antiviral",
    },
  },
  {
    id: "helpers",
    title: "Helper T cells at work",
    question: "How do different CD4 T cells help other cells respond?",
    topics: ["th1", "th2", "th17", "tfh"],
    quiz: {
      prompt:
        "Which helper specialises in supporting B cells in germinal centres?",
      options: ["A follicular helper T cell", "A Th1 cell", "A Th17 cell"],
      answer: 0,
      topic: "tfh",
      hints: [
        null,
        "A Th1 cell can boost a macrophage’s antimicrobial activity. Which helper works with B cells in a follicle?",
        "Th17 cells can help phagocytes kill fungi. Which helper supplies B cells with signals in germinal centres?",
      ],
      summary:
        "Helper T cells work with different partners. A Th1 cell can boost a macrophage’s activity, while a follicular helper can support B-cell division.",
      feedbackClaims: ["C-206", "C-208"],
      next: "follicle-selection",
    },
  },
  {
    id: "b-cell-fates",
    title: "Refining the B-cell response",
    question: "How can antibodies bind a target more tightly over time?",
    topics: [
      "switching",
      "germinal-centre",
      "hypermutation",
      "affinity",
      "plasma",
    ],
    quiz: {
      prompt:
        "What explains a rise in average binding strength in a germinal centre?",
      options: [
        "Every mutation makes binding tighter.",
        "B cells with tighter binding can gain a survival advantage.",
        "Switching antibody class always increases binding strength.",
      ],
      answer: 1,
      topic: "affinity",
      hints: [
        "Some mutations disrupt the receptor. What could favour cells whose mutations improved binding?",
        null,
        "Class switching preserves the antigen-binding region. Which process gives a better binder an advantage over its neighbours?",
      ],
      summary:
        "Mutation creates variation in binding. Selection can then favour the B cells whose receptors bind more tightly.",
      feedbackClaims: ["C-210"],
      next: "memory",
    },
  },
  {
    id: "antibodies",
    title: "Antibodies in action",
    question: "Where do the five antibody classes work and what can they do?",
    topics: ["antibody", "igm", "igd", "igg", "iga", "ige"],
    quiz: {
      prompt:
        "Which class is especially abundant in the secretions lining the gut?",
      options: ["IgD", "IgE", "IgA"],
      answer: 2,
      topic: "iga",
      hints: [
        "Naïve B cells often carry IgD on their surface. Little IgD is secreted. Which class crosses the gut lining?",
        "IgE can trigger mediator release from mast cells. Which class predominates in intestinal secretions?",
        null,
      ],
      summary:
        "Where an antibody acts matters. IgA can block toxins at mucosal surfaces, while IgG can coat microbes for uptake in tissue fluid.",
      feedbackClaims: ["C-217", "C-218", "C-220"],
      next: "hypersensitivity",
    },
  },
  {
    id: "memory",
    title: "Memory and vaccination",
    question: "Why can a second encounter lead to a faster response?",
    topics: ["memory-b", "memory-t", "vaccination", "booster"],
    quiz: {
      prompt:
        "Which cells can rapidly give rise to antibody-secreting cells when an antigen returns?",
      options: ["Memory B cells", "Memory CD8 T cells", "Dendritic cells"],
      answer: 0,
      topic: "memory-b",
      hints: [
        null,
        "Memory CD8 T cells can produce cytokines quickly. Which memory population can generate new plasma cells?",
        "Think about the source of antibody-secreting plasma cells. Which memory cells belong to that same lineage?",
      ],
      summary:
        "Existing antibodies and memory cells can give immunity a head start. A booster can strengthen that response as antibody levels decline.",
      feedbackClaims: ["C-222", "C-224"],
      next: "antibodies",
    },
  },
];

export const adaptiveEntries: Record<string, Entry> = {
  dendritic: {
    title: "Dendritic cell",
    kind: "Cell",
    description:
      "A dendritic cell can collect antigen in infected tissue and travel to a draining lymph node. There it can show peptides to naïve T cells, which have yet to respond to their target.",
    claims: ["C-200", "C-201"],
    aliases: ["DC", "Antigen-presenting cell", "APC"],
  },
  costimulation: {
    title: "Co-stimulation",
    kind: "Interaction",
    description:
      "A naïve T cell usually needs more than a matching peptide on MHC. For example, a B7 molecule on a dendritic cell can bind CD28 on the T cell. Together these signals help the T cell divide.",
    claims: ["C-200", "C-202"],
    aliases: ["Costimulation", "B7", "CD28", "Signal 2"],
  },
  "mhc-i": {
    title: "MHC I",
    kind: "Molecule",
    description:
      "MHC I displays short peptides on a cell’s surface. These often come from proteins made inside the cell. During a viral infection they may include a viral fragment that a CD8 T cell can recognise.",
    claims: ["C-203"],
    aliases: [
      "MHC class I",
      "MHC 1",
      "Major histocompatibility complex class I",
    ],
  },
  "cross-presentation": {
    title: "Cross-presentation",
    kind: "Process",
    description:
      "A dendritic cell can take up material from an infected cell and display a peptide from it on MHC I. This is cross-presentation. With additional signals, it can activate a naïve CD8 T cell, a process called cross-priming.",
    claims: ["C-201"],
    aliases: ["Crosspresentation", "Exogenous antigen on MHC I"],
  },
  cd8: {
    title: "Cytotoxic T cell",
    kind: "Cell",
    description:
      "An activated CD8 T cell can check peptide–MHC I pairs on other cells. When it recognises its target on an infected cell, it can trigger that cell’s death.",
    claims: ["C-203", "C-204"],
    aliases: [
      "CD8 T cell",
      "CD8+ T cell",
      "Cytotoxic T lymphocyte",
      "CTL",
      "Killer T cell",
    ],
  },
  apoptosis: {
    title: "Apoptosis",
    kind: "Process",
    description:
      "In this form of programmed death, a cell dismantles itself. A cytotoxic T cell can trigger the process by releasing perforin, a pore-forming protein, and enzymes called granzymes.",
    claims: ["C-204", "C-205"],
    aliases: ["Programmed cell death", "Perforin", "Granzymes"],
  },
  th1: {
    title: "Th1 cell",
    kind: "Cell",
    description:
      "A Th1 cell can help a macrophage destroy microbes it has swallowed. One signal is interferon gamma. Contact between CD40 ligand on the T cell and CD40 on the macrophage can provide another.",
    claims: ["C-206"],
    aliases: [
      "T helper 1",
      "Type 1 helper T cell",
      "Interferon gamma",
      "IFN-γ",
    ],
  },
  th2: {
    title: "Th2 cell",
    kind: "Cell",
    description:
      "Th2 cells help defend against parasitic worms. Their signals include interleukins 4, 5 and 13. This response can increase the numbers of white blood cells called eosinophils.",
    claims: ["C-207"],
    aliases: ["T helper 2", "Type 2 helper T cell", "IL-4", "IL-5", "IL-13"],
  },
  th17: {
    title: "Th17 cell",
    kind: "Cell",
    description:
      "Th17 cells produce a signal called interleukin 17. In some fungal infections, Th17 and Th1 cells help neutrophils and macrophages kill fungi.",
    claims: ["C-208"],
    aliases: ["T helper 17", "IL-17", "Interleukin 17"],
  },
  tfh: {
    title: "Follicular helper T cell",
    kind: "Cell",
    description:
      "In a lymph node, these specialised CD4 T cells help B cells form germinal centres inside follicles. They make signals such as interleukin 21 that can encourage B cells to divide.",
    claims: ["C-209"],
    aliases: ["Tfh", "T follicular helper cell", "IL-21"],
  },
  switching: {
    title: "Class switching",
    kind: "Process",
    description:
      "An activated B cell can change the constant part of its antibody’s heavy chain, for example to make IgG instead of IgM. The switch preserves the binding site while changing how the antibody can help clear a target.",
    claims: ["C-210", "C-211"],
    aliases: ["Isotype switching", "Class switch recombination", "CSR"],
  },
  "germinal-centre": {
    title: "Germinal centre",
    kind: "Location",
    description:
      "During a response, a cluster of rapidly dividing B cells can form inside a follicle. With help from T cells, these B cells can give rise to plasma cells or memory B cells.",
    claims: ["C-209", "C-212"],
    aliases: ["Germinal center", "GC"],
  },
  hypermutation: {
    title: "Somatic hypermutation",
    kind: "Process",
    description:
      "As B cells divide in a germinal centre, small DNA changes accumulate in genes encoding the variable parts of their antibodies. A change can improve binding, weaken it or even leave the receptor unable to work.",
    claims: ["C-213"],
    aliases: ["SHM", "V-region mutation"],
  },
  affinity: {
    title: "Affinity maturation",
    kind: "Process",
    description:
      "Affinity describes how tightly a binding site holds its target. In a germinal centre, B cells with tighter binding can gain a survival advantage. This selection can raise the average affinity of the antibodies produced.",
    claims: ["C-212", "C-213"],
    aliases: ["B-cell selection", "Antibody affinity"],
  },
  plasma: {
    title: "Plasma cell",
    kind: "Cell",
    description:
      "A plasma cell develops from an activated B cell and releases large amounts of antibody. Some live briefly. Others keep supplying antibodies long after the initial response.",
    claims: ["C-214"],
    aliases: ["Antibody-secreting cell", "Plasmacyte"],
  },
  antibody: {
    title: "Antibody",
    kind: "Molecule",
    description:
      "An antibody binds a particular target. Some block a toxin from attaching to a cell, a process called neutralisation. Others coat a microbe so that cells can engulf it more easily.",
    claims: ["C-215", "C-218"],
    aliases: [
      "Immunoglobulin",
      "Neutralisation",
      "Neutralization",
      "Antibody classes",
      "Isotypes",
    ],
  },
  igm: {
    title: "IgM",
    kind: "Molecule",
    description:
      "IgM often appears early in a first response. Five units can join to form a pentamer. Its many binding sites let it hold tightly to a repeating target even if each individual grip is weak.",
    claims: ["C-216"],
    aliases: ["Immunoglobulin M", "Pentamer", "Avidity"],
  },
  igd: {
    title: "IgD",
    kind: "Molecule",
    description:
      "Look on a mature naïve B cell for IgD. It commonly sits alongside IgM on the surface, where both can serve as antigen receptors. Relatively little IgD circulates in plasma.",
    claims: ["C-217"],
    aliases: ["Immunoglobulin D"],
  },
  igg: {
    title: "IgG",
    kind: "Molecule",
    description:
      "IgG is abundant in blood and tissue fluid. When IgG coats a microbe, cells called phagocytes can engulf it more easily. Marking a target this way is called opsonisation.",
    claims: ["C-218", "C-540"],
    aliases: ["Immunoglobulin G", "IgG opsonisation"],
  },
  iga: {
    title: "IgA",
    kind: "Molecule",
    description:
      "IgA is especially abundant in secretions lining the gut and airways. Two linked IgA units can travel across the lining into these secretions. There, IgA can block toxins from attaching to cells.",
    claims: ["C-219", "C-215"],
    aliases: ["Immunoglobulin A", "Secretory IgA", "sIgA"],
  },
  ige: {
    title: "IgE",
    kind: "Molecule",
    description:
      "IgE binds tightly to receptors on mast cells. When an allergen links neighbouring IgE molecules, the mast cell can release chemicals from its storage granules into the surrounding tissue.",
    claims: ["C-220"],
    aliases: ["Immunoglobulin E", "FcεRI"],
  },
  "memory-b": {
    title: "Memory B cell",
    kind: "Cell",
    description:
      "After an initial response, memory B cells can persist. When the same antigen returns, they can rapidly give rise to antibody-secreting plasma cells. Antibodies already present can bind the antigen straight away.",
    claims: ["C-221", "C-214"],
    aliases: ["B-cell memory", "Secondary antibody response"],
  },
  "memory-t": {
    title: "Memory T cell",
    kind: "Cell",
    description:
      "As the first response subsides, many activated T cells disappear. Some persist as memory cells. For example, memory CD8 T cells can release signals more quickly than naïve cells when they recognise their target again.",
    claims: ["C-222"],
    aliases: ["T-cell memory", "Memory CD8 T cell"],
  },
  vaccination: {
    title: "Vaccination",
    kind: "Process",
    description:
      "Some vaccines supply an antigen directly. Others supply genetic instructions so cells can make it. Both approaches can build immune memory and prepare the body to respond faster on later exposure.",
    claims: ["C-223"],
    aliases: ["Vaccine", "Immunisation", "Immunization", "Active immunity"],
  },
  booster: {
    title: "Booster dose",
    kind: "Concept",
    description:
      "A booster is an extra vaccine dose after the initial course. As antibody levels fall, another encounter with the antigen can prompt a renewed antibody response.",
    claims: ["C-224", "C-221"],
    aliases: ["Booster vaccination", "Recall response"],
  },
};

const janeway = "Janeway et al. · Immunobiology, 5th ed. (2001)";
const priming = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27118/";
const presentation = "https://pmc.ncbi.nlm.nih.gov/articles/PMC10023513/";
const killing = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27101/";
const bCells = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27142/";
const antibodies = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27162/";
const memory = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27158/";

export const adaptiveClaims: Record<string, Claim> = {
  "C-200": {
    text: "Dendritic cells can carry antigen from an infection to a draining node and provide both peptide display and co-stimulation to naïve T cells.",
    source: janeway,
    locator: "§8-1, discussion of dendritic cell maturation and Figure 8.2",
    url: priming,
    limit:
      "This follows a migratory dendritic cell. The journey from tissue describes one route by which antigen reaches a node.",
  },
  "C-201": {
    text: "Dendritic cells can display peptides from an external source on MHC I. With appropriate signals, they can prime naïve CD8 T cells against viruses that infect other cells.",
    source: "Cruz et al. · Seminars in Immunology (2023)",
    locator:
      "Abstract and §1, discussion of cross-priming and tissue-restricted viruses",
    url: presentation,
    limit:
      "Cross-presentation describes how antigen is displayed. Successful activation of a naïve cell also depends on other signals.",
  },
  "C-202": {
    text: "Alongside antigen recognition, binding of B7 on the presenting cell to CD28 on a naïve T cell can promote expansion of that T-cell population.",
    source: janeway,
    locator: "§8-5 and Figure 8.11 on B7 and CD28",
    url: priming,
    limit:
      "This is an example of co-stimulation during priming. Effector cells can have different requirements.",
  },
  "C-203": {
    text: "MHC I can display fragments of proteins produced by the cell itself, including viral proteins in an infected cell. Effector CD8 T cells survey these complexes.",
    source: "Cruz et al. · Seminars in Immunology (2023)",
    locator:
      "§1, opening paragraph and discussion of the classical pathway in infected cells",
    url: presentation,
    limit:
      "This is the conventional pathway. Cross-presentation provides an exception to the usual source of the peptides.",
  },
  "C-204": {
    text: "A cytotoxic CD8 T cell that recognises a particular peptide–MHC complex can induce the target cell to dismantle itself by apoptosis.",
    source: janeway,
    locator: "§8-21, description of cell breakdown and Figure 8.35",
    url: killing,
    limit:
      "This describes a cytotoxic effector cell. It does not imply that every CD8 T cell can kill immediately.",
  },
  "C-205": {
    text: "Cytotoxic T cells can release granules containing pore-forming perforin and enzymes called granzymes. Granzyme B can activate enzymes in the target that drive apoptosis.",
    source: janeway,
    locator:
      "§8-22, Figure 8.36 and discussion of granzyme B, with §8-23 on Fas",
    url: killing,
    limit:
      "This is one killing mechanism. Signalling through the Fas receptor provides another.",
  },
  "C-206": {
    text: "A Th1 cell can enhance antimicrobial activity in a macrophage by supplying interferon gamma and engaging CD40 on the macrophage with CD40 ligand.",
    source: janeway,
    locator: "§8-26, opening paragraphs and Figure 8.40",
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27153/",
    limit: "Macrophages can also destroy many microbes without T-cell help.",
  },
  "C-207": {
    text: "In responses to parasitic worms, Th2 cells use cytokines including IL-4, IL-5 and IL-13. An increase in eosinophils is one feature of this response.",
    source: "Bell · British Society for Immunology, CD4+ T Cells",
    locator: "Th1/Th2 cells, second paragraph",
    url: "https://bitesized.immunology.org/cells/cd4-t-cells/",
    limit:
      "This groups several signals together. Their individual effects differ.",
  },
  "C-208": {
    text: "Th17 cells produce IL-17. Both Th17 and Th1 cells can help neutrophils and macrophages kill fungi.",
    source:
      "Drummond · British Society for Immunology, Immune responses to fungal pathogens",
    locator:
      "Discussion of adaptive immunity in the second paragraph after Figure 1",
    url: "https://www.immunology.org/public-information/bitesized-immunology/pathogens-disease/immune-responses-fungal-pathogens",
    limit: "The contribution of these cells can vary across fungal infections.",
  },
  "C-209": {
    text: "Follicular helper T cells provide signals including IL-21 and CD40 ligand that support B-cell division and germinal centre formation.",
    source: "Crotty · Immunity (2019)",
    locator:
      "Figure 3A and accompanying discussion of IL-21 and CD40L signals from follicular helper T cells",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6532429/",
    limit:
      "These signals can also help B cells develop outside germinal centres. They do not determine a single fate.",
  },
  "C-210": {
    text: "Class switching pairs the same variable region with a different heavy-chain constant region. This changes the antibody’s effector properties while retaining its antigen-binding regions.",
    source: janeway,
    locator:
      "§9-4, opening discussion of variable domains and constant regions",
    url: bCells,
    limit:
      "The comparison isolates the switch itself. Mutations can separately change the antigen-binding site.",
  },
  "C-211": {
    text: "In a study using mice, class switching often began before B cells became germinal centre cells. Switching was much less frequent within established centres.",
    source: "Roco et al. · Immunity (2019)",
    locator:
      "Abstract, findings on timing relative to differentiation and hypermutation",
    url: "https://pubmed.ncbi.nlm.nih.gov/31375460/",
    limit:
      "Only the abstract was used. This study does not establish a fixed sequence or frequency for human responses.",
  },
  "C-212": {
    text: "Activated B cells can proliferate in a follicle to form a germinal centre. Higher-affinity B cells can survive preferentially, and selected cells can become plasma cells or memory B cells.",
    source: janeway,
    locator: "§9-6, Figure 9.12 and discussion of selection and cell fates",
    url: bCells,
    limit:
      "These are possible outcomes for a population. Selection does not guarantee survival of any one cell.",
  },
  "C-213": {
    text: "Point mutations in antibody variable-region genes can alter binding strength. Some changes improve binding and others disrupt receptor function.",
    source: janeway,
    locator: "§9-7, discussion of variable-region mutations and Figure 9.13",
    url: bCells,
    limit:
      "Mutation creates variation. Selection favours some variants over others.",
  },
  "C-214": {
    text: "Plasma cells specialise in high rates of antibody secretion. Some are short-lived and others sustain antibody levels over time.",
    source: janeway,
    locator: "§9-5, final paragraphs and Figure 9.10",
    url: bCells,
    limit:
      "Plasma cells can arise early in a response as well as from germinal centres.",
  },
  "C-215": {
    text: "Some antibodies, including IgA at mucosal surfaces, can neutralise a bacterial toxin by blocking the site it uses to attach to a cell.",
    source: janeway,
    locator: "§9-14 and Figure 9.24 on toxin neutralisation",
    url: antibodies,
    limit: "Binding a toxin elsewhere may leave its ability to attach intact.",
  },
  "C-216": {
    text: "Early secreted IgM can form a five-unit complex. Binding at multiple sites can give strong overall attachment, called avidity, even when individual sites have modest affinity.",
    source: janeway,
    locator: "§9-12, paragraphs on IgM pentamers and multipoint binding",
    url: antibodies,
    limit:
      "This concerns secreted IgM binding multiple sites on a target. IgM can also occur in later responses.",
  },
  "C-217": {
    text: "Resting naïve B cells typically carry IgM and IgD as surface receptors. The amount of secreted IgD is small.",
    source: janeway,
    locator:
      "§9-1 on surface immunoglobulin, §9-4 on IgD production and Figure 9.10",
    url: bCells,
    limit:
      "This describes a common mature B-cell state. Class-switched cells can have a different surface antibody.",
  },
  "C-218": {
    text: "IgG is a major antibody class in blood and tissue fluid. Coating a microbe with IgG can promote its uptake by phagocytes.",
    source: janeway,
    locator:
      "§9-12, paragraph comparing IgG and IgA distribution and opsonisation",
    url: antibodies,
    limit:
      "Opsonisation is one possible effect of IgG binding. IgG can also neutralise targets.",
  },
  "C-219": {
    text: "IgA predominates in intestinal and respiratory secretions. A receptor on epithelial cells transports paired IgA molecules across the lining.",
    source: janeway,
    locator: "§9-12, distribution of IgA, and §9-13, Figure 9.20",
    url: antibodies,
    limit:
      "This describes transport of dimeric IgA at mucosal surfaces. Other forms of IgA exist.",
  },
  "C-220": {
    text: "Cross-linking IgE held by high-affinity receptors on mast cells or basophils can trigger release of chemical mediators from their granules.",
    source: "El-Shanawany · British Society for Immunology, Anaphylaxis",
    locator: "Paragraph introducing Table 1, on IgE and degranulation",
    url: "https://www.immunology.org/public-information/bitesized-immunology/immune-dysfunction/anaphylaxis",
    limit:
      "Having IgE against an allergen does not predict the severity of a reaction. Other mechanisms can also trigger release.",
  },
  "C-221": {
    text: "When an antigen returns, persisting antibodies can bind it immediately. Memory B cells can contribute to a rapid wave of new plasma cells.",
    source: janeway,
    locator:
      "§10-22 on primed B cells and §10-23, opening paragraphs on secondary responses",
    url: memory,
    limit:
      "The chapter includes mouse studies of primed cells. The speed and size of a human response vary.",
  },
  "C-222": {
    text: "After a population of responding CD8 T cells expands and then shrinks, memory cells can persist and produce cytokines faster on renewed stimulation than naïve cells.",
    source: janeway,
    locator:
      "§10-24, Figure 10.27 and paragraphs on tracking antigen-specific CD8 cells",
    url: memory,
    limit:
      "The example compares CD8 responses to the same antigen. Memory cells differ in which functions they can perform immediately.",
  },
  "C-223": {
    text: "Vaccines can deliver antigen or instructions for producing it. Exposure can generate memory that helps the immune system respond to a future encounter.",
    source: "World Health Organization · How do vaccines work? (2025)",
    locator:
      "‘How vaccines help fight disease’, paragraphs on antigen delivery and multiple doses",
    url: "https://www.who.int/news-room/feature-stories/detail/how-do-vaccines-work",
    limit:
      "The duration and degree of protection vary. Immune memory does not guarantee prevention of infection.",
  },
  "C-224": {
    text: "A booster following a primary vaccination course can strengthen a response as antibody levels decline.",
    source:
      "British Society for Immunology · Guide to vaccinations for adults (2023)",
    locator: "Section 3, ‘Can older adults get a booster dose?’, page 19",
    url: "https://www.immunology.org/sites/default/files/2023-03/BSI_GuidetoVaccinationsforAdults_March2023.pdf",
    limit:
      "This example concerns COVID-19 vaccination in older adults. It illustrates the purpose of boosting and gives no current schedule advice.",
  },
};

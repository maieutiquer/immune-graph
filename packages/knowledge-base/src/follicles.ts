import type { Claim, Entry, StudyRoute } from "./model.ts";

export const follicleRoutes: StudyRoute[] = [
  {
    id: "gut-traffic",
    title: "Two-way traffic in the gut",
    question:
      "How do particles and antibodies cross the gut lining in opposite directions?",
    topics: [
      "peyer-patch",
      "microfold",
      "dimeric-iga",
      "pigr",
      "secretory-component",
    ],
    quiz: {
      prompt: "Which job does the polymeric Ig receptor do in the gut lining?",
      options: [
        "It carries dimeric IgA towards the gut lumen.",
        "It carries particles from the gut into a Peyer’s patch.",
        "It joins two IgA units inside a plasma cell.",
      ],
      answer: 0,
      topic: "pigr",
      hints: [
        null,
        "Microfold cells can move particles from the lumen into tissue. Which cargo travels in the opposite direction?",
        "A J chain links the two IgA units. What happens when the paired antibody reaches an epithelial cell?",
      ],
      summary:
        "Microfold cells can carry particles into gut lymphoid tissue. The epithelial receptor carries paired IgA back towards the lumen.",
      feedbackClaims: ["C-501", "C-502"],
      next: "organs",
    },
  },
  {
    id: "follicle-selection",
    title: "Competing for T-cell help",
    question: "How can a tighter grip on antigen give a B cell an advantage?",
    topics: ["fdc", "light-zone", "b-competition", "cd40", "dark-zone"],
    quiz: {
      prompt:
        "A B cell takes a protein from a follicular dendritic cell. What can it show a follicular helper T cell?",
      options: [
        "The intact protein bound to a B-cell receptor",
        "A free peptide from the protein",
        "A peptide from the protein bound to MHC II",
      ],
      answer: 2,
      topic: "light-zone",
      hints: [
        "The B cell captures intact antigen. What happens to the protein inside the B cell before the T cell sees it?",
        "A peptide is part of the display. What holds it on the B-cell surface?",
        null,
      ],
      summary:
        "In one model, tighter binding lets a B cell collect more antigen and display more peptide–MHC II complexes. That can improve its chances of receiving help.",
      feedbackClaims: ["C-509"],
      next: "b-cell-fates",
    },
  },
];

export const follicleEntries: Record<string, Entry> = {
  "peyer-patch": {
    title: "Peyer’s patch",
    kind: "Tissue",
    description:
      "Near the end of the small intestine, look beneath the lining for clusters of lymphoid tissue called Peyer’s patches. Each has areas rich in B cells and others rich in T cells.",
    claims: ["C-500"],
    aliases: [
      "Peyer's patch",
      "Peyer's patches",
      "Peyer’s patches",
      "Terminal ileum",
    ],
  },
  microfold: {
    title: "Microfold cell",
    kind: "Cell",
    description:
      "An M cell sits in the lining over a Peyer’s patch. It can pick up particles from the hollow space inside the gut, called the lumen, and carry them across to the immune tissue below.",
    claims: ["C-501"],
    aliases: ["M cell", "M cells", "Follicle-associated epithelium"],
  },
  "dimeric-iga": {
    title: "Dimeric IgA",
    kind: "Molecule",
    description:
      "Beneath the gut lining, plasma cells can release pairs of IgA antibodies linked by a J chain. These pairs can travel across the lining towards the gut lumen.",
    claims: ["C-502", "C-503"],
    aliases: ["J chain", "IgA dimer", "dIgA", "Lamina propria"],
  },
  pigr: {
    title: "Polymeric Ig receptor",
    kind: "Receptor",
    description:
      "The polymeric Ig receptor (pIgR) binds dimeric IgA on the tissue side of a gut lining cell. The cell moves the receptor and its cargo across to the side facing the gut lumen. This crossing is called transcytosis.",
    claims: ["C-503", "C-504"],
    aliases: ["pIgR", "Polymeric immunoglobulin receptor", "Transcytosis"],
  },
  "secretory-component": {
    title: "Secretory component",
    kind: "Molecule",
    description:
      "As IgA reaches the gut lumen, an enzyme cuts the receptor that carried it across the lining. A piece of the receptor stays with the antibody. This secretory component helps protect IgA from breakdown.",
    claims: ["C-504", "C-505"],
    aliases: ["Secretory IgA release"],
  },
  fdc: {
    title: "Follicular dendritic cell",
    kind: "Cell",
    description:
      "In a germinal centre, these branching support cells hold intact antigen for B cells to sample. Their receptors can catch antigen coated with antibodies or marked by complement proteins.",
    claims: ["C-506", "C-507"],
    aliases: ["FDC", "Antigen retention", "Follicular stroma"],
  },
  "light-zone": {
    title: "Light zone",
    kind: "Location",
    description:
      "In this part of a germinal centre, a B cell can pull a protein off a follicular dendritic cell. It takes the protein inside and displays a peptide from it on MHC II for a follicular helper T cell to recognise.",
    claims: ["C-507", "C-508"],
    aliases: ["Germinal centre light zone", "Germinal center light zone"],
  },
  "b-competition": {
    title: "Competition for help",
    kind: "Interaction",
    description:
      "B cells can compete for help from follicular helper T cells. A B cell that binds antigen more tightly may collect more of it and show more peptide–MHC II pairs. That can give it an edge, though weaker binders can still get help.",
    claims: ["C-509"],
    aliases: ["B-cell competition", "Competition for Tfh help"],
  },
  cd40: {
    title: "CD40 and CD40 ligand",
    kind: "Interaction",
    description:
      "When a follicular helper T cell recognises a B cell’s peptide–MHC II pair, it can send a signal by touch. CD40 ligand on the T cell binds CD40 on the B cell. This contact can help the B cell divide again.",
    claims: ["C-508", "C-510"],
    aliases: ["CD40L", "CD40 ligand", "CD40"],
  },
  "dark-zone": {
    title: "Dark zone",
    kind: "Location",
    description:
      "Some selected B cells return to the dark zone of the germinal centre. Here they divide and can acquire mutations in their antibody genes. Their descendants can head back to the light zone for another round of selection.",
    claims: ["C-511"],
    aliases: [
      "Germinal centre dark zone",
      "Germinal center dark zone",
      "Cyclic re-entry",
    ],
  },
};

const gut = {
  source: "Spencer et al. · Frontiers in Immunology (2012)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2012.00108/full",
};
const transport = {
  source: "Breedveld and van Egmond · Frontiers in Immunology (2019)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2019.00553/full",
};
const interactions = {
  source: "Narayanan and Hoffmann · Frontiers in Immunology (2022)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2022.898078/full",
};
const selection = {
  source: "Nakagawa and Calado · Frontiers in Immunology (2021)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2021.661678/full",
};

export const follicleClaims: Record<string, Claim> = {
  "C-500": {
    ...gut,
    text: "Peyer’s patches are clusters of gut-associated lymphoid tissue with distinct B-cell and T-cell areas. In humans they are especially common in the terminal ileum.",
    locator:
      "Paragraph immediately before Figure 1 on gut-associated lymphoid tissue and the terminal ileum",
    limit:
      "The patches also occur elsewhere in the small intestine. Figure 1 itself shows human appendix.",
  },
  "C-501": {
    source: "Kobayashi et al. · Frontiers in Immunology (2019)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2019.02345/full",
    text: "Microfold cells in the epithelium over gut lymphoid tissue can move particulate antigens from the intestinal lumen to the tissue beneath.",
    locator:
      "Introduction, paragraphs on uptake at the apical surface and transcytosis, and Figure 1",
    limit:
      "This review includes mouse studies of selective sampling. Only some particles cross, and uptake need not trigger an antibody response.",
  },
  "C-502": {
    ...transport,
    text: "Plasma cells in the intestinal lamina propria can secrete dimeric IgA, with a J chain linking two IgA units.",
    locator:
      "Structure of IgA, Figure 1B and the paragraph on serum and mucosal IgA, plus Figure 2A",
    limit:
      "This is a common mucosal form. Most IgA in human serum consists of single units.",
  },
  "C-503": {
    ...transport,
    text: "The polymeric immunoglobulin receptor binds dimeric IgA at the tissue-facing side of epithelial cells and mediates its transport towards the lumen.",
    locator:
      "Structure of IgA, paragraph on pIgR binding, and Figure 2A on intestinal transport",
    limit:
      "The example follows antibody secretion across intestinal epithelium. It describes a separate crossing from M-cell sampling.",
  },
  "C-504": {
    source: "Janeway et al. · Immunobiology, 5th ed. (2001)",
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27162/",
    text: "An epithelial cell can carry IgA and its receptor in a vesicle from the tissue side to the lumen by transcytosis. An enzyme then cuts the receptor at the luminal surface, leaving a fragment attached to IgA.",
    locator: "§9-13, opening paragraphs and Figure 9.20 on IgA transport",
    limit:
      "This account follows dimeric IgA through a mucosal epithelial cell. Other antibody classes can use different transport systems.",
  },
  "C-505": {
    ...transport,
    text: "The receptor fragment that stays with secretory IgA is the secretory component. It helps shield IgA against degradation in secretions.",
    locator:
      "Structure of IgA, Figure 1B and the discussion of receptor cleavage and protection just before the FcαRI section",
    limit:
      "Protection in mucosal secretions is partial. Secretory IgA can still be broken down.",
  },
  "C-506": {
    ...interactions,
    text: "Follicular dendritic cells form a branching network in the germinal centre light zone. Their complement and antibody receptors can retain antigen in immune complexes.",
    locator:
      "Interaction With Stromal Cells, paragraphs on the light zone network and antigen retention",
    limit:
      "This is a stromal support cell in a follicle. The review describes retention times that vary with the antigen.",
  },
  "C-507": {
    ...interactions,
    text: "Germinal centre B cells can bind intact antigen on follicular dendritic cells, pull it away and take it inside. They can then display peptides on MHC II.",
    locator:
      "Interaction With Antigens, opening and closing paragraphs on surface display and uptake",
    limit:
      "This describes receptor-mediated capture from a surface in the light zone. The example uses a protein antigen.",
  },
  "C-508": {
    ...selection,
    text: "A B cell in the light zone can present an antigen-derived peptide on MHC II to a follicular helper T cell and receive help.",
    locator:
      "Introduction, paragraph on antigen retrieval from follicular dendritic cells",
    limit:
      "This describes a T-dependent germinal centre response. Recognition alone does not determine the B cell’s fate.",
  },
  "C-509": {
    ...selection,
    text: "In one model of selection, B cells with higher affinity collect more antigen and display more peptide–MHC II complexes, improving their chances of receiving limited T-cell help.",
    locator:
      "Current Models for Affinity-Dependent Positive Selection, including the MHC II mouse study, and Potential Alternative Mechanisms of Permissive Positive Selection",
    limit:
      "Evidence includes mouse models. Peptide display alone does not predict selection in established germinal centres, and lower-affinity cells can also be selected.",
  },
  "C-510": {
    ...interactions,
    text: "CD40 ligand on a follicular helper T cell binds CD40 on a germinal centre B cell. This contact contributes to the signals that favour B-cell selection and expansion.",
    locator:
      "Signaling in the GC Context, paragraph on CD40L, and Interaction With T-Follicular Helper Cells, opening paragraphs",
    limit:
      "Evidence includes experiments that bypassed B-cell antigen capture. CD40 signalling works alongside other inputs.",
  },
  "C-511": {
    ...selection,
    text: "Selected light zone B cells can return to the dark zone for more division and mutation of antibody genes. The cycle can repeat.",
    locator:
      "Introduction on the two zones and cyclic migration, and Fate 3 on dark zone entrants",
    limit:
      "Much of the evidence comes from mouse studies. Other selected B cells can become plasma cells or memory cells.",
  },
};

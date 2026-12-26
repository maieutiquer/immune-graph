import type { Claim, Entry, StudyRoute } from "./model.ts";

export const innateRoutes: StudyRoute[] = [
  {
    id: "barriers",
    title: "Surface defences",
    question:
      "What keeps microbes outside our tissues, even as we breathe and eat?",
    topics: ["epithelium", "mucus", "defensins", "microbiota", "ilc3"],
    quiz: {
      prompt: "What carries trapped particles out of the airways?",
      options: [
        "The tight junctions between cells",
        "Mucus moved by beating cilia",
        "Defensins released into the gut",
      ],
      answer: 1,
      topic: "mucus",
      hints: [
        "Tight junctions seal gaps between cells. What moves the trapped material along the airway?",
        null,
        "Defensins can damage bacteria in the gut. Look for a way to move particles out of the airways.",
      ],
      summary:
        "Closely joined cells form a barrier. Airway clearance and antimicrobial peptides in the gut help protect different surfaces.",
      feedbackClaims: ["C-100", "C-102"],
      next: "gut-traffic",
    },
  },
  {
    id: "inflammation",
    title: "Inflammation",
    question:
      "How can a local encounter with bacteria send a signal as far as the liver?",
    topics: [
      "pattern-recognition",
      "macrophage",
      "cytokines",
      "inflammation",
      "acute-phase",
    ],
    quiz: {
      prompt: "How can the liver respond to cytokines from an inflamed tissue?",
      options: [
        "Release more C-reactive protein into the blood",
        "Sweep out bacteria with cilia",
        "Roll along a blood vessel wall",
      ],
      answer: 0,
      topic: "acute-phase",
      hints: [
        null,
        "Sweeping would move material along a surface. What could the liver release into the circulation?",
        "Rolling describes movement along a vessel. How can the liver change the mixture of proteins in blood?",
      ],
      summary:
        "A tissue macrophage can release signals after detecting bacteria. Cytokines such as IL-6 can change the proteins the liver makes.",
      feedbackClaims: ["C-105", "C-106", "C-107"],
      next: "recruitment",
    },
  },
  {
    id: "recruitment",
    title: "Calling in phagocytes",
    question:
      "How does a white blood cell find a bacterium beyond the vessel wall?",
    topics: [
      "chemokines",
      "extravasation",
      "neutrophil",
      "monocyte",
      "phagocytosis",
    ],
    quiz: {
      prompt: "What guides a neutrophil through tissue towards an infection?",
      options: [
        "A pore in a bacterial membrane",
        "Enzymes inside a phagosome",
        "A rising concentration of a chemokine it can detect",
      ],
      answer: 2,
      topic: "chemokines",
      hints: [
        "A hole in the bacterium would damage the target. What could guide a neutrophil before it reaches that target?",
        "Those enzymes act after uptake. What can the neutrophil sense while the bacterium is still some distance away?",
        null,
      ],
      summary:
        "A neutrophil rolls, adheres and crosses the vessel lining. In tissue it can follow a chemical gradient towards the infection.",
      feedbackClaims: ["C-114"],
      next: "resolution",
    },
  },
  {
    id: "complement",
    title: "Complement",
    question:
      "How can proteins in blood tag bacteria, call for help and damage membranes?",
    topics: ["classical", "lectin", "alternative", "c3b", "c5a", "mac"],
    quiz: {
      prompt:
        "Which complement fragment can coat a bacterium to help a phagocyte take it up?",
      options: ["C5a", "C3b", "C5b"],
      answer: 1,
      topic: "c3b",
      hints: [
        "C5a helps recruit phagocytes. Which fragment sticks to the bacterial surface so the cells can recognise it?",
        null,
        "C5b starts assembly of a membrane pore. Which fragment tags the bacterium for uptake?",
      ],
      summary:
        "Three pathways converge on C3 cleavage. The response can tag a bacterium, recruit cells and form membrane pores. A tag alone does not guarantee uptake.",
      feedbackClaims: ["C-120", "C-121"],
      next: "complement-control",
    },
  },
  {
    id: "antiviral",
    title: "Early antiviral defence",
    question:
      "How can one infected cell warn its neighbours, and what can kill the infected cell?",
    topics: ["interferons", "antiviral-state", "nk", "missing-self"],
    quiz: {
      prompt:
        "A target cell stops displaying the form of MHC I that an inhibitory NK receptor recognises. What changes?",
      options: [
        "The NK cell loses the inhibitory signal from that interaction.",
        "The NK cell must kill the cell immediately.",
        "The NK cell loses all its activating signals.",
      ],
      answer: 0,
      topic: "missing-self",
      hints: [
        null,
        "Killing depends on the balance of signals reaching the NK cell. Which specific interaction has disappeared?",
        "The receptor in the question is inhibitory. Which signal depended on the missing form of MHC I?",
      ],
      summary:
        "Interferons can put neighbouring cells into an antiviral state. An NK cell weighs multiple signals before it attacks a target.",
      feedbackClaims: ["C-123", "C-124"],
      next: "tumour-immunity",
    },
  },
];

export const innateEntries: Record<string, Entry> = {
  epithelium: {
    title: "Epithelial barrier",
    kind: "Tissue",
    description:
      "The skin and the linings of the gut and airways put a layer of cells between microbes and deeper tissues. Tight junctions seal gaps between neighbouring cells.",
    claims: ["C-100"],
    aliases: ["Skin", "Epithelium", "Mucosa", "Tight junctions"],
  },
  mucus: {
    title: "Mucus and cilia",
    kind: "Process",
    description:
      "In the airways, mucus traps inhaled particles and microbes. Tiny beating projections called cilia sweep this layer towards the throat.",
    claims: ["C-101"],
    aliases: ["Mucociliary clearance", "Airway", "Respiratory tract"],
  },
  defensins: {
    title: "Defensins",
    kind: "Molecule",
    description:
      "Some lining cells release short antimicrobial peptides. For example, Paneth cells in the small intestine make alpha-defensins that can damage bacterial membranes.",
    claims: ["C-102"],
    aliases: ["Antimicrobial peptides", "Paneth cells", "Alpha-defensins"],
  },
  microbiota: {
    title: "Gut microbiota",
    kind: "Community",
    description:
      "Resident bacteria use nutrients and occupy space along the gut. That competition can make it harder for incoming microbes to establish themselves, one form of colonisation resistance.",
    claims: ["C-103"],
    aliases: [
      "Commensals",
      "Gut flora",
      "Microbiome",
      "Colonisation resistance",
      "Colonization resistance",
    ],
  },
  ilc3: {
    title: "Group 3 innate lymphoid cell",
    kind: "Cell",
    description:
      "Some immune cells live near the gut lining and respond quickly to local signals. Group 3 innate lymphoid cells (ILC3s) can release the messenger IL-22, which helps repair the lining.",
    claims: ["C-104"],
    aliases: ["ILC3", "IL-22", "Innate lymphoid cell"],
  },
  "pattern-recognition": {
    title: "Pattern recognition",
    kind: "Process",
    description:
      "Innate immune cells can sense features shared by many microbes. For instance, a macrophage uses a receptor complex containing TLR4 to sense lipopolysaccharide (LPS) on many Gram-negative bacteria.",
    claims: ["C-105"],
    aliases: [
      "Pattern recognition receptor",
      "PRR",
      "PAMP",
      "Toll-like receptor",
      "TLR4",
      "LPS",
      "Lipopolysaccharide",
    ],
  },
  macrophage: {
    title: "Macrophage",
    kind: "Cell",
    description:
      "A macrophage in tissue can engulf a bacterium. It can also alert other cells by releasing chemical messengers called cytokines.",
    claims: ["C-106", "C-107"],
    aliases: ["Tissue macrophage", "Resident macrophage", "Phagocyte"],
  },
  cytokines: {
    title: "Cytokines",
    kind: "Molecule",
    description:
      "Cells use these proteins to change how other cells behave. For example, the cytokine TNF can make a blood vessel lining more adhesive, helping white blood cells attach there.",
    claims: ["C-107"],
    aliases: ["TNF", "TNF-alpha", "Tumour necrosis factor", "Interleukins"],
  },
  inflammation: {
    title: "Local inflammation",
    kind: "Process",
    description:
      "In inflamed tissue, vessels can widen and bring in more warm blood. Fluid and proteins can cross the vessel walls more readily. These changes help explain redness, warmth and swelling.",
    claims: ["C-108"],
    aliases: [
      "Inflammation",
      "Vasodilation",
      "Vascular permeability",
      "Oedema",
    ],
  },
  "acute-phase": {
    title: "Acute-phase response",
    kind: "Process",
    description:
      "Signals from inflamed tissue can reach distant organs. In response to cytokines such as IL-6, the liver can release more C-reactive protein (CRP) into the blood. CRP bound to some bacteria can activate complement.",
    claims: ["C-109"],
    aliases: ["Liver", "IL-6", "C-reactive protein", "CRP"],
  },
  chemokines: {
    title: "Chemokines",
    kind: "Molecule",
    description:
      "These cytokines help guide cell movement. A human neutrophil can follow increasing concentrations of a chemokine such as CXCL8 towards an infection. This directed movement is called chemotaxis.",
    claims: ["C-110", "C-111"],
    aliases: ["Chemotaxis", "CXCL8", "IL-8", "Interleukin-8"],
  },
  extravasation: {
    title: "Extravasation",
    kind: "Process",
    description:
      "To leave the blood, a neutrophil can make brief contacts that let it roll along the vessel lining. Chemokines help switch its grip from loose to firm. It can then squeeze between lining cells into tissue.",
    claims: ["C-111"],
    aliases: [
      "Leukocyte recruitment",
      "Diapedesis",
      "Rolling",
      "Selectins",
      "Integrins",
      "Endothelium",
    ],
  },
  neutrophil: {
    title: "Neutrophil",
    kind: "Cell",
    description:
      "Neutrophils are often among the first white blood cells to arrive from the blood at a bacterial infection. They can engulf bacteria and use reactive oxygen compounds to help kill them.",
    claims: ["C-112"],
    aliases: ["PMN", "Neutrophil granulocyte", "Respiratory burst"],
  },
  monocyte: {
    title: "Monocyte",
    kind: "Cell",
    description:
      "Monocytes circulate in blood and can enter inflamed tissues. Some develop into macrophages. Other macrophages descend from cells that settled in tissues before birth and can renew themselves locally.",
    claims: ["C-113"],
    aliases: ["Monocyte-derived macrophage"],
  },
  phagocytosis: {
    title: "Phagocytosis",
    kind: "Process",
    description:
      "A phagocyte wraps its membrane around a particle, enclosing it in a pocket called a phagosome. In a macrophage this pocket can fuse with lysosomes, bringing digestive enzymes into contact with the particle.",
    claims: ["C-114"],
    aliases: ["Phagosome", "Phagolysosome", "Lysosome", "Engulfment"],
  },
  classical: {
    title: "Classical pathway",
    kind: "Process",
    description:
      "Complement is a set of proteins that work together in a chain reaction. One way to start it is for C1q to bind antibodies already attached to a target. This classical pathway leads to an enzyme complex that splits the protein C3.",
    claims: ["C-115", "C-116"],
    aliases: ["Classical complement pathway", "C1q", "Complement system"],
  },
  lectin: {
    title: "Lectin pathway",
    kind: "Process",
    description:
      "Another way to start complement uses a protein called mannose-binding lectin. It recognises patterns of sugars on microbes and can trigger formation of the same C3-splitting enzyme as the classical pathway.",
    claims: ["C-115", "C-117"],
    aliases: ["Mannose-binding lectin", "Mannan-binding lectin", "MBL"],
  },
  alternative: {
    title: "Alternative pathway",
    kind: "Process",
    description:
      "Even without antibody, spontaneous changes in C3 can start this pathway. It also amplifies all three pathways. A surface fragment called C3b can help form an enzyme that makes still more C3b.",
    claims: ["C-115", "C-118"],
    aliases: ["Alternative complement pathway", "Complement amplification"],
  },
  c3b: {
    title: "C3b and opsonisation",
    kind: "Process",
    description:
      "Splitting C3 releases C3a and produces C3b, which can stick to a bacterium. Coating a target to help a phagocyte recognise and take it up is called opsonisation.",
    claims: ["C-115", "C-119"],
    aliases: ["C3b", "C3a", "Opsonin", "Opsonization"],
  },
  c5a: {
    title: "C5a",
    kind: "Molecule",
    description:
      "As complement activation builds, enzyme complexes can split C5. The smaller piece, C5a, attracts and activates phagocytes such as neutrophils, contributing to local inflammation.",
    claims: ["C-120"],
    aliases: ["C5 convertase", "Anaphylatoxin"],
  },
  mac: {
    title: "Membrane attack complex",
    kind: "Complex",
    description:
      "When complement protein C5 splits, the fragment C5b starts assembling a pore with C6 through C9. This membrane attack complex can kill susceptible bacteria. A protective protein called CD59 limits pore formation on our own cells.",
    claims: ["C-120", "C-121", "C-122", "C-547"],
    aliases: ["MAC", "C5b-9"],
  },
  interferons: {
    title: "Type I interferons",
    kind: "Molecule",
    description:
      "A virus-infected cell can release signalling proteins such as interferon alpha or beta. These two type I interferons share a receptor and can alert both the infected cell itself and its neighbours.",
    claims: ["C-123", "C-124"],
    aliases: [
      "IFN-alpha",
      "IFN-beta",
      "IFN-α",
      "IFN-β",
      "IFNAR",
      "Type 1 interferon",
    ],
  },
  "antiviral-state": {
    title: "Antiviral state",
    kind: "Process",
    description:
      "After receiving an interferon signal, a cell can switch on genes that make it harder for viruses to multiply. In the airways, type III interferons also help turn on these defences through a different receptor.",
    claims: ["C-124"],
    aliases: [
      "Interferon-stimulated genes",
      "ISGs",
      "Type III interferons",
      "IFN-lambda",
    ],
  },
  nk: {
    title: "Natural killer cell",
    kind: "Cell",
    description:
      "A natural killer (NK) cell is an innate lymphocyte. When activating signals outweigh inhibitory signals, it can release granules that kill an infected or cancerous cell.",
    claims: ["C-125"],
    aliases: ["NK", "NK cell", "Natural killer lymphocyte"],
  },
  "missing-self": {
    title: "Missing self",
    kind: "Interaction",
    description:
      "Some receptors restrain a natural killer (NK) cell when they bind particular forms of the body’s own MHC I. If a target cell stops displaying one of those forms, the NK cell loses that inhibitory signal. Other signals still influence whether the NK cell kills the target.",
    claims: ["C-125", "C-126"],
    aliases: [
      "NK inhibition",
      "Missing-self recognition",
      "Inhibitory NK receptor",
    ],
  },
};

const janeway = "Janeway et al. · Immunobiology, 5th ed. (2001)";
const barriers = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27105/";
const induced = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27122/";
const complement = "https://www.ncbi.nlm.nih.gov/sites/books/NBK27100/";
const airway = {
  source: "Johnston et al. · Frontiers in Physiology (2021)",
  url: "https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2021.749077/full",
};
const cascade = {
  source: "Ekdahl et al. · Frontiers in Immunology (2018)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2018.02237/full",
};
const naturalKiller = {
  source: "Bessoles et al. · Frontiers in Immunology (2014)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2014.00349/full",
};

export const innateClaims: Record<string, Claim> = {
  "C-100": {
    source: janeway,
    url: barriers,
    locator: "§2-2, opening paragraphs on epithelial surfaces and junctions",
    text: "Closely joined epithelial cells help separate tissues from microbes at the skin, gut and respiratory surfaces.",
    limit:
      "These barriers differ in structure and can be breached, for instance by a wound.",
  },
  "C-101": {
    ...airway,
    locator:
      "Introduction, Barrier Properties of the Airway, paragraph on mucociliary clearance",
    text: "In the conducting airways, cilia propel mucus carrying inhaled material out of the lungs.",
    limit:
      "This account concerns ciliated airways. Mucus moves differently at other surfaces.",
  },
  "C-102": {
    source: janeway,
    url: barriers,
    locator: "§2-2, discussion of antimicrobial peptides before Figure 2.4",
    text: "Paneth cells in small intestinal crypts produce alpha-defensins. Membrane damage is one proposed way these peptides kill bacteria.",
    limit:
      "This example concerns a particular family of peptides. Other chemical defences work differently.",
  },
  "C-103": {
    source:
      "Khan et al. · Frontiers in Cellular and Infection Microbiology (2021)",
    url: "https://www.frontiersin.org/journals/cellular-and-infection-microbiology/articles/10.3389/fcimb.2021.716299/full",
    locator:
      "Introduction, paragraph on direct interactions, and Gut Microbiota in Diseases, discussion of competition",
    text: "Resident gut microbes can limit colonisation by competitors through nutrient use and occupation of suitable sites.",
    limit:
      "This review covers mammalian gut communities, including animal studies. The effect depends on the organisms and their environment.",
  },
  "C-104": {
    source: "Withers and Hepworth · Frontiers in Immunology (2017)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2017.01298/full",
    locator:
      "Background, first three paragraphs, and Lost in Translation, discussion of IL-22 and epithelial repair",
    text: "Intestinal ILC3s can respond rapidly to local cues and produce IL-22, a cytokine that supports the epithelial barrier.",
    limit:
      "The review includes mouse and human data. Sustained excess IL-22 can have harmful effects.",
  },
  "C-105": {
    source: "Fu and Harrison · Frontiers in Immunology (2021)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2021.662063/full",
    locator:
      "Toll-Like Receptors (TLRs) and CD14, Phagocytic targets and Figure 2",
    text: "The macrophage receptor TLR4 participates in recognition of LPS, a component of the outer membrane of many Gram-negative bacteria.",
    limit:
      "TLR4 works with other proteins. Recognition, uptake and cytokine release are distinct events.",
  },
  "C-106": {
    source: janeway,
    url: barriers,
    locator: "§2-3, Figure 2.5 and closing paragraphs on macrophage activation",
    text: "Tissue macrophages can ingest microbes and release signals that recruit other cells.",
    limit:
      "A macrophage may already be present when a microbe arrives. Its origin and activity depend on the tissue.",
  },
  "C-107": {
    source: janeway,
    url: induced,
    locator:
      "§2-19, opening definition, and §2-21, discussion of TNF-α and ICAM-1",
    text: "Cytokines are protein signals. Macrophage-derived TNF can increase the display of adhesion molecules such as ICAM-1 on vessel lining cells.",
    limit:
      "This describes a local action of TNF. Cytokine effects depend on the receiving cell and its receptors.",
  },
  "C-108": {
    source: janeway,
    url: barriers,
    locator: "§2-4, three types of change in local blood vessels",
    text: "Increased blood flow can cause warmth and redness. When vessels become more permeable, fluid and proteins enter tissue and can cause swelling.",
    limit:
      "The example is acute local inflammation. Tissue damage can also trigger it without infection.",
  },
  "C-109": {
    source: janeway,
    url: induced,
    locator:
      "§2-24, Figures 2.38–39 and following discussion of C-reactive protein",
    text: "During inflammation, IL-6 and other cytokines can change the proteins the liver releases. CRP levels can rise, and bound CRP can engage C1q to activate complement.",
    limit:
      "CRP recognises particular surface features. The response is broader than recognition of a single microbe.",
  },
  "C-110": {
    source: janeway,
    url: induced,
    locator:
      "§2-20, opening definition and two roles of chemokines in cell recruitment",
    text: "Chemokines are cytokines that can direct movement. Responsive cells can migrate up a chemokine gradient in tissue.",
    limit:
      "Only cells with suitable receptors can follow a given signal. Other attractants can also guide migration.",
  },
  "C-111": {
    source: "Kraus and Gruber · Frontiers in Immunology (2021)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2021.767175/full",
    locator: "§1, discussion of CXCL8 (IL-8), and §2, Figure 3 and legend",
    text: "Selectins support neutrophil rolling. Signals such as CXCL8 activate integrins for firm adhesion before the cell crosses the vessel lining and follows local cues.",
    limit:
      "This is a common sequence. Neutrophils can cross through a lining cell as well as between cells.",
  },
  "C-112": {
    source: janeway,
    url: barriers,
    locator:
      "§2-3, Figure 2.6 and respiratory burst, and §2-4, recruitment of neutrophils",
    text: "Neutrophils often reach infected tissue early and can generate reactive oxygen compounds to kill ingested microbes.",
    limit:
      "The mix of arriving cells varies. Neutrophils also have defences that do not depend on these compounds.",
  },
  "C-113": {
    source: "Medrano-Bosch et al. · Frontiers in Immunology (2023)",
    url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2023.1196033/full",
    locator:
      "§1, opening discussion of monocyte recruitment and macrophage origins",
    text: "Recruited blood monocytes can give rise to macrophages. Some resident macrophage populations originate before birth and maintain themselves by local division.",
    limit:
      "The review discusses mice and humans. The relative contribution of each source varies with tissue and inflammatory state.",
  },
  "C-114": {
    source: janeway,
    url: barriers,
    locator:
      "§2-3, two paragraphs after Figure 2.5 on phagosome formation and fusion",
    text: "During phagocytosis, the cell surrounds a target with its membrane. Fusion with lysosomes can deliver enzymes into the resulting compartment.",
    limit:
      "Engulfment does not guarantee that the cell will destroy the contents.",
  },
  "C-115": {
    ...cascade,
    locator:
      "The complement system, Activation of complement, Figure 1A and legend",
    text: "The classical, lectin and alternative pathways all form enzymes called C3 convertases. These split C3 into C3a and C3b.",
    limit:
      "These are three ways to activate the cascade. They can operate together and are subject to inhibitors.",
  },
  "C-116": {
    ...cascade,
    locator:
      "Activation of complement, paragraph after Figure 1 on C1q, IgM and IgG",
    text: "Antibodies such as IgM in complexes with antigen can engage C1q and initiate the classical pathway.",
    limit:
      "Antibodies are one trigger. Other molecules, including CRP, can also activate this pathway.",
  },
  "C-117": {
    source: janeway,
    url: complement,
    locator: "§2-7, recognition of sugar patterns and Figure 2.13",
    text: "Mannose-binding lectin can recognise an accessible arrangement of sugars and start a pathway that shares its C3 convertase with the classical pathway.",
    limit:
      "The arrangement of the sugars matters. A single sugar does not identify a microbe.",
  },
  "C-118": {
    ...cascade,
    locator:
      "Activation of complement, Figure 1A and paragraphs on alternative pathway activation and amplification",
    text: "Spontaneous C3 hydrolysis can initiate the alternative pathway. Surface C3b from any pathway can support formation of additional C3 convertases.",
    limit:
      "Regulators such as factor H help limit amplification. It does not proceed unchecked on every surface.",
  },
  "C-119": {
    ...cascade,
    locator:
      "Activation of complement, Figure 1A and paragraphs on C3b deposition and iC3b",
    text: "C3b can bind to a microbial surface and act as a tag. Its derivative iC3b can promote uptake via complement receptors on phagocytes.",
    limit:
      "Opsonisation aids recognition. Tagging a target does not by itself ensure ingestion.",
  },
  "C-120": {
    source: janeway,
    url: complement,
    locator:
      "§2-10, Figure 2.19, and §2-12, final paragraphs on neutrophils and monocytes",
    text: "C5 convertases split C5 into C5a and C5b. The small fragment C5a helps recruit and activate neutrophils and monocytes.",
    limit:
      "This describes local recruitment. C5a is one of several inflammatory signals.",
  },
  "C-121": {
    source: janeway,
    url: complement,
    locator: "§2-13, Figure 2.24, and §2-14, paragraph on CD59",
    text: "C5b initiates assembly of a membrane pore with C6, C7, C8 and C9. CD59 on host cells can inhibit pore formation.",
    limit:
      "CD59 acts late in the cascade. Other proteins regulate earlier steps.",
  },
  "C-122": {
    ...cascade,
    locator:
      "Activation of complement, paragraph on C5 cleavage and terminal C5b-9",
    text: "Insertion of the membrane attack complex can kill some Gram-negative bacteria.",
    limit:
      "Soluble C5b–9 can form in plasma without making a pore. Even membrane insertion need not cause lysis.",
  },
  "C-123": {
    source: janeway,
    url: induced,
    locator: "§2-25, discussion of receptor binding and Figure 2.40",
    text: "Cells infected by a virus can release interferons alpha and beta. Signals reach the producing cell as well as nearby cells.",
    limit:
      "Production varies with the cell and infection. Exposure to an interferon does not guarantee protection.",
  },
  "C-124": {
    ...airway,
    locator:
      "Type 1 Epithelial Immunity, Anti-infective and Maladaptive Type 1 Responses, first two paragraphs",
    text: "Type I interferons share a receptor. Type III interferons use a separate receptor prominent on epithelia. Both can induce genes that restrict viral replication.",
    limit:
      "This example focuses on airway epithelium. The distribution of interferon receptors varies by tissue.",
  },
  "C-125": {
    ...naturalKiller,
    locator:
      "Development and Function of Conventional NK Cells, final paragraph on granule release and target cell death",
    text: "Conventional NK cells integrate activating and inhibitory signals. They can release granules that cause an infected or transformed cell to die.",
    limit:
      "NK cells vary in their receptors and responsiveness. They can also release cytokines.",
  },
  "C-126": {
    ...naturalKiller,
    locator:
      "Development and Function of Conventional NK Cells, discussion of inhibitory receptors, and NK Cell Education, opening paragraph",
    text: "Some inhibitory NK receptors bind self MHC class I. Loss of that interaction can permit a response to a target cell.",
    limit:
      "The review draws on human and mouse studies. The receptors differ between species, and NK cell education also affects responsiveness.",
  },
};

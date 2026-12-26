import type { Claim, Entry, StudyRoute } from "./model.ts";

export const regulationRoutes: StudyRoute[] = [
  {
    id: "tolerance",
    title: "Self-tolerance",
    question: "What keeps lymphocytes from attacking our own tissues?",
    topics: [
      "central-tolerance",
      "receptor-editing",
      "peripheral-tolerance",
      "treg",
      "autoimmunity",
    ],
    quiz: {
      prompt: "Which example changes what an immature B cell recognises?",
      options: [
        "Suppression by a regulatory T cell",
        "Deletion of a thymocyte",
        "Receptor editing",
      ],
      answer: 2,
      topic: "receptor-editing",
      hints: [
        "A regulatory T cell can restrain a response. What would change the target that the B-cell receptor binds?",
        "Deletion removes a developing T cell. Which mechanism leaves the B cell with a different specificity?",
        null,
      ],
      summary:
        "Self-reactive cells can be removed or restrained. In a mouse model, some immature B cells changed specificity by rearranging receptor genes again.",
      feedbackClaims: ["C-300", "C-303"],
      next: "transplantation",
    },
  },
  {
    id: "resolution",
    title: "Resolving inflammation",
    question: "What happens to neutrophils as inflammation subsides?",
    topics: [
      "inflammation-resolution",
      "neutrophil-apoptosis",
      "efferocytosis",
      "repair",
    ],
    quiz: {
      prompt: "Which event is an example of efferocytosis?",
      options: [
        "A macrophage engulfs a dying neutrophil.",
        "A neutrophil enters inflamed tissue.",
        "A macrophage releases a cytokine.",
      ],
      answer: 0,
      topic: "efferocytosis",
      hints: [
        null,
        "Entry brings a neutrophil to the site. What happens to a dying neutrophil as inflammation subsides?",
        "A macrophage can release signals after clearance. Which choice describes the act of clearing a dying cell?",
      ],
      summary:
        "Apoptosis helps macrophages recognise neutrophils for clearance. After engulfing them, macrophages can increase the signals that dampen inflammation.",
      feedbackClaims: ["C-306", "C-308"],
      next: "development",
    },
  },
  {
    id: "hypersensitivity",
    title: "Hypersensitivity",
    question:
      "How do the four classic types of harmful immune reaction differ?",
    topics: [
      "immediate-allergy",
      "mast-cell",
      "eosinophil",
      "type-ii",
      "type-iii",
      "type-iv",
    ],
    quiz: {
      prompt: "Which mechanism explains a type III reaction?",
      options: [
        "IgE triggers mast cells.",
        "Deposited immune complexes cause inflammation.",
        "T cells directly injure tissue.",
      ],
      answer: 1,
      topic: "type-iii",
      hints: [
        "IgE triggering mast cells is a type I mechanism. What can accumulate in tissue in a type III reaction?",
        null,
        "Direct injury by T cells fits type IV. What can trigger type III inflammation after settling in tissue?",
      ],
      summary:
        "Compare the triggers. Type I involves IgE, cytotoxic type II involves antibodies on cells, type III involves deposited complexes and type IV involves T cells.",
      feedbackClaims: ["C-309", "C-312", "C-314"],
      next: "innate-signals",
    },
  },
  {
    id: "immunodeficiency",
    title: "Immunodeficiency",
    question:
      "How can a shortage of working T cells also weaken antibody responses?",
    topics: [
      "inborn-errors",
      "complement-deficiency",
      "antibody-deficiency",
      "scid",
      "secondary-deficiency",
    ],
    quiz: {
      prompt:
        "Why can antibody responses suffer even when B cells are present in SCID?",
      options: [
        "B cells depend on mast cells for all antibody production.",
        "Antibodies are made exclusively by T cells.",
        "B cells can lack help from functional T cells.",
      ],
      answer: 2,
      topic: "scid",
      hints: [
        "Think about the missing cell population in severe combined immunodeficiency. Which cells normally help B cells respond?",
        "Defects in B cells can reduce antibody production. What support might those cells lack in severe combined immunodeficiency?",
        null,
      ],
      summary:
        "Counting B cells tells only part of the story. Their function can suffer when severe T-cell defects disrupt cooperation.",
      feedbackClaims: ["C-316"],
      next: "helpers",
    },
  },
  {
    id: "transplantation",
    title: "Transplant rejection",
    question: "How can a recipient’s immune system recognise a donated organ?",
    topics: [
      "allograft",
      "direct-recognition",
      "indirect-recognition",
      "hyperacute-rejection",
      "gvhd",
    ],
    quiz: {
      prompt: "Which interaction illustrates indirect allorecognition?",
      options: [
        "A recipient T cell sees a donor peptide on recipient MHC.",
        "A recipient T cell sees intact donor MHC on a donor cell.",
        "An antibody binds a graft blood vessel.",
      ],
      answer: 0,
      topic: "indirect-recognition",
      hints: [
        null,
        "Seeing donor MHC on a donor cell is direct recognition. Whose cell displays the peptide in the indirect pathway?",
        "An antibody binding a graft vessel can trigger hyperacute rejection. Which choice describes presentation to a T cell?",
      ],
      summary:
        "Recipient T cells can recognise donor MHC on a donor cell or a donor-derived peptide displayed on the recipient’s own MHC.",
      feedbackClaims: ["C-320", "C-322"],
      next: "unconventional",
    },
  },
  {
    id: "tumour-immunity",
    title: "Tumour immunity",
    question: "How can a tumour escape an immune response?",
    topics: [
      "immune-surveillance",
      "tumour-antigen",
      "immune-evasion",
      "pd-l1",
    ],
    quiz: {
      prompt:
        "What can happen when PD-L1 on a tumour cell binds PD-1 on a T cell?",
      options: [
        "The tumour cell starts making antibodies.",
        "The T cell becomes less likely to kill that cell.",
        "The T cell edits its receptor.",
      ],
      answer: 1,
      topic: "pd-l1",
      hints: [
        "Follow the signal to the cell bearing PD-1. What effect might it have on that cell’s ability to attack?",
        null,
        "The interaction changes how the T cell responds to a target. Which choice describes a change in killing activity?",
      ],
      summary:
        "Tumours can evade detection or hinder an immune response. Engaging PD-1 can inhibit a T cell even when the target is present.",
      feedbackClaims: ["C-325"],
      next: "antibody-partners",
    },
  },
];

export const regulationEntries: Record<string, Entry> = {
  "central-tolerance": {
    title: "Central tolerance",
    kind: "Process",
    description:
      "One example is negative selection in the thymus. Developing T cells encounter the body’s own antigens there. A cell that binds too strongly can die by programmed cell death.",
    claims: ["C-300"],
    aliases: ["Thymic deletion", "Negative selection", "Self-tolerance"],
  },
  "receptor-editing": {
    title: "Receptor editing",
    kind: "Process",
    description:
      "An immature B cell that recognises a self antigen can change what its receptor binds. In a mouse study, cells in the bone marrow rearranged genes for part of the receptor called the light chain.",
    claims: ["C-301"],
    aliases: ["B-cell receptor editing", "Light chain editing"],
  },
  "peripheral-tolerance": {
    title: "Peripheral tolerance",
    kind: "Process",
    description:
      "One example is T-cell anergy. Outside the thymus, a naïve T cell can recognise a self antigen without receiving the additional signals needed for activation. It may then respond poorly when it meets that antigen again.",
    claims: ["C-302"],
    aliases: ["T-cell anergy", "Anergy"],
  },
  treg: {
    title: "Regulatory T cell",
    kind: "Cell",
    description:
      "Regulatory T cells can suppress other immune cells, helping to prevent damage to the body’s own tissues. The protein FOXP3 helps a group of these cells develop and maintain this function.",
    claims: ["C-303"],
    aliases: ["Treg", "Tregs", "FOXP3"],
  },
  autoimmunity: {
    title: "Autoimmunity",
    kind: "Process",
    description:
      "An immune response against the body’s own tissues can cause disease. In type 1 diabetes, T cells help destroy the beta cells in the pancreas that make insulin.",
    claims: ["C-304"],
    aliases: ["Autoimmune disease", "Type 1 diabetes", "T1D", "Beta cells"],
  },
  "inflammation-resolution": {
    title: "Resolution of inflammation",
    kind: "Process",
    description:
      "Immune cells can actively limit further inflammation. For example, neutrophils can shift towards making lipid signals called lipoxins that reduce the arrival of more neutrophils.",
    claims: ["C-305"],
    aliases: ["Lipoxins", "Resolving inflammation"],
  },
  "neutrophil-apoptosis": {
    title: "Neutrophil apoptosis",
    kind: "Process",
    description:
      "A neutrophil can undergo apoptosis, a form of programmed cell death. This limits its ability to sustain inflammation and helps macrophages recognise the dying cell.",
    claims: ["C-306"],
    aliases: ["Neutrophil death"],
  },
  efferocytosis: {
    title: "Efferocytosis",
    kind: "Interaction",
    description:
      "A macrophage engulfs a dying neutrophil. This clearance of dying cells is called efferocytosis. Removing the cell before it breaks apart helps limit inflammation.",
    claims: ["C-307"],
    aliases: ["Apoptotic cell clearance"],
  },
  repair: {
    title: "Macrophages in repair",
    kind: "Process",
    description:
      "After clearing dying cells, macrophages can release more signals such as interleukin-10 (IL-10) that dampen inflammation. This helps the tissue return towards its usual state.",
    claims: ["C-308"],
    aliases: ["Tissue repair", "IL-10", "Interleukin-10"],
  },
  "immediate-allergy": {
    title: "Type I hypersensitivity",
    kind: "Interaction",
    description:
      "In a type I allergic reaction, an allergen can link neighbouring IgE antibodies already attached to a mast cell or basophil. This can trigger the rapid release of substances that cause swelling or narrow the airways.",
    claims: ["C-309", "C-220", "C-310"],
    aliases: [
      "Immediate hypersensitivity",
      "Allergy",
      "Allergen",
      "Type 1 hypersensitivity",
    ],
  },
  "mast-cell": {
    title: "Mast cell",
    kind: "Cell",
    description:
      "Mast cells in tissues such as skin store histamine in tiny packets called granules. When released, histamine can make small blood vessels more permeable, allowing fluid to collect in the tissue.",
    claims: ["C-310"],
    aliases: ["Histamine", "Degranulation"],
  },
  eosinophil: {
    title: "Eosinophil",
    kind: "Cell",
    description:
      "Eosinophils can move from blood into inflamed tissue. The proteins they release can help defend against parasitic worms but can also damage tissue during allergic inflammation.",
    claims: ["C-311"],
    aliases: ["Eosinophilic granulocyte"],
  },
  "type-ii": {
    title: "Type II hypersensitivity",
    kind: "Interaction",
    description:
      "In one form of type II reaction, antibodies bind targets on a cell’s surface. This can activate complement or recruit immune cells that damage the marked cell.",
    claims: ["C-312"],
    aliases: ["Type 2 hypersensitivity", "Antibody-mediated hypersensitivity"],
  },
  "type-iii": {
    title: "Type III hypersensitivity",
    kind: "Interaction",
    description:
      "Antibodies bound to antigens can form circulating clusters called immune complexes. When these collect in tissues or vessel walls, they can activate complement and cause inflammation.",
    claims: ["C-313"],
    aliases: ["Type 3 hypersensitivity", "Immune complex disease"],
  },
  "type-iv": {
    title: "Type IV hypersensitivity",
    kind: "Interaction",
    description:
      "T cells drive this delayed reaction. They may kill cells directly or release signals that activate other cells. Allergic contact dermatitis after exposure to nickel is one example.",
    claims: ["C-314"],
    aliases: [
      "Type 4 hypersensitivity",
      "Delayed hypersensitivity",
      "Contact dermatitis",
      "Nickel allergy",
    ],
  },
  "inborn-errors": {
    title: "Inborn errors of immunity",
    kind: "Concept",
    description:
      "Genetic changes can disrupt a particular part of immune defence. For example, some people have phagocytes that struggle to destroy microbes, leaving them more vulnerable to certain bacterial and fungal infections.",
    claims: ["C-315"],
    aliases: ["Primary immunodeficiency", "Phagocyte disorders"],
  },
  "complement-deficiency": {
    title: "Complement deficiency",
    kind: "Concept",
    description:
      "Different complement proteins protect us in different ways. A shortage of certain proteins can hinder the removal of antibody–antigen complexes. A lack of others, such as C6, can increase the risk of repeated meningococcal infections.",
    claims: ["C-327"],
    aliases: ["Complement defects", "C6 deficiency"],
  },
  "antibody-deficiency": {
    title: "Antibody deficiency",
    kind: "Concept",
    description:
      "A genetic change affecting B cells can reduce antibody production. With fewer antibodies to mark microbes for removal, a person can become more vulnerable to repeated bacterial infections.",
    claims: ["C-316"],
    aliases: ["Humoral immunodeficiency", "B-cell deficiency"],
  },
  scid: {
    title: "Severe combined immunodeficiency",
    kind: "Concept",
    description:
      "In severe combined immunodeficiency (SCID), working T cells are scarce or absent. Even when B cells are present, they can lack the T-cell help needed for many antibody responses.",
    claims: ["C-317"],
    aliases: ["SCID", "Combined immunodeficiency"],
  },
  "secondary-deficiency": {
    title: "Secondary immunodeficiency",
    kind: "Concept",
    description:
      "Immune defences can weaken because of another condition. For example, untreated HIV infection can deplete CD4 T cells and leave the body less able to control other infections.",
    claims: ["C-318"],
    aliases: ["Acquired immunodeficiency", "HIV", "AIDS"],
  },
  allograft: {
    title: "Allograft",
    kind: "Concept",
    description:
      "An allograft comes from another, genetically different member of the same species. In people, differences in cell-surface proteins called HLA can prompt the recipient’s immune system to attack the transplant.",
    claims: ["C-319"],
    aliases: ["Transplantation", "Graft rejection", "Organ transplant"],
  },
  "direct-recognition": {
    title: "Direct allorecognition",
    kind: "Interaction",
    description:
      "A donor dendritic cell displays a peptide on its own MHC molecule. A recipient T cell can recognise the peptide and donor MHC together, directly on the donor cell.",
    claims: ["C-320"],
    aliases: ["Direct graft recognition"],
  },
  "indirect-recognition": {
    title: "Indirect allorecognition",
    kind: "Interaction",
    description:
      "An antigen-presenting cell from the recipient can break down a donor protein, such as a donor MHC molecule. It displays a peptide from that protein on its own MHC for a recipient T cell to recognise.",
    claims: ["C-321"],
    aliases: ["Indirect graft recognition"],
  },
  "hyperacute-rejection": {
    title: "Hyperacute rejection",
    kind: "Process",
    description:
      "The recipient may already have antibodies that bind cells lining the donor organ’s blood vessels. Within minutes to hours, clots can obstruct blood flow to the graft.",
    claims: ["C-322"],
    aliases: ["Pre-existing donor-specific antibodies"],
  },
  gvhd: {
    title: "Graft-versus-host disease",
    kind: "Process",
    description:
      "The direction of attack can reverse. After a blood stem cell transplant, immune cells that came with the graft can attack healthy tissues of the recipient.",
    claims: ["C-328"],
    aliases: ["GVHD", "Graft versus host reaction"],
  },
  "immune-surveillance": {
    title: "Immune surveillance",
    kind: "Process",
    description:
      "The immune system can detect and destroy abnormal cells. Lymphocytes in and around a tumour can be evidence of an immune response even while the tumour continues to grow.",
    claims: ["C-323", "C-325"],
    aliases: [
      "Cancer immunosurveillance",
      "Tumour-infiltrating lymphocytes",
      "TILs",
    ],
  },
  "tumour-antigen": {
    title: "Tumour neoantigen",
    kind: "Molecule",
    description:
      "A mutation in a tumour cell can change a protein and create a new target for immune recognition. This new target is called a neoantigen.",
    claims: ["C-324"],
    aliases: ["Cancer neoantigen", "Tumour antigen", "Tumor antigen"],
  },
  "immune-evasion": {
    title: "Tumour immune evasion",
    kind: "Process",
    description:
      "Some changes in tumour cells make them harder for immune cells to detect. Others allow a tumour to inhibit immune responses by changing the behaviour of nearby cells.",
    claims: ["C-325"],
    aliases: ["Cancer immune escape", "Tumor immune evasion"],
  },
  "pd-l1": {
    title: "PD-1 and PD-L1",
    kind: "Interaction",
    description:
      "PD-L1 on a tumour cell can bind the receptor PD-1 on a T cell. The resulting signal can make the T cell less likely to kill that tumour cell. Some healthy cells also carry PD-L1.",
    claims: ["C-326"],
    aliases: [
      "PD-1",
      "PD-L1",
      "Immune checkpoint",
      "Programmed death ligand 1",
    ],
  },
};

const resolution = {
  source: "Carnevale et al. · Frontiers in Immunology (2023)",
  url: "https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2023.1180810/full",
};

const allergy = {
  source:
    "Fernandez · MSD Manual Professional, Overview of Allergic and Atopic Disorders",
  url: "https://www.msdmanuals.com/professional/immunology-allergic-disorders/allergic-autoimmune-and-other-hypersensitivity-disorders/overview-of-allergic-and-atopic-disorders",
};

const deficiency = {
  source: "British Society for Immunology · Immunodeficiency (2017)",
  url: "https://www.immunology.org/policy-and-public-affairs/briefings-and-position-statements/immunodeficiency",
};

const transplant = {
  source: "British Society for Immunology · Transplant Immunology",
  url: "https://www.immunology.org/policy-and-public-affairs/briefings-and-position-statements/transplant-immunology",
};

const allorecognition = {
  source: "Jervis · British Society for Immunology",
  url: "https://www.immunology.org/public-information/bitesized-immunology/organs-tissues/transplant-rejection-t-helper-cell-paradigm",
};

const cancer = {
  source: "National Cancer Institute · Immunotherapy for Cancer",
  url: "https://www.cancer.gov/about-cancer/treatment/types/immunotherapy",
};

export const regulationClaims: Record<string, Claim> = {
  "C-300": {
    text: "Strong recognition of self antigens in the thymus can trigger the death of developing T cells.",
    source: "Shah · British Society for Immunology",
    url: "https://www.immunology.org/public-information/bitesized-immunology/immune-development/t-cell-development-thymus",
    locator:
      "T-cell development in thymus, final paragraph on negative selection",
    limit:
      "This account follows conventional αβ T cells and uses a mouse illustration. Strong binding does not invariably lead to deletion.",
  },
  "C-301": {
    text: "In a mouse model, immature B cells that bound self proteins in bone marrow altered receptor specificity through further light chain gene rearrangement.",
    source: "Tiegs et al. · Journal of Experimental Medicine (1993)",
    url: "https://pubmed.ncbi.nlm.nih.gov/8459201/",
    locator: "Abstract, sentences on immature B cells and light chain assembly",
    limit:
      "Only the abstract was used. This experiment used transgenic mice and does not measure the frequency of editing in people.",
  },
  "C-302": {
    text: "A naïve T cell that encounters antigen without co-stimulation can enter anergy and respond poorly to further stimulation by that antigen.",
    source: "Janeway et al. · Immunobiology, 5th ed. (2001)",
    url: "https://www.ncbi.nlm.nih.gov/sites/books/NBK27118/",
    locator: "§8-11, opening paragraphs and Figure 8.21",
    limit:
      "This model draws on cell culture experiments. Peripheral T cells can also undergo deletion.",
  },
  "C-303": {
    text: "Regulatory T cells limit responses to self antigens. FOXP3 is important for the development and suppressive activity of thymus-derived regulatory T cells.",
    source: "Moncrieffe · British Society for Immunology",
    url: "https://www.immunology.org/public-information/bitesized-immunology/cells/regulatory-t-cells-tregs",
    locator: "Regulatory T Cells (Tregs), opening and FoxP3 paragraphs",
    limit:
      "The example focuses on FOXP3-expressing CD4 cells. Regulatory activity occurs in other populations too.",
  },
  "C-304": {
    text: "In autoimmune type 1 diabetes, T cells contribute to the loss of insulin-producing pancreatic beta cells.",
    source: "Arif · British Society for Immunology",
    url: "https://www.immunology.org/public-information/bitesized-immunology/immune-dysfunction/type-1-diabetes",
    locator:
      "Type 1 Diabetes, opening paragraph and discussion of human islet inflammation",
    limit:
      "Macrophages and B cells are also found in affected human islets. This example does not identify a single trigger.",
  },
  "C-305": {
    ...resolution,
    text: "A shift in neutrophil lipid production towards lipoxins can reduce recruitment of additional neutrophils.",
    locator:
      "Neutrophils in the resolution of inflammation and tissue repair, paragraph on lipid mediator class switching",
    limit:
      "This is one mechanism reviewed across experimental systems. It can begin early in inflammation.",
  },
  "C-306": {
    text: "Apoptosis limits the inflammatory activity of neutrophils and promotes their recognition by macrophages.",
    source: "Savill · Journal of Leukocyte Biology (1997)",
    url: "https://pubmed.ncbi.nlm.nih.gov/9103222/",
    locator: "Review abstract, first two sentences",
    limit:
      "Only the abstract was used. It describes one way of removing neutrophils during acute inflammation.",
  },
  "C-307": {
    ...resolution,
    text: "Macrophages that engulf apoptotic neutrophils can prevent the dying cells from rupturing and sustaining inflammation.",
    locator:
      "Neutrophils in the resolution of inflammation and tissue repair, opening paragraph on secondary necrosis",
    limit:
      "The example concerns clearance of apoptotic neutrophils. Macrophages can also engulf other dying cells.",
  },
  "C-308": {
    ...resolution,
    text: "After engulfing apoptotic cells, macrophages can increase their production of anti-inflammatory signals including IL-10.",
    locator:
      "Neutrophils in the resolution of inflammation and tissue repair, discussion of cytokines after efferocytosis",
    limit:
      "This is one contribution to resolution. A change in cytokine levels alone cannot establish that tissue has healed.",
  },
  "C-309": {
    ...allergy,
    text: "In classic type I reactions, an allergen engages IgE on mast cells or basophils, prompting rapid release of inflammatory mediators.",
    locator:
      "Classification of Hypersensitivity Reactions, introduction and Type I, first two paragraphs",
    limit:
      "The four classic types describe mechanisms. A single disorder can involve several types.",
  },
  "C-310": {
    ...allergy,
    text: "Histamine from granules in tissue mast cells can increase capillary permeability and cause airway smooth muscle to contract.",
    locator:
      "Pathophysiology, opening two paragraphs and list of histamine effects",
    limit:
      "Mast cells release other mediators too. Some triggers of histamine release act independently of IgE.",
  },
  "C-311": {
    text: "Eosinophils enter inflamed tissues from the blood. Their toxic proteins can act against parasites and harm tissue in allergic disease.",
    source: "Buckland · British Society for Immunology",
    url: "https://www.immunology.org/public-information/bitesized-immunology/cells/eosinophils",
    locator:
      "Eosinophils, opening paragraph and two paragraphs following Figure 1",
    limit:
      "The effects depend on the setting. Finding eosinophils alone does not establish an allergy.",
  },
  "C-312": {
    ...allergy,
    text: "In a cytotoxic type II reaction, surface-bound antibodies can activate complement or immune cells that injure the target cell.",
    locator:
      "Classification of Hypersensitivity Reactions, Type II, opening paragraph",
    limit:
      "This example covers cell injury. Antibodies binding a cell surface need not destroy the cell.",
  },
  "C-313": {
    ...allergy,
    text: "Deposits of antigen–antibody complexes can trigger type III inflammation through complement or activation of immune cells.",
    locator:
      "Classification of Hypersensitivity Reactions, Type III, opening paragraph",
    limit:
      "This example follows circulating complexes that deposit in tissues. Complex formation alone need not cause disease.",
  },
  "C-314": {
    ...allergy,
    text: "In type IV reactions, T cells can injure tissue directly or activate other cells through cytokines. Nickel can trigger allergic contact dermatitis.",
    locator:
      "Classification, Type IV, discussion of T-cell effects, and Etiology, Allergens, final paragraph",
    limit:
      "This example concerns allergic contact dermatitis. An irritant can also cause dermatitis by a different mechanism.",
  },
  "C-315": {
    ...deficiency,
    text: "Genetic defects can impair the ability of phagocytes to clear microbes and increase susceptibility to particular bacterial and fungal infections.",
    locator: "Primary immunodeficiency, examples, Phagocyte disorders",
    limit:
      "This example covers one group of inborn errors. Other genetic changes affect different immune functions.",
  },
  "C-316": {
    ...deficiency,
    text: "Defects in B cells can reduce production of antibodies that mark microbes for clearance and increase the risk of recurrent bacterial infections.",
    locator: "Primary immunodeficiency, examples, B cell immunodeficiencies",
    limit:
      "This is one cause of antibody deficiency. Infection history alone cannot identify the cause.",
  },
  "C-317": {
    ...deficiency,
    text: "Severe T-cell defects can compromise B-cell function. In SCID, T cells may be absent while B-cell numbers vary.",
    locator:
      "Primary immunodeficiency, examples, T cell immunodeficiencies and Severe combined immune deficiencies",
    limit:
      "SCID comprises several genetic disorders. Some also directly impair B-cell development.",
  },
  "C-318": {
    ...deficiency,
    text: "HIV can progressively reduce CD4 T-cell numbers and weaken protection against infection.",
    locator:
      "Secondary immunodeficiency, opening paragraph and Chronic infections example",
    limit:
      "This describes a possible course without treatment. Secondary immunodeficiency can also result from malnutrition or medicines.",
  },
  "C-319": {
    ...transplant,
    text: "An organ from a genetically different donor of the same species is an allograft. Differences in human leukocyte antigens (HLA) can trigger rejection.",
    locator:
      "Types of transplantation, Allograft entry, and Mechanism of rejection, first paragraph",
    limit:
      "The focus here is a human organ transplant. Proteins other than HLA can also trigger a response.",
  },
  "C-320": {
    ...allorecognition,
    text: "Recipient T cells can recognise peptide bound to donor MHC on a dendritic cell from the graft.",
    locator: "Paragraph following Figure 1, direct pathway, and Figure 2",
    limit:
      "This is a classic direct interaction. Intact donor MHC can also transfer to recipient cells.",
  },
  "C-321": {
    ...allorecognition,
    text: "A recipient antigen-presenting cell can display peptides from donor MHC on its own MHC to recipient T cells.",
    locator: "Paragraph following Figure 1, indirect pathway, and Figure 2",
    limit:
      "Donor MHC is one possible source of peptides. The pathways need not follow a fixed timetable.",
  },
  "C-322": {
    ...transplant,
    text: "Pre-existing antibodies against the donor can bind vessels in the transplanted organ and trigger clotting within minutes or hours.",
    locator:
      "Clinical stages of rejection, Hyperacute rejection, both paragraphs",
    limit:
      "This rapid mechanism concerns a graft with a blood supply. Rejection can also develop much later.",
  },
  "C-323": {
    ...cancer,
    text: "The immune system can destroy abnormal cells. Lymphocytes found in or near a tumour can indicate a response to it.",
    locator: "How does immunotherapy work against cancer?, first paragraph",
    limit:
      "The presence of lymphocytes does not prove that the response will eliminate a tumour.",
  },
  "C-324": {
    text: "Some tumour mutations give rise to new protein targets that can elicit an immune response.",
    source: "National Cancer Institute · Dictionary of Cancer Terms",
    url: "https://www.cancer.gov/publications/dictionaries/cancer-terms/def/neoantigen",
    locator: "Neoantigen, first two sentences",
    limit:
      "This example concerns mutation-derived antigens. A mutation need not produce a target that immune cells recognise.",
  },
  "C-325": {
    ...cancer,
    text: "Genetic changes can hinder immune detection of cancer cells. Tumours can also alter nearby cells in ways that impair immune responses.",
    locator:
      "How does immunotherapy work against cancer?, list of ways cancer cells avoid destruction",
    limit:
      "These examples can coexist. They do not predict how any individual tumour will behave.",
  },
  "C-326": {
    text: "Binding between PD-L1 and PD-1 on a T cell can inhibit killing of the cell bearing PD-L1.",
    source: "National Cancer Institute · Dictionary of Cancer Terms",
    url: "https://www.cancer.gov/publications/dictionaries/cancer-terms/def/pd-l1",
    locator: "PD-L1, opening three sentences",
    limit:
      "Some healthy cells express PD-L1 too. This interaction is one of several ways immune responses are regulated.",
  },
  "C-327": {
    text: "Some complement deficiencies impair immune complex clearance. Defects in terminal components such as C6 increase susceptibility to recurrent meningococcal infection.",
    source: "MSD Manual Professional · Overview of Immunodeficiency Disorders",
    url: "https://www.msdmanuals.com/professional/immunology-allergic-disorders/immunodeficiency-disorders/overview-of-immunodeficiency-disorders",
    locator:
      "Complement deficiencies, opening paragraphs and table row for C5 through C9",
    limit:
      "These examples concern different defects. A single deficiency need not have both effects.",
  },
  "C-328": {
    ...transplant,
    text: "Immune cells in a graft can attack the recipient’s tissues, a particular risk of blood stem cell transplantation.",
    locator:
      "Mechanism of rejection, paragraph on the graft versus host reaction",
    limit:
      "Here the attacking cells come from the donor. In organ rejection the recipient’s cells attack the graft.",
  },
};

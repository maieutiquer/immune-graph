# @repo/knowledge-base

The [model](./src/model.ts), [content](./src/content.ts) and [structural checks](./src/validate.ts) live together so editors can review a claim without loading the web app. Only the data and types are exported to the app. Run `pnpm --filter @repo/knowledge-base test` from the root to check references, aliases and source metadata.

## Reading guide

Each module contains the topics, questions and evidence for its journeys. Open **View evidence** on a topic for a link to the source, the section or figure to read and the limits on interpreting it. The readings below are starting points. The claim records in each module provide the full references.

| Module | Topics | Selected readings |
| --- | --- | --- |
| [Foundations](./src/foundations.ts) | Innate and adaptive responses, blood cell formation, receptor diversity, clonal selection, lymphoid organs and circulation | [British Society for Immunology overview](https://www.immunology.org/public-information/bitesized-immunology/special-topics/what-immunology), [Janeway on lymphocyte development](https://www.ncbi.nlm.nih.gov/sites/books/NBK27123/), [lymph node structure](https://www.immunology.org/public-information/bitesized-immunology/organs-tissues/lymph-node) |
| [Innate defence](./src/innate.ts) | Barriers, microbiota, inflammation, recruitment, phagocytosis, complement, interferons and natural killer cells | [Airway barriers](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2021.749077/full), [complement](https://www.ncbi.nlm.nih.gov/sites/books/NBK27100/), [NK cells and self-MHC](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2014.00349/full) |
| [Linked recognition](./src/content.ts) | One illustrated example of a B cell and helper T cell responding to a protein in a lymph node | [B-cell activation](https://www.ncbi.nlm.nih.gov/sites/books/NBK27142/), [mouse lymph node imaging](https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.0030150) |
| [Adaptive immunity](./src/adaptive.ts) | Antigen presentation, cytotoxicity, helper subsets, B-cell differentiation, antibody classes, memory and vaccination | [Cross-presentation](https://pmc.ncbi.nlm.nih.gov/articles/PMC10023513/), [timing of class switching](https://pubmed.ncbi.nlm.nih.gov/31375460/), [WHO on vaccines](https://www.who.int/news-room/feature-stories/detail/how-do-vaccines-work) |
| [Innate cells](./src/sentinels.ts) | Dendritic cell subsets, Langerhans cells, ILC1, ILC2 and basophils | [Dendritic cells](https://pmc.ncbi.nlm.nih.gov/articles/PMC10510335/), [basophils](https://www.immunology.org/public-information/bitesized-immunology/cells/basophils), [ILC2 interactions](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2017.01422/full) |
| [T-cell development and recognition](./src/lymphocytes.ts) | Thymic selection, MAIT cells, invariant NKT cells and gamma delta T cells | [Thymocyte migration](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2015.00398/full), [unconventional T cells](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2018.01478/full) |
| [Gut and germinal centres](./src/follicles.ts) | Intestinal sampling, IgA transport, follicular dendritic cells and competition for T-cell help | [IgA transport](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2019.00553/full), [germinal centre selection](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2021.661678/full) |
| [Antibody partners and complement control](./src/effectors.ts) | Fc receptors on phagocytes and NK cells, C3 convertases and host protection | [IgG structure](https://www.ncbi.nlm.nih.gov/sites/books/NBK27144/), [Fc receptors](https://www.ncbi.nlm.nih.gov/sites/books/NBK27171/), [CD59 structures](https://pmc.ncbi.nlm.nih.gov/articles/PMC9935631/) |
| [Regulation and disease](./src/regulation.ts) | Tolerance, autoimmunity, resolution, hypersensitivity, immunodeficiency, transplantation and tumour immunity | [Regulatory T cells](https://www.immunology.org/public-information/bitesized-immunology/cells/regulatory-t-cells-tregs), [transplant immunology](https://www.immunology.org/policy-and-public-affairs/briefings-and-position-statements/transplant-immunology), [NCI on tumour immunity](https://www.cancer.gov/about-cancer/treatment/types/immunotherapy) |

The atlas introduces selected mechanisms in human and mammalian immunology. It omits many subtypes, signalling pathways and clinical variants. Related topics suggest further reading. The steps group concepts for learning and can describe alternatives or parallel processes. For example, the three complement pathways are different ways to initiate a response.

## Reading the diagrams

- [Network](./src/network.ts) records a phrase and supporting claims for each directed connection. The overview shows adjacency. Read the arrow and its label together in a close-up. Relationships include comparisons and examples as well as causal steps. Distance in the graph has no biological meaning.
- [Anatomy](./src/sites.ts) groups topics at landmarks in representative settings. A marker can locate an example of a wider process. It does not imply that every associated topic occurs simultaneously or exclusively there. Compare the [lymph node](https://www.immunology.org/public-information/bitesized-immunology/organs-tissues/lymph-node) with the [thymus](https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2015.00398/full).
- [Mechanism](./src/mechanisms.ts) pairs each topic with a highlighted actor. Dotted dividers separate examples, plus signs group inputs and arrows indicate possible transitions. Animation timing, colours and relative sizes are illustrative. For real blood cell morphology see the [University of Leeds histology guide](https://histology.leeds.ac.uk/home/blood/blood_wbc/).

The [diagram tests](./tests/diagrams.test.ts) check topic coverage, graph connectivity and references across all three views. Review new links and artwork alongside the passage, locator and scope in the corresponding claim records.

## Scientific review

Independent scientific review is pending. Structural checks validate links between records. A reviewer must judge whether the source supports what a learner sees.

1. Keep concept and claim IDs stable. When adding a statement, identify all depictions that depend on it, including arrows, location, sequence, quiz feedback and accessible descriptions.
2. Read the supporting passage. Record the source, HTTPS link, exact section or figure, biological context and limits. Declare abstract-only access. A study of isolated cells cannot establish where an event occurs in tissue.
3. Check species, cell state and experimental model. Qualify or defer disputed claims. Retain the distinction between what can occur and what always occurs.
4. Have an independent reviewer compare the rendered views and text with the sources. Record the reviewer, date, revision and unresolved issues in the change record. Recheck affected views whenever a claim changes. Reserve expert review labels for work actually reviewed by a qualified expert.

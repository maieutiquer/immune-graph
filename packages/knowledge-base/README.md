# @repo/knowledge-base

The [model](./src/model.ts), [content](./src/content.ts) and [structural checks](./src/validate.ts) live together so editors can review a claim without loading the web app. Only the data and types are exported to the app. Run `pnpm --filter @repo/knowledge-base test` from the root to check references, aliases and source metadata.

## Scientific review

The atlas covers one illustrative response to a protein in a lymph node. Independent scientific review is pending. Structural checks validate links between records. A reviewer must judge whether the source supports what a learner sees.

1. Keep concept and claim IDs stable. When adding a statement, identify all depictions that depend on it, including arrows, location, sequence, quiz feedback and accessible descriptions.
2. Read the supporting passage. Record the source, HTTPS link, exact section or figure, biological context and limits. Declare abstract-only access. A study of isolated cells cannot establish where an event occurs in tissue.
3. Check species, cell state and experimental model. Qualify or defer disputed claims. Retain the distinction between what can occur and what always occurs.
4. Have an independent reviewer compare the rendered views and text with the sources. Record the reviewer, date, revision and unresolved issues in the change record. Recheck affected views whenever a claim changes. Reserve expert review labels for work actually reviewed by a qualified expert.

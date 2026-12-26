import { Card } from "@/components/ui/card";

import { pageMeta } from "../discovery";
import { Notice } from "../Notices";

export function meta() {
  return pageMeta(
    "/science",
    "Scientific standards · Immune Routes",
    "Read how Immune Routes connects immunology claims to sources, explains diagram limits and handles scientific corrections.",
  );
}

export default function Science() {
  return (
    <Notice title="Scientific standards">
      <p>
        Immune Routes is a learning atlas of selected mechanisms in human and
        mammalian immunology. Use it to explore a question and follow the
        evidence back to its source.
      </p>
      <Card className="mt-6 p-5">
        <strong className="text-primary">
          Independent scientific review is pending
        </strong>
        <p>
          Diagrams simplify biology. Do not use the atlas to diagnose a
          condition, choose treatment or make decisions about patient care.
        </p>
      </Card>
      <h2>Check a claim</h2>
      <p>
        Search the <a href="/evidence">scientific evidence index</a> by topic,
        source or claim ID. Each claim links to its source and lists the
        lessons, connections and diagrams that cite it.
      </p>
      <p>
        Open <a href="/?journey=complement">the complement journey</a>, select a
        topic and choose <strong>View evidence</strong>. Compare the claim with
        the cited section or figure and read the limits. For a drawing, use{" "}
        <strong>Diagram sources</strong> or select a labelled connection.
      </p>
      <p>
        We use textbooks, reviews and research papers. We aim to identify the
        species, cell state and experimental setting where they matter. Evidence
        from isolated cells alone cannot establish where an interaction happens
        in the body.
      </p>
      <h2>From a paper to a drawing</h2>
      <p>
        In the <a href="/?step=2">capture scene</a>, a B cell takes up a
        protein. <a href="/evidence?claim=C-003">Claim C-003</a> cites a human
        cell culture experiment on uptake and processing. The abstract supports
        that part of the drawing. It cannot tell us where the cells meet in a
        lymph node.
      </p>
      <p>
        The <a href="/?step=4&view=anatomy">anatomy view</a> needs separate
        evidence. <a href="/evidence?claim=C-008">Claim C-008</a> cites images
        of B cells gathering near a boundary in excised mouse lymph nodes. That
        observation helps explain the choice of setting. Positions in the
        illustration are schematic.
      </p>
      <p>
        The <a href="/engineering">engineering case study</a> shows how the
        atlas keeps these sources linked to their uses.
      </p>
      <h2>Read the drawings</h2>
      <p>
        Network positions organise connections. Anatomy shows an example
        location. A mechanism can show one possible sequence among several.
        Sizes, timing, colours and counts are illustrative. Journey order is a
        reading guide. Cast dialogue is fictional.
      </p>
      <h2>How we check and correct the atlas</h2>
      <p>
        AI tools assist development and content preparation. Automated checks
        connect topics, diagrams and quiz feedback to source records. Judging
        whether the evidence supports a statement requires scientific review.
      </p>
      <p>
        Our{" "}
        <a href="https://github.com/maieutiquer/immune-routes/blob/main/packages/knowledge-base/README.md">
          reading guide and review policy
        </a>{" "}
        describe what to check when a claim changes. We reserve expert review
        labels for work a qualified reviewer has assessed.
      </p>
      <p>
        <a href="/contact#corrections">Report a scientific error</a> with the
        topic and source. Corrections can be traced in the{" "}
        <a href="https://github.com/maieutiquer/immune-routes/commits/main/packages/knowledge-base/">
          content history
        </a>
        .
      </p>
    </Notice>
  );
}

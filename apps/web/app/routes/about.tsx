import { Card } from "@/components/ui/card";

import { pageMeta } from "../discovery";
import { ProjectPage } from "../ProjectPage";

export function meta() {
  return pageMeta(
    "/about",
    "Daniel Rodriguez, creator of Immune Routes",
    "Meet the software engineer behind Immune Routes and explore how a question about immune recognition became an interactive atlas.",
  );
}

export default function About() {
  return (
    <ProjectPage title="About the creator" illustration="bcell">
      <p className="text-xl leading-8 text-foreground">
        Daniel Rodriguez is a senior software engineer with an interest in
        immunology. He directs Immune Routes, an independent project that lets
        readers trace a diagram back to the research behind it.
      </p>
      <p>
        <a href="https://github.com/maieutiquer">GitHub</a> ·{" "}
        <a href="https://www.linkedin.com/in/daniel-ronald-rodriguez">
          LinkedIn
        </a>
      </p>
      <h2>Why an atlas?</h2>
      <p>
        Consider a B cell and a helper T cell responding to the same protein. Do
        they recognise the same part of it? A drawing can show the cells
        meeting. To answer the question, you also need to follow what happens to
        the protein before they meet.
      </p>
      <Card className="mt-6 p-6">
        <strong>Try the question in the atlas</strong>
        <p>
          Start with <a href="/?step=2">protein capture</a>. Advance to the next
          two steps and compare what each receptor binds. Then{" "}
          <a href="/evidence?claim=C-001">check the evidence</a> for how far the
          example generalises.
        </p>
      </Card>
      <h2>Daniel’s role</h2>
      <p>
        Daniel sets the learning goals, directs the design and engineering work
        and oversees releases. AI agents write, test and review code and assist
        with content preparation. The{" "}
        <a href="/engineering">engineering case study</a> shows how the project
        checks that a diagram, a lesson and a citation stay connected as the
        software changes.
      </p>
      <p>
        Independent scientific review is pending. To suggest a correction,{" "}
        <a href="/contact#corrections">send the topic and source</a>.
      </p>
    </ProjectPage>
  );
}

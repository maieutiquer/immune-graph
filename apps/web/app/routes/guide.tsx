import { studies } from "@repo/knowledge-base";

import { Card } from "@/components/ui/card";

import { journeyPath, pageMeta, publicOrigin } from "../discovery";
import { PublicPage } from "../Notices";
import type { Route } from "./+types/guide";

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [];
  return pageMeta(
    "/guide",
    "Immunology study guide · Immune Routes",
    "Choose a question about the immune system, explore an illustrated journey and check the sources behind each explanation.",
    {
      "@type": "CollectionPage",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: [
          { name: "Linked recognition", url: publicOrigin + "/" },
          ...loaderData.map((study) => ({
            name: study.title,
            url: publicOrigin + journeyPath(study.id),
          })),
        ].map((item, i) => ({ "@type": "ListItem", position: i + 1, ...item })),
      },
    },
  );
}

export function loader() {
  return studies.map(({ id, section, title, question }) => ({
    id,
    section,
    title,
    question,
  }));
}

export default function Guide({ loaderData }: Route.ComponentProps) {
  return (
    <PublicPage>
      <article className="relative mx-auto max-w-4xl px-6 py-10 leading-relaxed wrap-anywhere text-secondary-foreground">
        <h1 className="text-foreground">Immunology study guide</h1>
        <p className="max-w-2xl">
          Start with{" "}
          <a className="text-primary underline" href="/">
            linked recognition
          </a>{" "}
          to follow a protein from B-cell capture to recognition by a helper T
          cell. Or pick a question below. Each journey ends with a quiz.
        </p>
        {Array.from(
          new Set(loaderData.map((study) => study.section)),
          (section) => (
            <section key={section} className="mt-10">
              <h2 className="mb-4 text-foreground">{section}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {loaderData
                  .filter((study) => study.section === section)
                  .map((study) => (
                    <a
                      key={study.id}
                      href={journeyPath(study.id)}
                      className="group rounded-2xl"
                    >
                      <Card className="h-full p-5 text-secondary-foreground group-hover:bg-accent">
                        <strong className="mb-1 block text-primary group-hover:underline">
                          {study.title} →
                        </strong>
                        {study.question}
                      </Card>
                    </a>
                  ))}
              </div>
            </section>
          ),
        )}
        <section className="mt-10 max-w-2xl space-y-3 [&_a]:text-primary [&_a]:underline">
          <h2 className="text-foreground">How to read the atlas</h2>
          <p>
            Steps give a reading order. Some describe alternatives or parallel
            processes. Diagrams are schematic. Choose{" "}
            <strong>View evidence</strong> on a topic to find the source passage
            and the limits of the claim.
          </p>
          <p>
            This atlas is for education. Independent scientific review is
            pending. Browse the <a href="/evidence">evidence index</a> or read
            our <a href="/science">scientific standards</a>.
          </p>
          <p>
            AI agents assist with code and content preparation. Explore the{" "}
            <a href="/engineering">engineering decisions and tests</a> behind
            the atlas.
          </p>
        </section>
      </article>
    </PublicPage>
  );
}

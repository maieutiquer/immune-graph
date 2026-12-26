import type { Entry } from "@repo/knowledge-base";
import { KindIcon } from "@repo/visualisations/Artwork";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleCheck,
  Route as RouteIcon,
} from "lucide-react";

import { requiredItem } from "./catalog";
import type { Study } from "./journey";

export function StudyMap({
  study,
  catalog,
  active,
  select,
  browse,
}: {
  study: Study;
  catalog: Record<string, Entry>;
  active: string | undefined;
  select: (id: string) => void;
  browse: () => void;
}) {
  return (
    <section className="study" aria-label="Journey overview">
      <div>
        <button
          className="eyebrow"
          aria-label={study.section + ", browse all journeys"}
          onClick={browse}
        >
          <RouteIcon /> {study.section} <ChevronRight />
        </button>
        <h2>{study.question}</h2>
        <div className="study-grid">
          {study.topics.map((id, i) => {
            const entry = requiredItem(catalog, id);
            return (
              <button
                key={id}
                onClick={() => select(id)}
                aria-current={active === id ? "true" : undefined}
              >
                <span className="ordinal">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>
                  <small>{entry.kind}</small>
                  <b>{entry.title}</b>
                </span>
                <KindIcon kind={entry.kind} />
              </button>
            );
          })}
        </div>
        <p>
          <BookOpen /> Numbers show reading order. Icons represent topic types.
        </p>
      </div>
    </section>
  );
}

export function StudyList({
  studies,
  current,
  start,
}: {
  studies: Study[];
  current: Study | undefined;
  start: (study?: Study) => void;
}) {
  return (
    <>
      <h3>Illustrated journey</h3>
      <button
        className="step-link"
        aria-current={!current ? "true" : undefined}
        onClick={() => start()}
      >
        Linked recognition {!current ? <CircleCheck /> : <ArrowRight />}
      </button>
      {[...new Set(studies.map((study) => study.section))].map((section) => (
        <div className="study-group" key={section}>
          <h3>{section}</h3>
          {studies
            .filter((study) => study.section === section)
            .map((study) => (
              <button
                key={study.id}
                className="step-link"
                aria-current={study.id === current?.id ? "true" : undefined}
                onClick={() => start(study)}
              >
                <span>
                  <b>{study.title}</b>
                  <small>{study.question}</small>
                </span>
                {study.id === current?.id ? <CircleCheck /> : <ArrowRight />}
              </button>
            ))}
        </div>
      ))}
    </>
  );
}

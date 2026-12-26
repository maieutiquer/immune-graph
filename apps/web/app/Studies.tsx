import type { Entry } from "@repo/knowledge-base";
import { KindIcon } from "@repo/visualisations/Artwork";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleCheck,
  PlayCircle,
  Route as RouteIcon,
} from "lucide-react";
import { useState } from "react";

import { requiredItem } from "./catalog";
import { Dialog } from "./Controls";
import { examples } from "./Examples";
import type { Study } from "./journey";
import { Playback } from "./Playback";

function Example({
  id,
  catalog,
  inspecting = false,
  tour = false,
}: {
  id: string;
  catalog: Record<string, Entry>;
  inspecting?: boolean;
  tour?: boolean;
}) {
  const example = examples[id];
  if (!example) return null;
  const title = requiredItem(catalog, id).title;
  return (
    <Playback
      key={id}
      frames={example.captions.map((caption) => ({ title, caption }))}
      illustration={<example.Drawing />}
      inspecting={inspecting ? id : ""}
      tour={tour}
    />
  );
}

export function Review({
  study,
  catalog,
  answer,
  quiz = false,
}: {
  study: Study | undefined;
  catalog: Record<string, Entry>;
  answer?: string | undefined;
  quiz?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const title = quiz ? "Replay explanation" : "Topic tour";
  const topics = study?.topics ?? [];
  // Keep the published reading order. Quiz review starts on the graded topic.
  const start = answer ? topics.indexOf(answer) : 0;
  return (
    <>
      <button type="button" className="review" onClick={() => setOpen(true)}>
        <PlayCircle />
        {title}
      </button>
      {open && (
        <Dialog
          close={() => setOpen(false)}
          title={study?.title ?? "Linked recognition"}
        >
          {answer && examples[answer] ? (
            <Example id={answer} catalog={catalog} tour />
          ) : study ? (
            <>
              <p>
                Topics in reading order. Some describe alternative processes.
              </p>
              <Playback
                tour
                initial={Math.max(0, start)}
                frames={topics.map((id) => {
                  const { title, description, kind } = requiredItem(
                    catalog,
                    id,
                  );
                  return { title, caption: description, kind };
                })}
              />
            </>
          ) : (
            <Playback tour />
          )}
        </Dialog>
      )}
    </>
  );
}

export function StudyMap({
  study,
  catalog,
  active,
  inspecting,
  select,
  browse,
}: {
  study: Study;
  catalog: Record<string, Entry>;
  active: string | undefined;
  inspecting: boolean;
  select: (id: string) => void;
  browse: () => void;
}) {
  return (
    <section className="study" aria-label="Journey overview">
      <div>
        <div className="between study-heading">
          <button
            className="eyebrow"
            aria-label={study.section + ", browse all journeys"}
            onClick={browse}
          >
            <RouteIcon /> {study.section} <ChevronRight />
          </button>
          {active && <Review key={study.id} study={study} catalog={catalog} />}
        </div>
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
        {active && (
          <Example id={active} catalog={catalog} inspecting={inspecting} />
        )}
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

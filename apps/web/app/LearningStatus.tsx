import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

import { steps } from "./journey";
import {
  checkpoint,
  continueReading,
  discovery,
  type ReadingList,
} from "./learning";
import type { Progress } from "./progress";

export function ReadingStatus({
  study,
  data,
}: {
  study?: ReadingList;
  data: Progress | null;
}) {
  const saved = checkpoint(data, study);
  const changes = study?.topics.filter((id) => {
    const status = discovery(id, data);
    return status === "New" || status === "Updated";
  }).length;
  return (
    <small className="mt-1 block text-caption font-medium text-secondary-foreground">
      {saved?.finished
        ? "Finished"
        : saved
          ? "Step " + saved.step + " of " + saved.count
          : (study ? study.topics.length + 1 : steps.length) + " steps"}
      {!!changes && (
        <span className="text-primary"> · {changes} new or updated</span>
      )}
    </small>
  );
}

export function ContinueReading({
  data,
  studies,
  resume,
}: {
  data: Progress | null;
  studies: readonly ReadingList[];
  resume?: (id: string, step: number) => void;
}) {
  const next = continueReading(data, studies);
  if (!next) return null;
  const { step, count, title, study } = next;
  const content = (
    <span>
      Continue {title} · {step} of {count}
    </span>
  );
  if (resume)
    return (
      <Button
        variant="row"
        className="my-2 text-sm text-primary"
        onClick={() => resume(study?.id ?? "linked", step)}
      >
        {content}
        <ArrowRight data-icon="inline-end" />
      </Button>
    );
  const query = new URLSearchParams();
  if (study) query.set("journey", study.id);
  query.set("step", String(step));
  return (
    <a
      className="my-3 flex items-center justify-between gap-2 rounded-xl border border-selected-border bg-selected p-4 font-semibold text-primary hover:underline"
      href={"/?" + query.toString()}
    >
      {content}
      <ArrowRight />
    </a>
  );
}

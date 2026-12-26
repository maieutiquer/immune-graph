import { isRecord } from "./account-data.ts";

export const catalogVersion = 1;

type Checkpoint = { step: number; topic?: string; finished: boolean };
export type Progress = {
  baseline: number;
  seen: Record<string, number>;
  journeys: Record<string, Checkpoint>;
  latest?: string;
};

// A new generation on every opt-in prevents a delayed visit from recreating
// deleted history, even if another device has already enabled saving again.
export type SavedProgress = Progress & { generation: string };

export type ProgressChange = {
  topic?: string | undefined;
  revision?: number | undefined;
  journey?: string | undefined;
  step?: number | undefined;
  finish?: boolean | undefined;
};

export function startProgress(): SavedProgress {
  return {
    generation: crypto.randomUUID(),
    baseline: catalogVersion,
    seen: {},
    journeys: {},
  };
}

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function validId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[a-z][a-z0-9-]{0,80}$/.test(value) &&
    !Object.hasOwn(Object.prototype, value)
  );
}

export function isSavedProgress(value: unknown): value is SavedProgress {
  return (
    isRecord(value) &&
    typeof value.generation === "string" &&
    positive(value.baseline) &&
    isRecord(value.seen) &&
    Object.entries(value.seen).every(
      ([key, n]) => validId(key) && positive(n),
    ) &&
    isRecord(value.journeys) &&
    Object.entries(value.journeys).every(
      ([key, item]) =>
        validId(key) &&
        isRecord(item) &&
        positive(item.step) &&
        (item.topic === undefined || validId(item.topic)) &&
        typeof item.finished === "boolean",
    ) &&
    (value.latest === undefined ||
      (validId(value.latest) && Object.hasOwn(value.journeys, value.latest)))
  );
}

// Updates carry one reading action. The server checks its IDs against the
// current catalog before applying it to the latest state for this account.
export function isProgressChange(value: unknown): value is ProgressChange {
  return (
    isRecord(value) &&
    Object.keys(value).every((key) =>
      ["topic", "revision", "journey", "step", "finish"].includes(key),
    ) &&
    (value.topic !== undefined || value.journey !== undefined) &&
    (value.topic === undefined
      ? value.revision === undefined
      : validId(value.topic) &&
        (value.revision === undefined ||
          (positive(value.revision) && value.revision <= catalogVersion))) &&
    (value.journey === undefined
      ? value.step === undefined && value.finish === undefined
      : validId(value.journey) &&
        positive(value.step) &&
        (value.finish === undefined || typeof value.finish === "boolean"))
  );
}

export function applyProgress(
  current: SavedProgress,
  change: ProgressChange,
): SavedProgress {
  const { journey, step, topic, revision = 1, finish } = change;
  let next = current;
  if (topic && (current.seen[topic] ?? 0) < revision)
    next = { ...next, seen: { ...next.seen, [topic]: revision } };
  if (journey && step) {
    const previous = current.journeys[journey];
    const finished = previous?.finished || finish === true;
    if (
      previous?.step !== step ||
      previous.topic !== topic ||
      previous.finished !== finished ||
      current.latest !== journey
    )
      next = {
        ...next,
        latest: journey,
        journeys: {
          ...current.journeys,
          [journey]: { step, ...(topic && { topic }), finished },
        },
      };
  }
  return next;
}

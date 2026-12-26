import { claims, entries, studies } from "@repo/knowledge-base";
import { mechanismClaims, mechanisms } from "@repo/knowledge-base/mechanisms";
import { edges, networkClaims } from "@repo/knowledge-base/network";
import { siteClaims, sites } from "@repo/knowledge-base/sites";

import { requiredItem } from "./catalog.ts";
import { diagramClaims, visualFor } from "./explore.ts";
import { readState, steps } from "./journey.ts";
import { linkedQuiz } from "./quiz.server.ts";

export const allClaims = {
  ...claims,
  ...networkClaims,
  ...siteClaims,
  ...mechanismClaims,
};

const topic = (id: string) => requiredItem(entries, id);

// These original drawings have public URLs outside the scene registries.
// Resolve them through the same view selector and citations as Diagram sources.
function illustration(query: string, title: string, topics: string[]) {
  const state = readState(new URLSearchParams(query), entries);
  return {
    category: "Illustrations" as const,
    id: query,
    title,
    topics,
    description: topic(linkedQuiz.topic).title + " · " + state.view,
    claims: diagramClaims(visualFor(state, state.topic)),
    href: "/?" + query,
  };
}

// Keep the index a projection of this release. The illustrated journey has
// numbered steps and its own grading path, unlike the topic-based studies.
export function evidenceIndex() {
  const quizzes = [
    {
      id: "linked",
      title: topic(linkedQuiz.topic).title,
      quiz: linkedQuiz,
      href: "/?step=" + steps.length,
    },
    ...studies.map(({ id, title, quiz, topics }) => ({
      id,
      title,
      quiz,
      href: "/?journey=" + id + "&step=" + (topics.length + 1),
    })),
  ];
  return [
    ...Object.entries(allClaims)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, claim]) => ({
        category: "Claims" as const,
        id,
        title: claim.text,
        claim,
      })),
    ...Object.entries(entries).map(([id, entry]) => ({
      category: "Topics" as const,
      id,
      ...entry,
      href: "/?map=focus&topic=" + id,
    })),
    ...quizzes.map(({ id, title, quiz, href }) => ({
      category: "Quizzes" as const,
      id,
      title,
      href,
      prompt: quiz.prompt,
      topics: [quiz.topic],
      options: quiz.options,
      correct: quiz.options[quiz.answer]!,
      explanation: topic(quiz.topic).description,
      hints: quiz.hints,
      summary: quiz.summary,
      claims: [...topic(quiz.topic).claims, ...quiz.feedbackClaims],
    })),
    ...edges.map(({ from, label, to, claims: refs }) => ({
      category: "Connections" as const,
      id: from + "/" + to,
      title: [topic(from).title, label, topic(to).title].join(" "),
      topics: [from, to],
      claims: refs,
      from,
      to,
      fromTitle: topic(from).title,
      toTitle: topic(to).title,
    })),
    ...sites.map(
      ({ id, title, description, claims: refs, points, topics }) => ({
        category: "Anatomy" as const,
        id,
        title,
        topics,
        description,
        claims: refs,
        regions: points.map(([label, x, y, ids]) => ({
          label,
          x,
          y,
          topics: ids.map((key) => ({
            title: topic(key).title,
            href: "/?view=anatomy&topic=" + key + "&site=" + id,
          })),
        })),
        href: "/?view=anatomy&topic=" + topics[0] + "&site=" + id,
      }),
    ),
    ...mechanisms.map(
      ({ id, title, caption, claims: refs, actors, flow, topics }) => ({
        category: "Mechanisms" as const,
        id,
        title,
        topics,
        description: caption,
        claims: refs,
        actors: actors.map(([key, name, detail], i) => ({
          title: topic(key).title,
          href: "/?view=mechanism&map=focus&topic=" + key,
          name,
          detail,
          link: flow[i] ?? "",
        })),
        href: "/?view=mechanism&map=focus&topic=" + topics[0],
      }),
    ),
    ...steps.flatMap((step, i) =>
      step.speaker
        ? [
            illustration("step=" + (i + 1), step.title, [
              ...step.items,
              ...step.concepts,
            ]),
          ]
        : [],
    ),
    illustration("view=anatomy", topic("location").title, [
      "location",
      "node",
      "bcell",
      "tcell",
    ]),
  ];
}

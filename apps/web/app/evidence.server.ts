import { claims, entries, studies } from "@repo/knowledge-base";
import { mechanismClaims, mechanisms } from "@repo/knowledge-base/mechanisms";
import { edges, networkClaims } from "@repo/knowledge-base/network";
import { siteClaims, sites } from "@repo/knowledge-base/sites";

import { requiredItem } from "./catalog.ts";
import { steps } from "./journey.ts";
import { linkedQuiz } from "./quiz.server.ts";

export const allClaims = {
  ...claims,
  ...networkClaims,
  ...siteClaims,
  ...mechanismClaims,
};

const topic = (id: string) => requiredItem(entries, id);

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
      options: quiz.options,
      correct: quiz.options[quiz.answer]!,
      explanation: topic(quiz.topic).description,
      claims: topic(quiz.topic).claims,
    })),
    ...edges.map(({ from, label, to, claims: refs }) => ({
      category: "Connections" as const,
      id: from + "/" + to,
      title: [topic(from).title, label, topic(to).title].join(" "),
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
        description,
        claims: refs,
        regions: points.map(([label, x, y, ids]) => ({
          label,
          x,
          y,
          topics: ids.map((key) => topic(key).title),
        })),
        href: "/?view=anatomy&topic=" + topics[0] + "&site=" + id,
      }),
    ),
    ...mechanisms.map(
      ({ id, title, caption, claims: refs, actors, flow, topics }) => ({
        category: "Mechanisms" as const,
        id,
        title,
        description: caption,
        claims: refs,
        actors: actors.map(([key, name, detail], i) => ({
          title: topic(key).title,
          name,
          detail,
          link: flow[i] ?? "",
        })),
        href: "/?view=mechanism&map=focus&topic=" + topics[0],
      }),
    ),
  ];
}

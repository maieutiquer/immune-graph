import { edges } from "@repo/knowledge-base/network";

export const maxNeighbours = 6;

// Only prioritise published edges. Neither reading order nor navigation
// direction determines the direction of a biological relationship.
export function neighbourhood(
  focus: string,
  previousTopic?: string,
  lessonTopics: readonly string[] = [],
  returnTopic?: string,
) {
  const links = edges.flatMap(({ from, to }, index) => {
    if (from !== focus && to !== focus) return [];
    const id = from === focus ? to : from;
    return [
      {
        index,
        id,
        previous: id === previousTopic,
        lesson: lessonTopics.includes(id),
      },
    ];
  });
  return links.sort(
    (a, b) =>
      Number(b.previous) - Number(a.previous) ||
      // After Back, the next topic in history can differ from the one
      // just left. Keep it reachable even in a dense neighbourhood.
      Number(b.id === returnTopic) - Number(a.id === returnTopic) ||
      Number(b.lesson) - Number(a.lesson),
  );
}

export type Neighbours = ReturnType<typeof neighbourhood>;

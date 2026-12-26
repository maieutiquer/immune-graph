import { pageMeta } from "../discovery";
import { ProjectPage } from "../ProjectPage";

const deployments = [
  [
    "05:49",
    "Evidence you can follow",
    "The evidence index connects individual claims with their sources and the places they appear. Shared links can open a specific claim.",
    "51903102138",
    "/evidence",
    "Browse the evidence",
  ],
  [
    "04:53",
    "More ways to navigate",
    "Readers can pan without dragging, skip to the lesson with a keyboard and follow focus when a diagram changes.",
    "51894908085",
    "/?map=all",
    "Explore the network",
  ],
  [
    "01:50",
    "More guided journeys",
    "Eight additional journeys explore immune cell specialities and interactions. Topic icons and optional commentary accompany the lessons.",
    "51877720808",
    "/guide",
    "Choose a journey",
  ],
] as const;

export function meta() {
  return pageMeta(
    "/releases",
    "Release history · Immune Routes",
    "Explore selected changes to the immunology atlas and follow each release to the checks that verified it in production.",
    { "@type": "CollectionPage" },
  );
}

export default function Releases() {
  return (
    <ProjectPage title="Release history" illustration="antigen">
      <p>
        Selected changes available to readers. Each time marks the public
        browser check that confirmed a production release. The{" "}
        <a rel="nofollow noreferrer" href="/repository/deployments">
          full deployment log
        </a>{" "}
        also includes staging runs and cancelled attempts.
      </p>
      {deployments.map(([time, title, summary, run, path, label]) => (
        <section key={run}>
          <h2>{title}</h2>
          <time
            className="text-sm text-muted-foreground"
            dateTime={"2026-12-26T" + time + "Z"}
          >
            26 December 2026 · {time} UTC
          </time>
          <p>
            {summary} <a href={path}>{label}</a> ·{" "}
            <a rel="nofollow noreferrer" href={"/repository/" + run}>
              View release checks<span className="sr-only"> for {title}</span>
            </a>
          </p>
        </section>
      ))}
    </ProjectPage>
  );
}

import { Card } from "@/components/ui/card";

import { pageMeta } from "../discovery";
import { ProjectPage } from "../ProjectPage";

export function meta() {
  return pageMeta(
    "/engineering",
    "Engineering case study · Immune Routes",
    "Follow one shared immunology lesson through URL state, evidence checks, browser tests and the deployment pipeline.",
  );
}

export default function Engineering() {
  return (
    <ProjectPage title="Engineering case study" illustration="tcell">
      <p className="text-xl leading-8 text-foreground">
        A reader pauses a complement lesson at C3b, follows a link to
        phagocytosis and sends the view to a classmate. What should the
        classmate see when they press Resume journey?
      </p>
      <Card className="mt-6 p-6">
        <strong>Try the round trip</strong>
        <p>
          <a href="/?journey=complement&step=4&topic=phagocytosis">
            Open the detour
          </a>{" "}
          and select <strong>Resume journey</strong>. The lesson returns to C3b,
          the fourth step in Complement. Reload the original link in a fresh tab
          and the same return point is available.
        </p>
      </Card>
      <h2>Keep the return point in the link</h2>
      <p>
        The{" "}
        <a rel="nofollow noreferrer" href="/repository/journey">
          URL parser
        </a>{" "}
        keeps the journey and step separate from the selected topic, view and
        scene. The link needs no account or server-side session. The trade-off
        is that old topic IDs become a public interface.{" "}
        <a rel="nofollow noreferrer" href="/repository/links">
          Compatibility tests
        </a>{" "}
        check legacy links, invalid inputs and the return path.
      </p>
      <p>
        Search engines get one canonical URL per journey. Readers still share
        the full view. The server renders the initial page, then React Router
        reuses the loaded catalog during navigation. This costs more on first
        load but keeps switching topics independent of another catalog request.
      </p>
      <h2>Keep a connection visible when the reader moves</h2>
      <p>
        The original map showed up to four connections at once. Selecting
        Phagocytosis from <a href="/?journey=complement&step=4">C3b</a> opened
        the first group of connections and hid C3b in the second. The browser
        could go back, but the drawing had lost the link the reader was
        studying.
      </p>
      <p>
        The map now keeps the previous topic in view. Follow a link in either
        direction and the arrow still reads the way the evidence supports. The
        path stays in this tab. The shared URL carries the lesson return point
        so a classmate can explore a different path.
      </p>
      <h2>Trace a drawing back to a source</h2>
      <p>
        A change to a label can change a scientific claim. The{" "}
        <a rel="nofollow noreferrer" href="/repository/index">
          evidence index
        </a>{" "}
        follows references from the same catalog used to draw the lesson.{" "}
        <a rel="nofollow noreferrer" href="/repository/coverage">
          Coverage tests
        </a>{" "}
        check that the index includes each claim and its source and links back
        to the correct atlas view. Whether a source supports the drawing remains
        a question for <a href="/science">scientific review</a>.
      </p>
      <h2>Test the experience that ships</h2>
      <p>
        A correct URL alone cannot tell a keyboard user where they landed.{" "}
        <a rel="nofollow noreferrer" href="/repository/navigation">
          Browser tests
        </a>{" "}
        follow focus through the detour. The{" "}
        <a rel="nofollow noreferrer" href="/repository/accessibility">
          screen reader assessment
        </a>{" "}
        records what was heard and where the assessment has limits.
      </p>
      <p>
        The{" "}
        <a rel="nofollow noreferrer" href="/repository/ci">
          continuous integration workflow
        </a>{" "}
        exercises a Linux container with disposable PostgreSQL. The release
        pipeline promotes the tested image by digest. This keeps the build
        identical across environments. A{" "}
        <a rel="nofollow noreferrer" href="/repository/release">
          separate browser check
        </a>{" "}
        exercises the public deployment, where routing and runtime configuration
        can still differ.
      </p>
      <a
        className="mt-10 block border-t pt-5 text-sm font-semibold"
        href="/releases"
      >
        Release history
      </a>
    </ProjectPage>
  );
}

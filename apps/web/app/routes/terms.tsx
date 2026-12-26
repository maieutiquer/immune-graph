import { pageMeta } from "../discovery";
import { Notice } from "../Notices";

export function meta() {
  return pageMeta(
    "/terms",
    "Terms of Service · Immune Routes",
    "Read the terms for studying, teaching and sharing links with Immune Routes.",
  );
}

export default function Terms() {
  return (
    <Notice title="Terms of Service">
      <p>
        Immune Routes is a free educational atlas operated from Bulgaria. You
        can explore lessons and take quizzes as a guest. See{" "}
        <a href="/contact">operator and contact details</a>.
      </p>
      <h2>Learning and teaching</h2>
      <p>
        Use the atlas for study, share links to individual views and demonstrate
        the live site in class. Please credit Immune Routes and cite the
        underlying research when discussing a scientific claim.
      </p>
      <p>
        These terms grant no general licence to republish illustrations,
        distribute copies of lessons or sell the material. Check the applicable
        licence or <a href="/contact">ask about reuse</a>. Third-party
        publications, code and assets retain their own terms. Statutory
        exceptions still apply.
      </p>
      <h2>Educational scope</h2>
      <p>
        Independent scientific review is pending. Examples are simplified and
        may contain errors. Do not rely on the atlas for diagnosis, treatment or
        patient care. Read our <a href="/science">scientific standards</a> for
        sources, limits and corrections.
      </p>
      <h2>Accounts and responsible use</h2>
      <p>
        Use an account you control and keep sign-in codes and credentials
        private. Do not submit patient records, attempt to access another
        person’s account or disrupt the service. We may restrict access to
        protect users or investigate abuse.
      </p>
      <p>
        You can stop using the atlas at any time. See the{" "}
        <a href="/privacy">Privacy Policy</a> for saved data, optional analytics
        and <a href="/contact#privacy">account deletion</a>.
      </p>
      <h2>Changes and your rights</h2>
      <p>
        Lessons and features may change as evidence and the atlas evolve. The
        date above identifies this version. We will give notice of changes where
        required. These terms preserve your mandatory rights, including
        applicable consumer protections.
      </p>
    </Notice>
  );
}

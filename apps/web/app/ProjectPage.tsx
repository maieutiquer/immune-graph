import { Artwork, type ArtworkName } from "@repo/visualisations/Artwork";
import type { ReactNode } from "react";

import { PublicPage } from "./Notices";

export function ProjectPage({
  title,
  illustration,
  children,
}: {
  title: string;
  illustration: ArtworkName;
  children: ReactNode;
}) {
  return (
    <PublicPage>
      <article className="relative mx-auto max-w-3xl px-6 py-12 text-base leading-7 wrap-anywhere text-secondary-foreground mobile:py-7 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-9 [&_h2]:text-foreground [&_p]:mt-3">
        <div className="mb-6 flex items-center justify-between gap-3 border-b pb-5">
          <div>
            <div className="eyebrow">Behind the atlas</div>
            <h1 className="text-4xl text-foreground mobile:text-3xl">
              {title}
            </h1>
          </div>
          <Artwork
            name={illustration}
            size={112}
            className="shrink-0 mobile:size-16"
          />
        </div>
        {children}
        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t pt-5 text-sm font-semibold">
          {(
            [
              ["/about", "About the creator"],
              ["/engineering", "Engineering case study"],
              ["/science", "Scientific standards"],
              ["/releases", "Release history"],
            ] as const
          ).map(([href, label]) =>
            label === title ? null : (
              <a key={href} href={href}>
                {label}
              </a>
            ),
          )}
        </div>
      </article>
    </PublicPage>
  );
}

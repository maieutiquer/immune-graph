import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

const pages = [
  ["/guide", "Study guide"],
  ["/evidence", "Evidence index"],
  ["/science", "Scientific standards"],
  ["/privacy", "Privacy"],
  ["/privacy#storage", "Cookie settings"],
  ["/terms", "Terms"],
  ["/engineering", "Engineering case study"],
  ["/contact", "Contact"],
] as const;

export function NoticeLinks() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 px-4 py-2 text-caption font-medium text-muted-foreground">
      {pages.map(([href, label]) => (
        <a
          key={href}
          href={href}
          className="py-1.5 hover:text-primary hover:underline"
        >
          {label}
        </a>
      ))}
    </div>
  );
}

export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b bg-header">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-4">
          <a
            className="flex items-center gap-2 font-title text-lg font-extrabold tracking-tight"
            href="/"
          >
            <img src="/mark.svg" alt="" width="30" height="30" />
            Immune Routes
          </a>
          <a
            className="flex items-center gap-2 py-1 text-sm font-semibold text-primary hover:underline"
            href="/"
          >
            <ArrowLeft /> Open atlas
          </a>
        </div>
      </header>
      <main className="notice">{children}</main>
      <footer>
        <NoticeLinks />
      </footer>
    </>
  );
}

export function Notice({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <PublicPage>
      <article className="relative mx-auto max-w-[48rem] px-5 py-10 wrap-anywhere mobile:py-6 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-8 [&_p]:text-base [&_p]:leading-7">
        <div className="eyebrow">Updated 26 December 2026</div>
        <h1 className="text-4xl mobile:text-3xl">{title}</h1>
        {children}
      </article>
    </PublicPage>
  );
}

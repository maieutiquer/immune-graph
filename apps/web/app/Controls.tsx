import type { Entry } from "@repo/knowledge-base";
import { Artwork, hasArtwork, KindIcon } from "@repo/visualisations/Artwork";
import { Check, ChevronRight, Copy, X } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { BookIcon } from "./AtlasBook";
import { requiredItem } from "./catalog";
import { type AtlasState, linkState } from "./journey";

const captions: Record<string, string> = {
  bcell: "Captures the protein",
  tcell: "Recognises a displayed peptide",
  antigen: "One intact, folded protein",
};

export function SkipLink({
  target,
  children,
}: {
  target: string;
  children: string;
}) {
  return (
    <a
      className="fixed top-3 left-3 z-50 rounded-lg border bg-card px-4 py-3 font-semibold text-primary not-focus:sr-only"
      href={"#" + target}
      // WebKit can skip ordinary links on Tab unless explicitly included.
      tabIndex={0}
      onClick={(event) => {
        // Keep local navigation out of shared URLs and the Back stack.
        event.preventDefault();
        document.getElementById(target)?.focus();
      }}
    >
      {children}
    </a>
  );
}

export function SearchStatus({
  count,
  empty,
}: {
  count: number;
  empty: string;
}) {
  return (
    <output
      aria-atomic="true"
      className={count ? "sr-only" : "my-3 block text-secondary-foreground"}
    >
      {count ? count + (count === 1 ? " result" : " results") : empty}
    </output>
  );
}

export function Dialog({
  title,
  mascot,
  close,
  children,
}: {
  title: string;
  mascot?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector("input")?.focus();
    return () => {
      dialog.close();
      // React may detach the focused control during this commit. Don't
      // steal focus if a replacement dialog or another control took it.
      queueMicrotask(() => {
        if (
          document.activeElement === document.body &&
          opener instanceof HTMLElement &&
          opener.isConnected
        )
          opener.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <dialog
      className="max-h-[85dvh] w-[min(480px,94vw)] rounded-2xl border border-input bg-popover p-0 text-popover-foreground"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      closedby="any"
    >
      <div className="modal px-6 pb-6">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-popover pt-4 pb-3">
          <h2>
            {mascot && <BookIcon />}
            {title}
          </h2>
          <Button
            variant="icon"
            className="-mr-2"
            aria-label="Close"
            onClick={close}
          >
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Topics({
  catalog,
  ids,
  select,
}: {
  catalog: Record<string, Entry>;
  ids: readonly string[];
  select: (id: string) => void;
}) {
  return (
    <div className="topics grid gap-2">
      {ids.map((id) => {
        const entry = requiredItem(catalog, id);
        return (
          <Button variant="row" key={id} onClick={() => select(id)}>
            {hasArtwork(id) ? (
              <Artwork name={id} size={42} />
            ) : (
              <KindIcon kind={entry.kind} />
            )}
            <span>
              <b className="block text-body font-[620] tracking-tight">
                {entry.title}
              </b>
              <small className="block text-caption text-muted-foreground">
                {captions[id] || entry.kind}
              </small>
            </span>
            <ChevronRight data-icon="inline-end" />
          </Button>
        );
      })}
    </div>
  );
}

export function Share({ state }: { state: AtlasState }) {
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const url = new URL(window.location.origin);
  url.pathname = window.location.pathname;
  url.search = linkState(state).toString();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
    } catch {
      ref.current?.select();
      setCopied(document.execCommand("copy"));
    }
  }

  return (
    <>
      <p>
        Anyone with this link can open the same view and journey step. The link
        excludes quiz answers.
      </p>
      <Input
        ref={ref}
        aria-label="Share link"
        readOnly
        onClick={(e) => e.currentTarget.select()}
        value={url.href}
      />
      <Button className="mt-2.5" onClick={() => void copyLink()}>
        {copied ? (
          <>
            <Check />
            Link copied
          </>
        ) : (
          <>
            <Copy />
            Copy link
          </>
        )}
      </Button>
    </>
  );
}

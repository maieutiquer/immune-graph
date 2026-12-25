import type { Entry } from "@repo/knowledge-base";
import { Artwork, hasArtwork } from "@repo/visualisations/Artwork";
import { Check, ChevronRight, Copy, MapPin, Waypoints, X } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { requiredItem } from "./catalog";
import { type AtlasState, linkState } from "./journey";

const captions: Record<string, string> = {
  bcell: "Captures the protein",
  tcell: "Recognises a displayed peptide",
  antigen: "One intact, folded protein",
};

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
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
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      closedby="any"
    >
      <div className="modal">
        <div className="between">
          <h2>{title}</h2>
          <button className="square" aria-label="Close" onClick={close}>
            <X />
          </button>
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
    <div className="topics">
      {ids.map((id) => {
        const entry = requiredItem(catalog, id);
        return (
          <button key={id} onClick={() => select(id)}>
            {hasArtwork(id) ? (
              <Artwork name={id} size={42} />
            ) : (
              <span className="thumb">
                {id === "location" ? <MapPin /> : <Waypoints />}
              </span>
            )}
            <span>
              <b>{entry.title}</b>
              <small>{captions[id] || entry.kind}</small>
            </span>
            <ChevronRight />
          </button>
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
      <input
        ref={ref}
        aria-label="Share link"
        readOnly
        onClick={(e) => e.currentTarget.select()}
        value={url.href}
      />
      <button className="primary" onClick={() => void copyLink()}>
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
      </button>
    </>
  );
}

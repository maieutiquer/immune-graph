import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, ChevronRight, Dna, MapPin, Copy, Check } from "lucide-react";
import type { Entry } from "@repo/knowledge-base";
import { linkState, type AtlasState } from "./journey";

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
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector("input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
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
  vector,
}: {
  vector: boolean;
  catalog: Record<string, Entry>;
  ids: readonly string[];
  select: (id: string) => void;
}) {
  return (
    <div className="topics">
      {ids.map((id) => (
        <button key={id} onClick={() => select(id)}>
          {captions[id] ? (
            <img
              width="42"
              height="42"
              src={"/" + id + (vector ? ".svg" : ".webp")}
              alt=""
            />
          ) : (
            <span className="thumb">
              {id === "location" ? <MapPin /> : <Dna />}
            </span>
          )}
          <span>
            <b>{catalog[id].title}</b>
            <small>{captions[id] || catalog[id].kind}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}

export function Share({ state }: { state: AtlasState }) {
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const url = new URL(window.location.origin);
  url.pathname = window.location.pathname;
  url.search = linkState(state).toString();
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
      <button
        className="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            setCopied(true);
          } catch {
            ref.current?.select();
            setCopied(document.execCommand("copy"));
          }
        }}
      >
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

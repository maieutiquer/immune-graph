import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Card({
  as: Element = "div",
  className,
  ...props
}: ComponentProps<"div"> & { as?: "aside" | "section" | "div" }) {
  return (
    <Element
      data-slot="card"
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground",
        className,
      )}
      {...props}
    />
  );
}

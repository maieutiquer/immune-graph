import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex size-7.5 shrink-0 items-center justify-center rounded-full border border-selected-border bg-selected text-primary",
        className,
      )}
      {...props}
    />
  );
}

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

// Adapted from shadcn/ui. Keep native form submission and focus behaviour.
const listIcons =
  "*:data-[icon=inline-start]:text-primary *:data-[icon=inline-end]:ml-auto *:data-[icon=inline-end]:text-muted-foreground";

const variants = {
  default:
    "primary h-12 w-full gap-3 rounded-lg bg-primary px-4 font-[650] tracking-tight text-primary-foreground enabled:hover:bg-primary/90 [&>.lucide]:stroke-[2.3]",
  outline:
    "min-h-11.5 w-full rounded-lg border border-input bg-secondary font-semibold enabled:hover:bg-accent",
  ghost: "enabled:hover:text-accent-foreground",
  tab: "rounded-lg px-4 py-2.25 text-sm font-[550] text-muted-foreground enabled:hover:text-accent-foreground aria-pressed:bg-selected aria-pressed:text-primary aria-pressed:inset-ring aria-pressed:inset-ring-selected-border compact:text-caption",
  link: "min-h-9.5 font-semibold text-primary enabled:hover:text-accent-foreground",
  icon: "square size-9.5 rounded-lg text-secondary-foreground enabled:hover:bg-accent enabled:hover:text-accent-foreground",
  row: [
    listIcons,
    "step-link min-h-16 w-full justify-start gap-3 rounded-xl border border-border bg-secondary p-3 text-left enabled:hover:border-input enabled:hover:bg-accent *:data-[icon=inline-end]:w-4.25",
  ],
  account:
    "h-10 rounded-lg border border-selected-border bg-selected px-3 text-sm font-semibold whitespace-nowrap text-primary enabled:hover:bg-selected-hover mobile:w-9 mobile:border-0 mobile:bg-transparent mobile:p-0 mobile:[&>span]:hidden",
  back: "back h-12 rounded-lg border border-border bg-card px-4 font-[650] tracking-tight hover:border-input hover:bg-accent [&>.lucide]:stroke-[2.3]",
  toolbar:
    "h-10 rounded-lg border border-border bg-card px-4 text-sm font-[550] hover:border-input hover:bg-accent mobile:w-9 mobile:border-0 mobile:bg-transparent mobile:p-0 mobile:[&>span]:hidden",
  action:
    "subaction min-h-9 text-sm font-[550] text-primary enabled:hover:text-accent-foreground",
  index: [
    listIcons,
    "justify-start border-b px-1.5 py-2.75 text-left text-sm leading-[1.35] font-semibold wrap-anywhere hover:bg-accent hover:text-primary data-[lit=true]:bg-accent data-[lit=true]:text-primary *:data-[icon=inline-end]:w-3.75",
  ],
  control: "h-8 min-w-8 rounded-md enabled:hover:bg-accent",
};

export function Button({
  variant = "default",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return (
    <button
      data-slot="button"
      data-variant={variant}
      className={cn(
        "inline-flex items-center justify-center gap-2 disabled:cursor-default disabled:opacity-45",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

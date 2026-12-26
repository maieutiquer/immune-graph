import type { ComponentProps } from "react";

import { Button } from "./button";

export function Switch({
  checked,
  children,
  ...props
}: Omit<
  ComponentProps<"button">,
  "role" | "aria-checked" | "type" | "className"
> & { checked: boolean }) {
  return (
    <Button
      data-slot="switch"
      variant="row"
      className="group mt-2 mb-5.5 p-3.5"
      type="button"
      role="switch"
      aria-checked={checked}
      {...props}
    >
      {children}
      <span
        data-slot="switch-track"
        aria-hidden="true"
        className="ml-auto w-10 flex-none rounded-full bg-switch p-0.75 group-aria-checked:bg-primary"
      >
        <span
          data-slot="switch-thumb"
          className="block size-4 rounded-full bg-white group-aria-checked:ml-auto group-aria-checked:bg-card"
        />
      </span>
    </Button>
  );
}

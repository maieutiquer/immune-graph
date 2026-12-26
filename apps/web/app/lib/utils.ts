import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: { theme: { text: ["caption", "body"] } },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}

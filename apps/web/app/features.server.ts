export function commentaryAvailable(value: string | undefined) {
  if (value === undefined || value === "true") return true;
  if (value === "false") return false;
  throw new Error("COMMENTARY_ENABLED must be true or false");
}

// Only public presentation settings belong in loader data.
export const features = {
  commentary: commentaryAvailable(process.env.COMMENTARY_ENABLED),
};

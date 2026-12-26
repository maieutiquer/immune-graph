const key = "immune-routes:guest-commentary";

export function readGuestCommentary() {
  try {
    return localStorage.getItem(key) !== "false";
  } catch {
    return true;
  }
}

export function saveGuestCommentary(enabled: boolean) {
  try {
    localStorage.setItem(key, String(enabled));
  } catch {
    // The in-memory preference still works when storage is blocked or full.
  }
}

import { reply } from "./response-headers.server.ts";

// Compare the entire normalized choice, never arbitrary substrings. Keep
// password material local. This small list does not claim breach coverage.
const common = new Set([
  "passwordpassword",
  "password123456789",
  "password1234567890",
  "123456789012345",
  "1234567890123456",
  "12345678901234567890",
  "qwertyuiopasdfghjkl",
  "qwertyuiopasdfghjklzxcvbnm",
  "abcdefghijklmnopqrstuvwxyz",
  "correcthorsebatterystaple",
]);

function canonical(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s._-]/gu, "");
}

export function commonPassword(password: string, email: string) {
  const value = canonical(password);
  if (!value || common.has(value) || /^(.)\1+$/u.test(value)) return true;

  const [user = ""] = email.split("@");
  return ["immuneroutes", canonical(email), canonical(user)].some(
    (word) =>
      word &&
      value.startsWith(word) &&
      /^(?:\d{0,6}[!@#]?)$/.test(value.slice(word.length)),
  );
}

// Limit the three routes that can submit scrypt work. Check capacity before
// Better Auth consumes a reset code. Leave headroom in Node's worker pool.
let active = 0;
export async function passwordRequest(handle: () => Promise<Response>) {
  if (active >= 3) {
    const busy = reply(null, 429);
    busy.headers.set("Retry-After", "2");
    return busy;
  }
  active++;
  try {
    return await handle();
  } finally {
    active--;
  }
}

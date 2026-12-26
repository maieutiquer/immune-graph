export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type AccountData = {
  user: { name: string; email: string; commentary: boolean } | null;
  sessionTag?: string;
  place: string | null;
  google: boolean;
  passwordLogin: boolean;
  emailService: boolean;
  passkeys?: boolean;
};

export function isAccount(data: unknown): data is AccountData {
  return (
    isRecord(data) &&
    typeof data.google === "boolean" &&
    typeof data.passwordLogin === "boolean" &&
    typeof data.emailService === "boolean" &&
    (data.passkeys === undefined || typeof data.passkeys === "boolean") &&
    (data.user === null
      ? data.place === null && data.sessionTag === undefined
      : isRecord(data.user) &&
        typeof data.user.email === "string" &&
        typeof data.user.name === "string" &&
        typeof data.user.commentary === "boolean" &&
        typeof data.sessionTag === "string" &&
        data.sessionTag.length > 0 &&
        (data.place === null || typeof data.place === "string"))
  );
}

export type PasskeyLabel = { id: string; createdAt: string; label: string };
export function isPasskeyList(value: unknown): value is PasskeyLabel[] {
  return (
    Array.isArray(value) &&
    value.every(
      (key: unknown) =>
        isRecord(key) &&
        typeof key.id === "string" &&
        typeof key.createdAt === "string" &&
        typeof key.label === "string",
    )
  );
}

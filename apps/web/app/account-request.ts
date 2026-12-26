import { type AccountData, isAccount } from "./account-data";

export class AccountError extends Error {
  status: number;
  commonPassword: boolean;
  constructor(status: number, commonPassword = false) {
    super("Account request failed");
    this.status = status;
    this.commonPassword = commonPassword;
  }
}

export async function request(
  path: string,
  signal: AbortSignal,
  body?: object,
  sessionTag?: string,
) {
  const response = await fetch(path, {
    signal,
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(sessionTag && { "X-Account-Session": sessionTag }),
    },
    ...(body && {
      method: "POST",
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok)
    throw new AccountError(
      response.status,
      response.headers.get("X-Password-Rejected") === "common",
    );
  return response;
}

export async function getAccount(
  signal: AbortSignal,
  save?: object,
  sessionTag?: string,
): Promise<AccountData> {
  const response = await request("/api/account", signal, save, sessionTag);
  const data: unknown = await response.json();
  if (!isAccount(data)) throw new Error("Invalid account response");
  return data;
}

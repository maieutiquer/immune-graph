import type { Entry } from "@repo/knowledge-base";
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MessageCircleMore,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import {
  type AccountData,
  isAccount,
  isPasskeyList,
  isRecord,
  type PasskeyLabel,
} from "./account-data";
import { Dialog } from "./Controls";
import { readGuestCommentary, saveGuestCommentary } from "./guest-commentary";
import {
  type AtlasState,
  journeyStep,
  linkState,
  readState,
  type Study,
} from "./journey";

type Props = {
  enabled: boolean;
  commentaryAvailable: boolean;
  open: boolean;
  show: () => void;
  close: () => void;
  state: AtlasState;
  catalog: Record<string, Entry>;
  studies: Study[];
  resume: (state: AtlasState) => void;
  callbackError: boolean;
};

const googlePending = "immune-routes:google-pending";

const messages = {
  load: "Accounts are unavailable. You can still explore the atlas.",
  "sign-in/email":
    "We couldn’t sign you in. Check your email and password or use your original sign-in method.",
  "sign-up/email":
    "We couldn’t create your account. Check your details or try signing in.",
  "sign-in/social":
    "Google sign-in didn’t finish. Try again or use your original sign-in method.",
  passkeyLogin:
    "Passkey sign-in didn’t finish. Try again or choose another sign-in method.",
  passkeyList: "Couldn’t load your passkeys. Please try again.",
  passkeyAdd:
    "Couldn’t add a passkey. Check your password manager or try a different device.",
  passkeyRemove: "Couldn’t remove this passkey. Please try again.",
  "sign-out": "We couldn’t sign you out. Please try again.",
  "email-otp/verify-email":
    "Request a new code and enter the password you chose at signup. If you didn’t choose it, use Forgot password on the sign-in form.",
  "email-otp/send-verification-otp":
    "We couldn’t send another code. Please try again later.",
  "email-otp/request-password-reset":
    "We couldn’t request a reset code. Please try again later.",
  "email-otp/reset-password":
    "We couldn’t reset your password. Check the code or request a new one.",
  resume: "We couldn’t check your saved view. Please try again.",
  save: "We couldn’t save your place. Try again or sign back in.",
};

type Task = Exclude<keyof typeof messages, "load">;

const forms = {
  "sign-in/email": { title: "Sign in", submit: "Sign in" },
  "sign-up/email": { title: "Create account", submit: "Create account" },
  "email-otp/verify-email": {
    title: "Verify your email",
    submit: "Verify email",
  },
  "email-otp/request-password-reset": {
    title: "Reset password",
    submit: "Send reset code",
  },
  "email-otp/reset-password": {
    title: "Choose a new password",
    submit: "Reset password",
  },
};
type Form = keyof typeof forms;

class AccountError extends Error {
  status: number;
  commonPassword: boolean;
  constructor(status: number, commonPassword = false) {
    super("Account request failed");
    this.status = status;
    this.commonPassword = commonPassword;
  }
}

async function request(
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

const introClasses = "account-intro mt-0 mb-5 wrap-anywhere";
const labelClasses = "block font-[550]";
const detailClasses = "block text-caption text-muted-foreground";
const alertClasses = "mb-0 rounded-lg bg-error p-3 text-error-foreground";

type PasswordRejection = { message: string; clear: () => void };

function PasswordField({
  mode,
  rejection,
}: {
  mode: Form;
  rejection: PasswordRejection | undefined;
}) {
  const [visible, setVisible] = useState(false);
  const newPassword =
    mode === "sign-up/email" || mode === "email-otp/reset-password";
  return (
    <>
      <label className={labelClasses} htmlFor="account-password">
        {mode === "email-otp/reset-password"
          ? "New password"
          : mode === "email-otp/verify-email"
            ? "Confirm your signup password"
            : "Password"}
      </label>
      <div
        className="password-field relative"
        data-invalid={rejection ? true : undefined}
      >
        <Input
          id="account-password"
          className="mb-2 pr-14 font-normal"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={newPassword ? "new-password" : "current-password"}
          aria-invalid={rejection ? true : undefined}
          aria-describedby={
            rejection
              ? "password-error password-hint"
              : newPassword
                ? "password-hint"
                : undefined
          }
          onChange={rejection?.clear}
          minLength={15}
          maxLength={128}
          required
        />
        <Button
          type="button"
          variant="icon"
          className="absolute top-3.5 right-1.5"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {rejection && (
        <p
          id="password-error"
          role="alert"
          className="mt-0 mb-2 text-destructive"
        >
          {rejection.message}
        </p>
      )}
      {newPassword && (
        <small className={detailClasses} id="password-hint">
          Use 15–128 characters.
        </small>
      )}
    </>
  );
}

function Credentials({
  commentaryAvailable,
  mode,
  account,
  busy,
  email,
  setEmail,
  submissionFailed,
  passwordRejection,
  submit,
  social,
  switchForm,
}: {
  commentaryAvailable: boolean;
  mode: Form;
  account: AccountData;
  busy: boolean;
  email: string;
  setEmail: (value: string) => void;
  submissionFailed: boolean;
  passwordRejection: PasswordRejection | undefined;
  submit: (task: Task, payload: object) => void;
  social: () => void;
  switchForm: (mode: Form) => void;
}) {
  const create = mode === "sign-up/email";
  const login = mode === "sign-in/email";
  const verify = mode === "email-otp/verify-email";
  const reset = mode === "email-otp/reset-password";
  const needsCode = verify || reset;
  const introduction = (
    <>
      <p id="account-intro" className={introClasses}>
        {commentaryAvailable
          ? "Save your place and keep cast commentary on or off across devices."
          : "Save your place across devices."}
      </p>
      <p className="text-caption text-muted-foreground [&_a]:text-primary [&_a]:underline">
        Read our <a href="/privacy">Privacy Policy</a> and{" "}
        <a href="/terms">Terms of Service</a> before signing in or creating an
        account.
      </p>
      {account.google && (
        <Button variant="outline" onClick={social} disabled={busy}>
          <span aria-hidden="true" className="text-[19px] font-[750]">
            G
          </span>
          Continue with Google
        </Button>
      )}
      {login &&
        account.passkeys &&
        typeof PublicKeyCredential !== "undefined" && (
          <Button
            variant="outline"
            className="mt-2.5"
            disabled={busy}
            onClick={() => submit("passkeyLogin", {})}
          >
            <KeyRound className="text-primary" />
            Sign in with a passkey
          </Button>
        )}
    </>
  );
  if (!account.passwordLogin) return introduction;
  return (
    <>
      {(create || login) && introduction}
      {mode === "email-otp/request-password-reset" && (
        <p id="account-intro" className={introClasses}>
          Enter your account email to request a six-digit reset code.
        </p>
      )}
      {needsCode && (
        <p id="account-intro" className={introClasses}>
          Check <strong>{email}</strong> for a six-digit code. Codes expire in
          five minutes.
        </p>
      )}
      {(account.google || (account.passkeys && login)) && (create || login) && (
        <div className="my-4.5 flex items-center gap-3 text-caption text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or use email
          <span className="h-px flex-1 bg-border" />
        </div>
      )}
      <form
        method="post"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          const values = new FormData(event.currentTarget);
          const name = values.get("name");
          submit(mode, {
            email: email.trim(),
            ...(create && typeof name === "string" && { name: name.trim() }),
            ...(needsCode && { otp: values.get("otp") }),
            ...((create || login || needsCode) && {
              password: values.get("password"),
            }),
          });
        }}
      >
        <fieldset disabled={busy}>
          {create && (
            <label className={labelClasses} htmlFor="account-name">
              Name
              <Input
                className="font-normal"
                id="account-name"
                name="name"
                autoComplete="name"
                maxLength={80}
                pattern=".*\S.*"
                required
              />
            </label>
          )}
          {needsCode ? (
            <label className={labelClasses} htmlFor="account-otp">
              Verification code
              <Input
                className="text-center text-[20px] font-normal tracking-[0.45em] tabular-nums"
                id="account-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                required
              />
            </label>
          ) : (
            <label className={labelClasses} htmlFor="account-email">
              Email
              <Input
                className="font-normal"
                id="account-email"
                name="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => {
                  // Screening also checks the email address and its local part.
                  passwordRejection?.clear();
                  setEmail(event.currentTarget.value);
                }}
                required
              />
            </label>
          )}
          {(login || create || needsCode) && (
            <PasswordField
              key={mode}
              mode={mode}
              rejection={passwordRejection}
            />
          )}
          {login && account.emailService && (
            <Button
              type="button"
              variant="link"
              className="-mt-1 -mb-1.75 ml-auto flex text-caption"
              onClick={() => switchForm("email-otp/request-password-reset")}
            >
              Forgot password?
            </Button>
          )}
          <Button type="submit" className="mt-4 text-body">
            {forms[mode].submit}
            <ArrowRight />
          </Button>
        </fieldset>
      </form>
      {needsCode && (
        <Button
          variant="link"
          className="mt-3 -mb-2.5 w-full"
          disabled={busy}
          onClick={() =>
            verify
              ? submit("email-otp/send-verification-otp", {
                  email: email.trim(),
                  type: "email-verification",
                })
              : submit("email-otp/request-password-reset", {
                  email: email.trim(),
                })
          }
        >
          Resend code
        </Button>
      )}
      {login && account.emailService && submissionFailed && email && (
        <Button
          variant="link"
          className="mt-3 -mb-2.5 w-full"
          disabled={busy}
          onClick={() => switchForm("email-otp/verify-email")}
        >
          Enter verification code
        </Button>
      )}
      <p className="mt-3.5 -mb-1.75 text-center">
        {create
          ? "Already have an account?"
          : login
            ? "New to Immune Routes?"
            : ""}{" "}
        <Button
          variant="link"
          disabled={busy}
          onClick={() => switchForm(login ? "sign-up/email" : "sign-in/email")}
        >
          {login ? "Create account" : create ? "Sign in" : "Back to sign in"}
        </Button>
      </p>
    </>
  );
}

function AccountPrivacy() {
  return (
    <details>
      <summary>Account privacy and deletion</summary>
      <p>
        Guest commentary choices stay in this browser. For accounts, we store
        your name, email, sign-in details, cast commentary preference and any
        bookmark you save. Depending on how you sign in, this includes a
        password hash, Google account ID and profile image URL, or passkey
        public keys and device details. Older accounts may still have Google
        sign-in tokens.
      </p>
      <p>
        A cookie keeps you signed in. Sessions may include your browser and
        device information. We store verification records and use hashed
        identifiers to limit abuse. Hosting logs may include your IP address.
        Google Cloud hosts the app, Neon stores the data, Google handles Google
        sign-in and Resend delivers email codes.
      </p>
      <p>
        For deletion, see{" "}
        <a className="text-primary underline" href="/contact#privacy">
          private contact options
        </a>
        . The operator verifies ownership and deletes the account manually.
        Never send a password or code. We keep seven daily encrypted backups
        locally and in iCloud. Earlier copies may remain until they rotate out.
        Separate upgrade backups may last longer.
      </p>
    </details>
  );
}

function Passkeys({
  keys,
  busy,
  submit,
}: {
  keys: PasskeyLabel[] | null;
  busy: boolean;
  submit: (task: Task, payload?: object) => void;
}) {
  const [removing, setRemoving] = useState("");
  return (
    <div className="mt-3">
      {keys === null ? (
        <Button
          variant="outline"
          className="mt-2.5"
          disabled={busy}
          onClick={() => submit("passkeyList")}
        >
          <KeyRound className="text-primary" /> Manage passkeys
        </Button>
      ) : (
        <>
          <h3 className="mt-2">Passkeys</h3>
          <p>
            Use your device lock or password manager to sign in. Keep another
            sign-in method available.
          </p>
          {keys.map(({ id, label, createdAt }) => (
            <div
              className="flex flex-wrap items-center gap-2 border-t border-border py-2.25"
              key={id}
            >
              <span className="flex-[1_1_160px]">
                <strong>{label}</strong>
                <small className={detailClasses}>
                  Added{" "}
                  <time dateTime={createdAt}>
                    {new Date(createdAt).toLocaleString()}
                  </time>
                </small>
              </span>
              {removing === id ? (
                <>
                  <Button
                    variant="ghost"
                    className="min-h-9 px-1.5 text-primary"
                    disabled={busy}
                    onClick={() => setRemoving("")}
                  >
                    Keep
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-9 px-1.5 text-destructive"
                    disabled={busy}
                    onClick={() => submit("passkeyRemove", { id })}
                  >
                    Confirm removal
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  className="min-h-9 px-1.5 text-destructive"
                  disabled={busy}
                  onClick={() => setRemoving(id)}
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          {typeof PublicKeyCredential !== "undefined" ? (
            <Button
              variant="outline"
              className="mt-2.5"
              disabled={busy}
              onClick={() => submit("passkeyAdd")}
            >
              <KeyRound className="text-primary" /> Add a passkey
            </Button>
          ) : (
            <p>This browser can’t create passkeys.</p>
          )}
        </>
      )}
    </div>
  );
}

export function useAccount({
  enabled,
  commentaryAvailable,
  open,
  show,
  close,
  state,
  catalog,
  studies,
  resume,
  callbackError,
}: Props) {
  const [account, setAccount] = useState<AccountData | null>(null);
  // Keep the last confirmed presentation while rechecking the cookie. The
  // profile itself is cleared immediately, even when the network is down.
  const guestCommentary = useRef(true);
  const [commentaryEnabled, setCommentaryEnabled] = useState<boolean>();
  useEffect(() => {
    if (!commentaryAvailable) return;
    guestCommentary.current = readGuestCommentary();
    if (!enabled) setCommentaryEnabled(guestCommentary.current);
  }, [enabled, commentaryAvailable]);
  const [pendingCommentary, setPendingCommentary] = useState<boolean>();
  const [commentaryError, setCommentaryError] = useState("");
  const savingCommentary = useRef<Promise<void> | null>(null);
  const [mode, setMode] = useState<Form>("sign-in/email");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [working, setBusy] = useState(enabled);
  const busy = working || pendingCommentary !== undefined;
  const [saved, setSaved] = useState(false);
  const [keys, setKeys] = useState<PasskeyLabel[] | null>(null);
  const [error, setError] = useState<string | { passwordMessage: string }>(
    callbackError ? messages["sign-in/social"] : "",
  );
  const active = useRef<AbortController | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const [revision, setRevision] = useState(0);
  const [, setParams] = useSearchParams();

  function receiveAccount(data: AccountData) {
    setAccount(data);
    setCommentaryEnabled(data.user?.commentary ?? guestCommentary.current);
  }

  // The dialog already owns the error. Keep reloads and shared URLs clean.
  useEffect(() => {
    if (callbackError)
      setParams(linkState(state), { replace: true, preventScrollReset: true });
  }, [callbackError, setParams, state]);

  // Share only an invalidation, never a profile, bookmark or session tag.
  // Discard pending results before clearing the dialog and checking the cookie.
  function invalidate() {
    active.current?.abort();
    setCommentaryError("");
    setAccount(null);
    setEmail("");
    setSaved(false);
    switchForm("sign-in/email");
    setBusy(true);
    setRevision((value) => value + 1);
  }

  useEffect(() => {
    if (!enabled || typeof BroadcastChannel === "undefined") return;
    const updates = new BroadcastChannel("immune-routes:account");
    channel.current = updates;
    updates.onmessage = invalidate;
    // A redirect replaces the document. Consume a tab-local flag once on
    // return, even if the landing page cannot load its own account.
    try {
      if (sessionStorage.getItem(googlePending)) {
        sessionStorage.removeItem(googlePending);
        updates.postMessage(null);
      }
    } catch {
      // Storage may be disabled. Other tabs still recheck on return.
    }
    return () => {
      channel.current = null;
      updates.close();
    };
  }, [enabled]);

  // A frozen tab can miss broadcasts. Leave anonymous forms alone when
  // someone returns from looking up their email code in another tab.
  useEffect(() => {
    if (!account?.user) return;
    function returned() {
      if (!document.hidden) invalidate();
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) invalidate();
    }
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("pageshow", restored);
    if (!busy) window.addEventListener("focus", returned);
    return () => {
      document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("focus", returned);
    };
  }, [account, busy]);

  // Recheck the cookie when opening or leaving the dialog, including if
  // another tab has switched accounts or a sign-out request was interrupted.
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    async function refresh() {
      try {
        // Closing the dialog must neither cancel a save nor read ahead of it.
        if (savingCommentary.current) await savingCommentary.current;
        if (signal.aborted) return;
        const data = await getAccount(signal);
        if (signal.aborted) return;
        setKeys(null);
        receiveAccount(data);
        if (data.user) setError("");
      } catch {
        if (!signal.aborted) {
          setAccount(null);
          setCommentaryEnabled(
            (previous) => previous ?? guestCommentary.current,
          );
        }
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    }
    void refresh();
    return () => active.current?.abort();
  }, [enabled, open, revision]);

  function switchForm(next: Form, message = "") {
    setError("");
    setKeys(null);
    setNotice(message);
    setMode(next);
  }

  async function run(task: Task, payload?: object) {
    setCommentaryError("");
    const sessionTag = account?.sessionTag;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    setSaved(false);
    setError("");
    setNotice("");
    const failure =
      task === "sign-in/email" && account?.emailService
        ? messages[task] + " Make sure you’ve verified your email."
        : messages[task];
    try {
      if (task === "passkeyLogin" || task === "passkeyAdd") {
        const { performPasskey } = await import("./passkey.client");
        const status = await performPasskey(
          task === "passkeyAdd",
          signal,
          sessionTag,
        );
        if (status) throw new AccountError(status);
      }
      if (
        task === "passkeyList" ||
        task === "passkeyAdd" ||
        task === "passkeyRemove"
      ) {
        if (task === "passkeyRemove")
          await request(
            "/api/auth/passkey/delete-passkey",
            signal,
            payload,
            sessionTag,
          );
        const response = await request(
          "/api/auth/passkey/list-user-passkeys",
          signal,
          undefined,
          sessionTag,
        );
        const list: unknown = await response.json();
        if (!isPasskeyList(list)) throw new Error("Invalid passkey list");
        if (signal.aborted) return;
        setKeys(list);
        if (task === "passkeyAdd")
          setNotice("Passkey added. You can use it next time you sign in.");
        if (task === "passkeyRemove")
          setNotice(
            "Passkey removed from this account. You can also delete it in your password manager.",
          );
        return;
      }
      if (task !== "save" && task !== "resume" && task !== "passkeyLogin") {
        const response = await request(
          "/api/auth/" + task,
          signal,
          payload,
          sessionTag,
        );
        if (signal.aborted) return;
        if (task === "email-otp/reset-password")
          channel.current?.postMessage(null);
        // Hosted email flows exchange codes only through POST bodies.
        if (task === "sign-up/email" && account?.emailService) {
          switchForm(
            "email-otp/verify-email",
            "If this is a new account, enter the verification code below. Already registered? Use your original sign-in method.",
          );
          return;
        }
        if (task === "email-otp/send-verification-otp") {
          setNotice(
            "If your account needs verification, check your inbox for a new code.",
          );
          return;
        }
        if (task === "email-otp/request-password-reset") {
          switchForm(
            "email-otp/reset-password",
            "If the email matches an account, check your inbox for a reset code.",
          );
          return;
        }
        if (
          task === "email-otp/verify-email" ||
          task === "email-otp/reset-password"
        ) {
          switchForm(
            "sign-in/email",
            task === "email-otp/verify-email"
              ? "Email verified. You can now sign in."
              : "Password updated. Sign in with your new password.",
          );
          return;
        }
        if (task === "sign-in/social") {
          const result: unknown = await response.json();
          if (!isRecord(result) || typeof result.url !== "string")
            throw new Error("Invalid sign-in response");
          const url = new URL(result.url);
          if (
            url.protocol !== "https:" ||
            url.origin !== "https://accounts.google.com" ||
            url.username ||
            url.password
          )
            throw new Error("Unexpected sign-in destination");
          if (signal.aborted) return;
          try {
            sessionStorage.setItem(googlePending, "1");
          } catch {
            // Do not require web storage for Google sign-in.
          }
          window.location.assign(url.href);
          return;
        }
      }
      if (task === "resume" || task === "sign-out") {
        // Never keep a private view while confirming a bookmark or after
        // sign-out, even if the following account read stalls or fails.
        setAccount(null);
        if (task === "sign-out") setCommentaryEnabled(guestCommentary.current);
        setKeys(null);
        setEmail("");
        setMode("sign-in/email");
      }
      if (task !== "save" && task !== "resume")
        channel.current?.postMessage(null);
      const data = await getAccount(
        signal,
        task === "save" ? payload : undefined,
        task === "save" ? sessionTag : undefined,
      );
      if (signal.aborted) return;
      if (task === "resume") {
        if (!sessionTag || data.sessionTag !== sessionTag)
          throw new AccountError(412);
        if (data.place !== null)
          resume(readState(new URLSearchParams(data.place), catalog, studies));
      }
      if (data.sessionTag !== sessionTag) setKeys(null);
      receiveAccount(data);
      if (task === "sign-out") {
        if (!data.user) close();
        else setError(failure);
      } else if (!data.user) {
        setError(failure);
      } else if (task === "save") setSaved(true);
    } catch (reason) {
      if (signal.aborted) return;
      if (
        sessionTag &&
        reason instanceof AccountError &&
        [401, 412].includes(reason.status)
      ) {
        // Discard the old profile and passkeys. Never replay a rejected action.
        setAccount(null);
        setEmail("");
        switchForm("sign-in/email");
        const current = await getAccount(signal).catch(() => null);
        if (signal.aborted) return;
        if (current) receiveAccount(current);
        setError(
          "Your session changed. Check the account before trying again.",
        );
      } else if (
        reason instanceof AccountError &&
        reason.commonPassword &&
        (task === "sign-up/email" || task === "email-otp/reset-password")
      )
        setError({
          passwordMessage:
            "That password is too easy to guess. Choose a unique password or use a password manager.",
        });
      else if (reason instanceof AccountError && reason.status === 429)
        setError("Too many attempts. Please wait before trying again.");
      else if (
        reason instanceof AccountError &&
        reason.status === 409 &&
        task === "passkeyAdd"
      )
        setError(
          "You can have up to 10 passkeys. Remove an old passkey before adding another.",
        );
      else if (
        reason instanceof AccountError &&
        [401, 403].includes(reason.status) &&
        (task === "passkeyAdd" || task === "passkeyRemove")
      )
        setError(
          "To change passkeys, sign out and sign back in. Make the change within five minutes of signing in.",
        );
      else setError(failure);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  const user = account?.user;
  function toggleCommentary() {
    if (busy) return;
    setCommentaryError("");
    const commentary = !commentaryEnabled;
    if (!user) {
      if (enabled && !account)
        setCommentaryError(
          "Accounts are unavailable. This change only applies here.",
        );
      else {
        guestCommentary.current = commentary;
        saveGuestCommentary(commentary);
      }
      setCommentaryEnabled(commentary);
      return;
    }
    const sessionTag = account.sessionTag;
    // Ignore an older refresh from closing the dialog. Only the session
    // that initiated the change may consume the result.
    active.current?.abort();
    setPendingCommentary(commentary);
    savingCommentary.current = getAccount(
      AbortSignal.timeout(10000),
      { commentary },
      sessionTag,
    )
      .then((data) => {
        if (
          data.sessionTag !== sessionTag ||
          data.user?.commentary !== commentary
        )
          throw new AccountError(412);
        setAccount((current) =>
          current?.sessionTag === sessionTag ? data : current,
        );
        setCommentaryEnabled(commentary);
      })
      .catch((reason: unknown) => {
        if (
          reason instanceof AccountError &&
          [401, 412].includes(reason.status)
        ) {
          invalidate();
          setCommentaryError(
            "Your session changed. Check your account and try again.",
          );
        } else {
          setCommentaryError(
            "Couldn’t save cast commentary. Please try again.",
          );
        }
      })
      .finally(() => {
        savingCommentary.current = null;
        setPendingCommentary(undefined);
      });
  }
  const bookmark =
    account?.place == null
      ? null
      : readState(new URLSearchParams(account.place), catalog, studies);
  const title = user ? "Your account" : forms[mode].title;
  const label = user ? "Account" : "Sign in";

  // Mute immediately. Wait for confirmation before offering replies.
  const showCommentary =
    commentaryAvailable &&
    commentaryEnabled === true &&
    pendingCommentary !== false;
  const commentary =
    !commentaryAvailable || commentaryEnabled === undefined
      ? null
      : {
          enabled: showCommentary,
          toggle: toggleCommentary,
          disabled: busy,
        };
  const controls = (
    <>
      <Button
        variant="account"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => {
          switchForm("sign-in/email");
          setCommentaryError("");
          setEmail("");
          setAccount(null);
          setBusy(enabled);
          setSaved(false);
          show();
        }}
      >
        <UserRound />
        <span>{label}</span>
      </Button>
      {open && (
        <Dialog
          key={account ? title : "loading"}
          describedBy={account && !user ? "account-intro" : undefined}
          title={title}
          mascot={showCommentary}
          close={() => {
            active.current?.abort();
            setEmail("");
            close();
          }}
        >
          <div
            className="account-content text-sm [&_p]:text-sm [&_p]:leading-[1.65]"
            aria-busy={busy}
          >
            {notice && (
              <output className="account-notice mb-3.5 block rounded-lg bg-success p-3 text-success-foreground">
                {notice}
              </output>
            )}
            {!account ? (
              <output>{busy ? "Checking your account…" : messages.load}</output>
            ) : user ? (
              <>
                <div className="mb-5.5 flex items-center gap-3.5 border-b border-border pt-1 pb-5 wrap-anywhere">
                  <UserRound />
                  <span>
                    <strong className="text-base">{user.name}</strong>
                    <small className={detailClasses}>{user.email}</small>
                  </span>
                </div>
                {commentaryAvailable && (
                  <Switch
                    aria-label="Cast commentary"
                    checked={
                      pendingCommentary ?? commentaryEnabled ?? user.commentary
                    }
                    disabled={busy}
                    onClick={toggleCommentary}
                  >
                    <MessageCircleMore
                      data-icon="inline-start"
                      className="w-4.25"
                    />
                    <span>
                      <strong>Cast commentary</strong>
                      <small className={detailClasses}>
                        Jokes and replies across all your devices
                      </small>
                    </span>
                  </Switch>
                )}
                <h3 className="mt-2">Private bookmark</h3>
                {bookmark ? (
                  <Button
                    variant="row"
                    className="mt-2 p-3.5"
                    aria-label="Resume saved view"
                    disabled={busy}
                    onClick={() => void run("resume")}
                  >
                    <Bookmark data-icon="inline-start" className="w-4.25" />
                    <div>
                      <strong>Resume saved view</strong>
                      <small className={detailClasses}>
                        Step {bookmark.step} ·{" "}
                        {catalog[bookmark.topic]?.title ||
                          studies.find((study) => study.id === bookmark.journey)
                            ?.title ||
                          journeyStep(bookmark.step).title}
                      </small>
                    </div>
                    <ChevronRight data-icon="inline-end" />
                  </Button>
                ) : (
                  <p>
                    Save your current view and journey step here. The server
                    checks quiz answers without saving them.
                  </p>
                )}
                <Button
                  className="mt-4 text-body"
                  disabled={busy}
                  onClick={() =>
                    void run("save", { place: linkState(state).toString() })
                  }
                >
                  <Bookmark />
                  Save my place
                </Button>
                {saved && (
                  <output className="flex items-center justify-center gap-2 text-primary">
                    <Check /> Place saved.
                  </output>
                )}
                {account.passkeys && (
                  <Passkeys
                    keys={keys}
                    busy={busy}
                    submit={(task, body) => void run(task, body)}
                  />
                )}
                <Button
                  variant="ghost"
                  className="mx-auto mt-3.5 -mb-1.5 flex min-h-10 text-secondary-foreground"
                  disabled={busy}
                  onClick={() => void run("sign-out", {})}
                >
                  <LogOut /> Sign out
                </Button>
              </>
            ) : (
              <Credentials
                commentaryAvailable={commentaryAvailable}
                mode={mode}
                account={account}
                email={email}
                setEmail={setEmail}
                submissionFailed={Boolean(error)}
                passwordRejection={
                  typeof error === "string"
                    ? undefined
                    : {
                        message: error.passwordMessage,
                        clear: () => setError(""),
                      }
                }
                busy={busy}
                submit={(task, credentials) => void run(task, credentials)}
                switchForm={switchForm}
                social={() => {
                  const view = "/?" + linkState(state).toString();
                  void run("sign-in/social", {
                    provider: "google",
                    callbackURL: view,
                    errorCallbackURL: view,
                    disableRedirect: true,
                  });
                }}
              />
            )}
            {typeof error === "string" && error && account && (
              <p role="alert" className={alertClasses}>
                {error}
              </p>
            )}
            {commentaryError && (
              <p role="alert" className={alertClasses}>
                {commentaryError}
              </p>
            )}
            <AccountPrivacy />
          </div>
        </Dialog>
      )}
    </>
  );
  return { controls, commentary, commentaryError };
}

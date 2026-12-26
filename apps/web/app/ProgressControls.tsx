import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { AccountError, getAccount, request } from "./account-request";
import {
  applyProgress,
  isSavedProgress,
  type Progress,
  type ProgressChange,
  type SavedProgress,
  startProgress,
} from "./progress";

const key = "immune-routes:guest-progress";
const endpoint = "/api/account?progress";
const guest = "guest";

type Operation =
  | { action: "enable" }
  | { action: "clear"; generation: string }
  | { change: ProgressChange; generation: string };

function deviceProgress(operation?: Operation) {
  const raw = localStorage.getItem(key);
  const current: unknown = raw === null ? null : JSON.parse(raw);
  if (current !== null && !isSavedProgress(current))
    throw new Error("Unreadable progress");
  if (!operation) return current;
  if ("change" in operation || operation.action === "clear") {
    if (!current || current.generation !== operation.generation) return current;
    if ("change" in operation) {
      const next = applyProgress(current, operation.change);
      if (next !== current) localStorage.setItem(key, JSON.stringify(next));
      return next;
    }
    localStorage.removeItem(key);
    return null;
  }
  if (current) return current;
  const next = startProgress();
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}

async function sync(owner: string, operation?: Operation) {
  if (owner === guest) return deviceProgress(operation);
  const response = await request(
    endpoint,
    AbortSignal.timeout(10000),
    operation,
    owner,
  );
  const data: unknown = await response.json();
  if (data !== null && !isSavedProgress(data))
    throw new Error("Invalid progress response");
  return data;
}

type Snapshot = { owner: string; data: SavedProgress | null; error?: string };
type ProgressControls = {
  identified: boolean;
  data: Progress | null;
  record: (change: ProgressChange) => void;
  settings: React.ReactNode;
};

export function useProgress(owner: string | null): ProgressControls {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [saving, setSaving] = useState(false);
  const queue = useRef(Promise.resolve());
  const confirmed = useRef<Snapshot | null>(null);
  const current = owner && owner === snapshot?.owner ? snapshot : null;
  const data = current?.data ?? null;
  const generation = data?.generation;

  // Serialize writes so fast navigation cannot undo the newest checkpoint.
  // Never send guest data or a full client-authored snapshot to an account.
  const submit = useMemo(() => {
    return (op?: Operation) => {
      if (!owner) return;
      const setting = op && "action" in op;
      queue.current = queue.current.then(async () => {
        try {
          // A step change and its reading effect can describe the same visit.
          // Compare when the write reaches the queue, after earlier saves.
          const saved = confirmed.current;
          if (
            op &&
            "change" in op &&
            saved?.owner === owner &&
            saved.data?.generation === op.generation &&
            applyProgress(saved.data, op.change) === saved.data
          )
            return;
          const result = await sync(owner, op);
          confirmed.current = { owner, data: result };
          setSnapshot(confirmed.current);
        } catch (error) {
          confirmed.current = null;
          if (
            error instanceof AccountError &&
            [401, 412, 409].includes(error.status)
          ) {
            setSnapshot({
              owner,
              data: null,
              error: "Progress settings changed. Reload before saving again.",
            });
          } else {
            setSnapshot((previous) => ({
              owner,
              data: previous?.owner === owner ? previous.data : null,
              error:
                owner === guest
                  ? "Progress storage is unavailable. Check this browser’s site settings."
                  : "Couldn’t sync progress. Check your connection and reload.",
            }));
          }
        } finally {
          if (setting) setSaving(false);
        }
      });
    };
  }, [owner]);

  useEffect(() => {
    submit();
    if (owner !== guest) return;
    const updated = (event: StorageEvent) => {
      if (event.key === null || event.key === key) submit();
    };
    const restore = () => submit();
    window.addEventListener("storage", updated);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("storage", updated);
      window.removeEventListener("pageshow", restore);
    };
  }, [owner, submit]);

  // Only buffer visits for an identified owner while the initial opt-in
  // request is pending. A session switch or disabled response drops the buffer.
  const pending = useRef<ProgressChange[]>([]);
  const loading = !!owner && !current;
  useEffect(() => {
    pending.current = [];
  }, [owner]);
  useEffect(() => {
    if (loading) return;
    const changes = pending.current;
    pending.current = [];
    if (generation) {
      for (const change of changes) submit({ generation, change });
    }
  }, [loading, generation, submit]);
  const record = useMemo(
    () => (change: ProgressChange) => {
      if (generation) submit({ generation, change });
      else if (loading) pending.current.push(change);
    },
    [loading, generation, submit],
  );

  const settings = current && (
    <ProgressSetting
      key={generation ?? current.owner}
      current={current}
      submit={(op) => {
        setSaving(true);
        submit(op);
      }}
      saving={saving}
    />
  );
  return { data, record, settings, identified: !!owner };
}

function ProgressSetting({
  current,
  submit,
  saving,
}: {
  current: Snapshot;
  submit: (operation: Operation) => void;
  saving: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const local = current.owner === guest;
  const data = current.data;
  const generation = data?.generation;
  return (
    <section className="my-4 rounded-xl border border-border bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground">
      <strong className="block text-foreground">Learning progress</strong>
      <p className="my-2">
        {data
          ? local
            ? "Saving in this browser. Anyone using it as a guest can see your progress."
            : "Saving to this account across devices."
          : local
            ? "Save visited topics and journey steps in this browser. Anyone using it as a guest can see them."
            : "Save visited topics and journey steps to this account across devices. Guest history stays separate."}{" "}
        Your progress excludes quiz answers.
      </p>
      {current.error && <p role="alert">{current.error}</p>}
      {generation ? (
        confirm ? (
          <>
            <p>
              Stop saving and erase{" "}
              {local
                ? "guest progress in this browser"
                : "progress from this account"}
              ? This cannot be undone.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button
                type="button"
                variant="link"
                disabled={saving}
                onClick={() => {
                  setConfirm(false);
                  submit({ action: "clear", generation });
                }}
              >
                Erase progress
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setConfirm(false)}
              >
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <Button
            type="button"
            variant="link"
            disabled={saving}
            onClick={() => setConfirm(true)}
          >
            Stop and clear progress
          </Button>
        )
      ) : (
        <Button
          type="button"
          variant="link"
          disabled={saving || !!current.error}
          onClick={() => submit({ action: "enable" })}
        >
          {local ? "Remember progress on this device" : "Sync my progress"}
        </Button>
      )}
    </section>
  );
}

// The public guide has no account dialog. Resolve the cookie before reading
// either store and discard the displayed history when another tab signs out.
export function useGuideProgress(accountsEnabled = true) {
  const [owner, setOwner] = useState<string | null>(null);
  useEffect(() => {
    if (!accountsEnabled) return;
    let active: AbortController | undefined;
    function refresh() {
      setOwner(null);
      active?.abort();
      const controller = new AbortController();
      active = controller;
      void getAccount(controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setOwner(result.sessionTag ?? guest);
        })
        .catch(() => {
          /* The guide remains available without private data. */
        });
    }
    refresh();
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("immune-routes:account");
    if (channel) channel.onmessage = refresh;
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      active?.abort();
      channel?.close();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [accountsEnabled]);
  return useProgress(accountsEnabled ? owner : guest);
}

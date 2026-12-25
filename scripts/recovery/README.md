# Account recovery

After changing migrations, grants or recovery tools, run `bash scripts/recovery/setup.sh staging update-tools` from the trusted workspace root on the operator Mac with dependencies installed and Docker running. Both jobs share the installed tools. Setup provisions an empty disposable PostgreSQL 19 database using the local migration command and saves its schema, grants and Drizzle history in `template.dump`. Scheduled jobs run independently of the checkout.

Every schema table must have an explicit [runtime and backup policy](../../apps/web/app/table-policy.server.ts). Put durable tables in foreign-key order and keep the installed script’s `durable` array in the same order. Run `pnpm run test:email` to check restricted roles and `pnpm run test:recovery` to verify the selection and drill with synthetic data. When adding a durable table, migrate **both** databases first and rerun `bash scripts/recovery/setup.sh <environment> prepare` for each environment with the direct owner URL on stdin. The installer updates both jobs, so coordinate the change and verify a fresh archive from each. Retain the matching schema, tools and image pin for older archives.

The job logs a size warning at 48 MiB and refuses exports above 64 MiB. Check the transfer budget and restore container capacity before raising either limit.

A completed export that fails verification stays local in `unverified.dump.age`. The hourly job retries it that UTC day and replaces it on the next successful export. It never counts as a verified copy. After 36 hours without a recent verified backup, a failed scheduled run logs a warning and requests a Mac notification at most once per day per environment. Notifications depend on macOS permissions and the Mac being awake and signed in.

## Verify an archive offline

Use the matching environment and identity. The drill runs in a network-isolated container with temporary memory-backed storage and discards the restored database.

```bash
root="$HOME/Library/Application Support/Immune Routes/Recovery"
target=staging
archive="$root/$target/$(date -u +%F).dump.age"
bash "$root/backup.sh" "$target" verify "$archive"
```

Keep the original filename for `pre-migration.dump.age`, the only snapshot allowed to omit passkeys. If an iCloud copy differs, routine retries stop before replacement or pruning. Verify both copies separately. Only an explicit `refresh` can replace today's iCloud copy with a newly exported archive that passed the drill.

## Recover to a replacement database

1. Verify the archive first. Provision a **fresh** PostgreSQL 19 target with the matching release's `pnpm db:provision <environment>`. Keep the direct owner URL on stdin and send the generated runtime URL to private storage. Keep the replacement out of service during recovery.
2. With the restricted runtime login, use the same table selection and `pg_restore` flags as the [drill](./backup.sh). Decrypt only into private temporary memory-backed storage. Order the `TABLE DATA` entries from `pg_restore --list` as `public.user`, `public.account`, `public.passkey`. Pass that list to `pg_restore --use-list` with `--data-only --single-transaction --no-owner --no-acl`. Keep constraints enabled. Never import archive DDL or the local drill template into the hosted database.
3. Check account counts and empty session, verification and rate-limit tables. Run `pnpm db:migrate <environment>` with the direct owner URL on stdin to validate migration history and grants. Verify readiness with the restricted runtime login before switching traffic. Users must sign in again.

# Account recovery

After changing migrations, grants or recovery tools, run `bash scripts/recovery/setup.sh staging update-tools` from the trusted workspace root on the operator Mac with dependencies installed and Docker running. Both jobs share the installed tools. Setup provisions an empty disposable PostgreSQL 19 database using the local migration command and saves its schema, grants and Drizzle history in `template.dump`. Scheduled jobs run independently of the checkout.

## Verify an archive offline

Use the matching environment and identity. The drill runs in a network-isolated container with temporary memory-backed storage and discards the restored database.

```bash
root="$HOME/Library/Application Support/Immune Graph/Recovery"
target=staging
archive="$root/$target/$(date -u +%F).dump.age"
bash "$root/backup.sh" "$target" verify "$archive"
```

Keep the original filename for `pre-migration.dump.age`, the only snapshot allowed to omit passkeys. If an iCloud copy differs, routine retries stop before replacement or pruning. Verify both copies separately. Only an explicit `refresh` can replace today's iCloud copy with a newly exported archive that passed the drill.

## Recover to a replacement database

1. Verify the archive first. Provision a **fresh** PostgreSQL 19 target with the matching release's `pnpm db:provision <environment>`. Keep the direct owner URL on stdin and send the generated runtime URL to private storage. Keep the replacement out of service during recovery.
2. With the restricted runtime login, use the same table selection and `pg_restore` flags as the [drill](./backup.sh). Decrypt only into private temporary memory-backed storage. Order the `TABLE DATA` entries from `pg_restore --list` as `public.user`, `public.account`, `public.passkey`. Pass that list to `pg_restore --use-list` with `--data-only --single-transaction --no-owner --no-acl`. Keep constraints enabled. Never import archive DDL or the local drill template into the hosted database.
3. Check account counts and empty session, verification and rate-limit tables. Run `pnpm db:migrate <environment>` with the direct owner URL on stdin to validate migration history and grants. Verify readiness with the restricted runtime login before switching traffic. Users must sign in again.

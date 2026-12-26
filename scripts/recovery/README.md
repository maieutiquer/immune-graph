# Account recovery

The [optional cloud export](./cloud/README.md) provides a second daily copy and upload alerts while the Mac is asleep. Keep both paths and their reader credentials separate.

Fetch main and use a clean, trusted checkout at `origin/main` when installing tools. The installer checks the local tracking ref so recovery does not require network access to GitHub. After changing migrations, grants or recovery tools, run `bash scripts/recovery/setup.sh staging update-tools` from the trusted workspace root on the operator Mac with dependencies installed and Docker running. Both jobs share the installed tools. Setup provisions an empty disposable PostgreSQL 19 database using the local migration command and saves its schema, grants and Drizzle history in `template.dump`. Scheduled jobs run independently of the checkout.

Every schema table must have an explicit [runtime and backup policy](../../apps/web/app/table-policy.server.ts). Put durable tables in foreign-key order and keep the `durable` lists in `backup.sh` and `export.sh` in the same order. Update the sorted inventory in `export.sh` for all new tables. An unexpected table stops exports even if the backup reader cannot read it. Run `pnpm run test:email` to check restricted roles and `pnpm run test:recovery` to verify the selection and drill with synthetic data. When adding a durable table, migrate **both** databases first and rerun `bash scripts/recovery/setup.sh <environment> prepare` for each environment with the direct owner URL on stdin. The installer updates both jobs, so coordinate the change and verify a fresh archive from each. Retain the matching schema, tools and image pin for older archives.

The CI drill downloads a SHA-256-pinned age release and creates disposable keys. It exercises the real export on a network-isolated PostgreSQL socket, a same-day switch, failed upload, incomplete archive and revocation reconciliation. The local upload double does not exercise iCloud or launchd.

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
2. Use a direct connection to the isolated replacement with the restricted runtime login. PostgreSQL 19 [pg_restore](https://github.com/postgres/postgres/blob/REL_19_STABLE/src/bin/pg_dump/pg_backup_archiver.c) resets session timeouts for the restore itself. Use the same table selection and `pg_restore` flags as the [drill](./backup.sh). Decrypt only into private temporary memory-backed storage. Order the `TABLE DATA` entries from `pg_restore --list` as `public.user`, `public.account`, `public.passkey`. Pass that list to `pg_restore --use-list` with `--data-only --single-transaction --no-owner --no-acl`. Keep constraints enabled. Never import archive DDL or the local drill template into the hosted database.
3. Complete the reconciliation and cutover below before accepting traffic.

## Reconcile any restore

Apply this to both selective imports and full provider restores. Pause account access and writes at both ends. Preserve the source and a verified off-device archive with its matching tools, migration commit and identity before changing either database. Keep a separate encrypted operator record of account deletions and credential revocations with opaque user IDs and UTC times. Restrict access, retain only until all affected snapshots expire and purge reconciled records. Include password changes, removed passkeys, changed email addresses and disconnected providers. A user ID is sensitive even without an email address.

1. Establish the exact recovery point and compare with independent evidence through the write fence. If any interval, identity change or affected population is uncertain, keep account access suspended. Re-establish ownership and current credentials through a verified support channel first. Reconcile any later entitlements from their source of truth.
2. On the isolated replacement, use a direct, non-pooled connection as the restricted runtime login. In psql with `ON_ERROR_STOP` enabled, send `BEGIN` and [begin-reconciliation.sql](./begin-reconciliation.sql) together before loading actions. The script creates the temporary table and sets transaction-local limits of five minutes per statement and fifteen minutes idle for review. The lock timeout stays in force. If review needs longer, roll back and restart from the reviewed inputs. Never change the role defaults for this step. Load the reviewed IDs privately via COPY from stdin, one action per ID. Choose `delete-user` for deleted accounts or `retire-credentials` for changed or revoked access. Deletion takes precedence. Run [reconcile.sql](./reconcile.sql) in this session. It clears all sessions, challenges, OTPs and counters, removes deleted users and strips **all** password, OAuth and passkey records of affected survivors. Review counts and validate survivor email ownership **before** committing. Do not rely on credential removal to block email recovery or provider linking. Re-enrol affected users securely.
3. Compare durable counts, check no retired credentials remain, and verify empty ephemeral tables. Check restricted-role readiness, verify an unaffected account and run `pnpm db:migrate <environment>` with the direct owner URL on stdin to validate migration history and grants. On a full restore, rotate any copied service credentials, revoke copied reader roles and remove their grants before provisioning replacements. Never grant the old source access to the recovered database.

## Switch the backup source

Use the trusted operator Mac with Docker and iCloud enabled. For a **different direct endpoint**, pipe two private lines into `bash scripts/recovery/setup.sh <environment> retarget`. Supply the replacement owner URL followed by the expected direct hostname obtained independently from the replacement project. Both must match the intended environment. Never pass URLs on the command line. A normal `prepare` refuses to refresh grants on another host. For an in-place restore with an unchanged valid reader, run `prepare` and force `bash "$root/backup.sh" "$target" refresh` after preserving today's archive separately.

- Retarget pauses the environment's LaunchAgent and preserves the reader, archives and receipt under `before-cutover/`. A replacement must have the expected runtime role and no pre-existing backup role. A pending reader blocks daily runs. Only a committed grant produces a pending reader. Retarget exports again, drills the new bytes and verifies the iCloud upload before atomically activating that reader and re-enabling scheduling. Upload retries verify the recorded digest and finish the original dated file first. After UTC midnight they also export and verify a new daily copy before activating the reader. Never run manual backups concurrently.
- On failure keep service and scheduling suspended. Resolve any source or iCloud conflict. After successful provisioning, retry with `bash "$root/backup.sh" "$target" retarget` and then `bash scripts/recovery/setup.sh "$target" enable`. If provisioning failed, inspect the replacement role and remove only an abandoned new reader. Preserve the protected directory privately before restarting setup. To abort, verify the old source is safe, restore the preserved files, move the pending file aside, then force a fresh verified export from the original reader before re-enabling it.
- Confirm the downloaded copy and replacement-specific records offline, the first scheduled upload, and `pnpm run check:security --mac`. Keep the old source fenced. Switch traffic only after successful verification, then revoke the old login. Once recovery is accepted, retire the protected copies, displaced plist and failed attempts under the same retention rules. Repeat the drill on another trusted device.

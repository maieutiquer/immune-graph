# Reporting a security issue

Please keep reports private. If GitHub shows **Report a vulnerability** on the [Security page](https://github.com/maieutiquer/immune-routes/security), use it to contact the maintainer. If that option is unavailable, open a public issue titled “Private reporting channel requested” with **no technical details**. Wait for a private channel before sharing anything sensitive.

In private, describe the affected release or date, the expected behavior and the impact. Use synthetic data. Omit passwords, session cookies, email codes, private keys, provider identifiers and customer information. Do not test against other users’ accounts or disrupt the hosted service.

This project maintains the current deployment and main branch. The maintainer verifies reports in an isolated environment, prepares a regression test where possible and coordinates disclosure after remediation.

## Checking for exposed credentials

Run `bash scripts/check-secrets.sh` after staging changes. CI runs the same pinned offline Gitleaks scan of the Git index. It checks default patterns plus recovery identities, hosted database URLs, registrar keys, session secrets, Resend and Neon keys, and Google OAuth client secrets. An untracked file or a credential removed before the final snapshot is outside this check. Keep push protection enabled. Revoke a leaked credential immediately, even after removing the file.

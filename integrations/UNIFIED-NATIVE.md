# Single-document integration (staging)

This build mounts the existing feature implementations into one document, with a shared service navigation. There are no iframes or redirect-based module navigation. Shadow roots isolate DOM IDs and styling; they are not authorization boundaries. All data access still goes through the original authenticated service and its RLS.

The three account systems have separate identifiers. The shell does not infer a link from names, national IDs, or classroom labels, and does not issue privileged sessions. Each account is verified by its original authentication mechanism. A future canonical-account migration requires verified links, explicit role mappings, and regression tests; this shell does not claim SSO or merge records.

The source snapshots under integrations/ remain archival. Old deployed pages are kept as rollback/compatibility paths while testing the unified document at docs/unified.html. No database rows are copied or removed by the shell.

## Staged password-session change

The embedded System view no longer enrolls or asks for TOTP codes. The two dedicated Edge Functions validate the exact native Auth token and require an active manager and live persisted session. Ordinary account readiness checks retain active profile, changed password, verified token/session and account bans. The migration is in supabase/patches/unified-password-session.sql. It must not be run until a staging login/role regression suite is successful. No live security policy has been altered by this commit. Existing MFA factors and the legacy System code are kept for rollback. The unified admin disables school access instead of deleting a shared Auth account.

## Verification limitations

The branch is not a production cutover. The generated JavaScript was syntax-checked and relative dependencies checked against the Git tree. Full browser/authentication, account linking, live RLS, and role regression require an isolated test environment; the database patch has not been applied. Do not equate DOM integration with a merged identity model. The current live site and live MFA settings remain unchanged.

## Release candidate

The proposed root page is the shared workspace. The former root remains available as legacy-portal.html for rollback. The original account_ready definition has been saved in supabase/patches/unified-password-session.rollback.sql. SQL preflight was executed inside a rolled-back transaction: anonymous account readiness was false; the privileged session check was executable by service_role only, not anon or authenticated. This does not constitute a real authenticated browser regression. Account identities remain distinct and require independent proof; no data was merged using names or national identifiers.

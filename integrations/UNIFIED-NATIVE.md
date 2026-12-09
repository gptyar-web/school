# Single-document integration (staging)

This build mounts the existing feature implementations into one document, with a shared service navigation. There are no iframes or redirect-based module navigation. Shadow roots isolate DOM IDs and styling; they are not authorization boundaries. All data access still goes through the original authenticated service and its RLS.

The three account systems have separate identifiers. The shell does not infer a link from names, national IDs, or classroom labels, and does not issue privileged sessions. Each account is verified by its original authentication mechanism. A future canonical-account migration requires verified links, explicit role mappings, and regression tests; this shell does not claim SSO or merge records.

The source snapshots under integrations/ remain archival. Old deployed pages are kept as rollback/compatibility paths while testing the unified document at docs/unified.html. No database rows are copied or removed by the shell.

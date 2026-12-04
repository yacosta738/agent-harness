# Upstream skill snapshots

`npm run skills:update:upstream` refreshes the four explicitly mapped upstream skill trees and
records each resolved commit and managed file list in `skills/UPSTREAM-SKILLS.json`. The command
copies the repository-root `LICENSE` (and `NOTICE`, when present) into each local skill directory.
It copies data only; it does not execute upstream files.

Use `npm run skills:update:upstream -- --pinned` to rehydrate the exact commits recorded in the
manifest. The default command follows each repository's default branch and records the commit that
it checks out. The updater rejects path traversal, symlinks, path collisions with preserved files,
and attempts to overwrite local files it does not own. It removes only stale files listed as
previously managed. It preserves local harness additions, including Impeccable `agents/`, Taste
Skill `README.md` and `evals/`, and the local provenance records.

Run `npm run test:upstream-skills` to check snapshot ownership, local-file preservation, path safety,
and the local Cloudflare authorization boundary.

The Cloudflare `security-audit` snapshot has a local authorization policy in `SKILL.md`. It requires
an explicitly authorized local source repository and non-empty repository-relative scope. It
prohibits penetration testing, live-target probing, and testing third-party targets. Target code may
run only under the documented no-external-network sandbox gates.

The `Refresh upstream skills` GitHub Actions workflow runs weekly or manually. It sets up Node 22,
installs the locked dependencies, then runs the sync tests, reference validation, and Antigravity
distribution tests before it opens or updates a reviewable pull request on a dedicated automation
branch. It does not push to the default branch or enable auto-merge. Review changes in the PR before
merging.
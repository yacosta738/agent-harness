# CodeGauge ASCII progress bar pilot

This example runs CodeGauge as an optional diagnostic for the historical pull request
`https://github.com/yacosta738/ascii-progress-bar/pull/49`. It generates coverage independently
from the pinned base and head commits, then compares results with profile
`typescript-oxc-istanbul-v2`.

## Run

Download the matching platform binary from
[CodeGauge v0.4.0](https://github.com/yacosta738/codegauge/releases/tag/v0.4.0) and verify it
against the published SHA-256. Run this only in a checkout of the trusted example repo.

```sh
PR_URL="https://github.com/yacosta738/ascii-progress-bar/pull/49"
REPO="/path/to/ascii-progress-bar"
SCRIPTS="$HOME/.config/opencode/scripts"

node "$SCRIPTS/review.mjs" prepare-pr --cwd "$REPO" --pr-url "$PR_URL"

CODEGAUGE_BIN="/absolute/path/to/verified/codegauge" \
  node "$SCRIPTS/codegauge-pr.mjs" compare \
  --cwd "$REPO" --pr-url "$PR_URL" \
  --base-sha "<candidate.baseSha>" --head-sha "<candidate.headSha>" \
  --expected-version 0.4.0 \
  --config "$PWD/examples/codegauge/ascii-progress-bar.json"
```

For the standalone example, take the SHAs from `prepare-pr`; during an actual 4R review, take
them from RDD `start`. The two commits measured are the PR base ref and head, not the current
working tree. If the base has changes unrelated to the PR, inspect the diff before attributing
any score increase to the candidate.

The configuration installs `@vitest/coverage-istanbul@4.0.18` in each temporary worktree and
runs Vitest with Istanbul coverage. The tool uses the same setup, coverage command, source list,
profile, and CodeGauge binary for the base and head commits. It normalizes Istanbul report paths
before it passes the report and the five declared TypeScript sources to CodeGauge.

## Interpret the result

- `REGRESSION` means at least one uniquely matched callable has a higher CRAP score on the head.
- `NO_REGRESSION` means both reports are complete and compatible, every expected callable has a
  unique match, and no matched CRAP score increased.
- `INSUFFICIENT_EVIDENCE` means the tool cannot prove either result. Read the included reasons and
  CodeGauge provenance before drawing a conclusion.

This merged pull request is a historical pilot, not a check of the current default branch.
`NO_REGRESSION` is not approval and does not replace code review. The result is informational; it
does not change review status, run a gate, or connect to RDD.

The command runs the repository's setup and coverage scripts inside temporary Git worktrees.
Worktrees separate files, but they are not a sandbox: those scripts run with the operator's
permissions. Run the command only when the operator trusts the target repository. The command
removes its temporary worktrees on success and failure.

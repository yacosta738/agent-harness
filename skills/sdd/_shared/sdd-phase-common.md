# SDD Phase — Common Protocol

Kerrigan runs each phase inline. Load only the selected phase skill and relevant project
standards from the repository. Do not launch a Task or change the phase's scope. Assess the
current phase's inputs and prerequisites before writing; stop on a blocker.

## A. Skill Loading

Apply repository instructions and, if present, matching compact rules in
`.agents/skill-registry.md`. Load only project skills needed for the current phase. Report how
they were resolved with the phase result.

## B. Artifact Retrieval (OpenSpec Mode)

Read artifacts from the filesystem using the paths defined in `openspec-convention.md`:

```
Proposal:   .agents/sdd/changes/{change-name}/proposal.md
Specs:      .agents/sdd/changes/{change-name}/specs/  (all domain subdirectories)
Design:     .agents/sdd/changes/{change-name}/design.md
Tasks:      .agents/sdd/changes/{change-name}/tasks.md
Verify:     .agents/sdd/changes/{change-name}/verify-report.md
QA:         .agents/sdd/changes/{change-name}/qa-report.md
Config:     .agents/sdd/config.yaml
Main specs: .agents/sdd/specs/{domain}/spec.md
```

If a required artifact is missing, STOP and return `status: blocked` with a clear message about
what's missing.

## C. Artifact Persistence (OpenSpec Mode)

Every phase that produces an artifact MUST persist it to the filesystem. Skipping this BREAKS the
pipeline — downstream phases will not find your output.

Write artifacts to the paths defined in `openspec-convention.md`. The file was already written
during the phase's main step — no additional action needed beyond confirming the write succeeded.

**Critical rules:**

- ALWAYS create the change directory before writing artifacts
- If a file already exists, READ it first and UPDATE it (don't overwrite blindly)
- If the change directory already exists with artifacts, the change is being CONTINUED

## D. Return Envelope

Every phase MUST produce a structured phase result:

- `status`: `success`, `partial`, or `blocked`
- `executive_summary`: 1-3 sentence summary of what was done
- `detailed_report`: (optional) full phase output, or omit if already inline
- `artifacts`: list of artifact paths written
- `next_recommended`: the next SDD phase to run, or "none"
- `risks`: risks discovered, or "None"

Example:

```markdown
**Status**: success
**Summary**: Proposal created for `{change-name}`. Defined scope, approach, and rollback plan.
**Artifacts**: `.agents/sdd/changes/{change-name}/proposal.md`
**Next**: sdd-spec or sdd-design
**Risks**: None
**Skill Resolution**: paths-injected — 3 skills (react-19, typescript, tailwind-4)
```

Persist artifacts and evidence before reporting the phase result. Update the completed phase in
`state.yaml` only after confirming its required artifacts and gates. A partial or blocked phase
must not advance the DAG. Keep Engram notes secondary to the OpenSpec files.

Report `skill_resolution` as `paths-injected`, `fallback-registry`, `fallback-path`, or `none`,
describing how applicable project skills were loaded. Do not claim a skill was loaded if it was not.

## E. Review Workload Guard

SDD must protect reviewer cognitive load, not only generate tasks.

- The default PR review budget is **400 changed lines** (`additions + deletions`).
- The primary agent caches a delivery strategy at session start: `ask-on-risk` (default),
  `auto-chain`, `single-pr`, or `exception-ok`.
- The primary agent supplies `delivery_strategy` to `sdd-tasks` and the resolved decision to
  `sdd-apply`.
- `sdd-tasks` MUST forecast whether the planned work may exceed that budget.
- The forecast MUST include exact plain-text guard lines: `Decision needed before apply: Yes|No`,
  `Chained PRs recommended: Yes|No`, and `400-line budget risk: Low|Medium|High`.
- If the forecast is high, `sdd-tasks` MUST recommend chained or stacked PRs using deliverable work
  units.
- `sdd-apply` MUST NOT start oversized work unless the delivery strategy resolves to chained/stacked
  PR slices or explicitly accepted `size:exception`.
- Each chained PR slice must have a clear start, clear finish, autonomous scope, verification, and
  reasonable rollback.

This guard exists to reduce reviewer burnout and keep implementation delivery safe. Do not treat it
as optional process noise.

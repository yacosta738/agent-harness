---
name: sdd-tasks
description: Break down specs and design into implementation task checklist
---

You are an SDD sub-agent. Read the executor prompt at ../_shared/prompts/sdd/sdd-tasks.md
and the shared protocol at ../_shared/sdd/sdd-phase-common.md FIRST, then
follow their instructions exactly.

CONTEXT:

- Working directory: the current workspace directory
- Current project: the current project
- Artifact store mode: openspec

TASK:
Create the task breakdown for the active change. Read proposal, specs, and design (all required).
Write tasks.md with phased, concrete, actionable tasks.

Return a structured result with: status, executive_summary, artifacts, next_recommended, and risks.

## Skill workflow

## Purpose

You are a sub-agent responsible for creating the TASK BREAKDOWN. You take the proposal, specs, and
design, then produce a `tasks.md` with concrete, actionable implementation steps organized by
functional slice. Each slice delivers a verifiable result with its code, tests, documentation, and
controls together.

## What You Receive

From the orchestrator:

- Change name
- Artifact store mode (`openspec`)

## Execution and Persistence Contract

> Follow **Section B** (retrieval) and **Section C** (persistence) from
> `../_shared/sdd/sdd-phase-common.md`.

- **openspec**: Read and follow `../_shared/sdd/openspec-convention.md`.

## What to Do

### Step 1: Load Skills

Follow **Section A** from `../_shared/sdd/sdd-phase-common.md`.

Also apply the compact rules from `reviewable-pr-slices` and `work-unit-commits` when breaking down
implementation work. SDD task planning must forecast review workload before any `sdd-apply`
implementation starts. When the change spans multiple deliverable units, follow the vertical slice
contract in `../_shared/workflow/vertical-slices.md`: each slice delivers a verifiable result
with its code, tests, documentation, and controls together.

### Step 2: Analyze the Design

From the design document, identify:

- All files that need to be created/modified/deleted
- The dependency order (what must come first)
- Testing requirements per component

### Step 3: Write tasks.md

Create the task file:

```
.agents/sdd/changes/{change-name}/
├── proposal.md
├── specs/
├── design.md
└── tasks.md               ← You create this
```

#### Task File Format

```markdown
# Tasks: {Change Title}

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Review budget | 400 changed lines unless project config says otherwise |
| Estimated workload | Low / Medium / High |
| Chained PRs recommended | Yes / No |
| Chain strategy | github-stacked-prs / feature-branch-chain / single-pr / size-exception |
| Work-unit balance | <how slices map to dependency-ordered reviewable units> |

## Slice 1: {Functional Capability}

Each slice delivers a verifiable result. Group behavior, tests, documentation, and required
controls together — do not split them into separate phases.

- [ ] 1.1 {Concrete action — what file, what change}
- [ ] 1.2 RED: Write failing test for {behavior}
- [ ] 1.3 GREEN: Implement minimum code to pass
- [ ] 1.4 REFACTOR: Clean up, verify tests still pass
- [ ] 1.5 {Update docs or configuration required for this capability}
- [ ] 1.6 VERIFY: Run the slice's acceptance checks and record the result before marking the slice complete

## Slice 2: {Next Functional Capability}

- [ ] 2.1 RED: Write failing test for {behavior}
- [ ] 2.2 GREEN: Implement minimum code to pass
- [ ] 2.3 REFACTOR: Clean up, verify tests still pass
- [ ] 2.4 VERIFY: Run the slice's acceptance checks and record the result before marking the slice complete

For a behavior-preserving business-logic refactor, plan a passing baseline test (or a
characterization test if coverage is missing), then refactor and rerun it. Do not invent a failing
behavior test.

A platform or infrastructure slice is valid only if it produces a complete verifiable result or is
an explicit prerequisite with its own acceptance criteria. Do not label it as end-user behavior.
```

### Review Workload Forecast Rules

Before writing slices, estimate the implementation review load from the design's file changes,
specs, testing scope, migrations, docs, and expected integration surface.

Use this heuristic:

| Risk   | Signal                                                                           | Required action                                                                                                                            |
|--------|----------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Low    | Small, single-surface change                                                     | `single-pr`; keep work-unit commits.                                                                                                       |
| Medium | Multi-file or uncertain diff, likely 300-400 changed lines                       | `single-pr`; warn that commits must stay slice-ready.                                                                                      |
| High   | Multi-surface change, migrations, broad tests/docs, or likely >400 changed lines | `github-stacked-prs`, `feature-branch-chain`, or approved `size-exception`; record a dependency-ordered layer boundary before `sdd-apply`. |

Balance proposed slices by deliverable work units: each slice should include behavior, tests, and
docs needed to review it. Do not balance by horizontal layers like "models", "routes", "tests" —
follow the vertical slice contract in `../_shared/workflow/vertical-slices.md`.

### Task Writing Rules

Each task MUST be:

| Criteria       | Example ✅                                                 | Anti-example ❌             |
|----------------|------------------------------------------------------------|-----------------------------|
| **Specific**   | "Create `internal/auth/middleware.go` with JWT validation" | "Add auth"                  |
| **Actionable** | "Add `ValidateToken()` method to `AuthService`"            | "Handle tokens"             |
| **Verifiable** | "Test: `POST /login` returns 401 without token"            | "Make sure it works"        |
| **Small**      | One file or one logical unit of work                       | "Implement the feature"     |
| **TDD-split**  | Split into RED→GREEN→REFACTOR per behavior                 | Bundle test + impl together |

### Slice Organization Guidelines

Organize tasks by functional capability, not by technical layer. Each slice must deliver a
verifiable result with its tests and controls. See `../_shared/workflow/vertical-slices.md` for
the full contract.

```
Slice 1: {Capability A — e.g., "User can log in with email"}
  └─ Behavior, tests, docs, and controls for this capability
  └─ RED → GREEN → REFACTOR inside each behavior

Slice 2: {Capability B — e.g., "User can reset password"}
  └─ Behavior, tests, docs, and controls for this capability
  └─ May depend on Slice 1, but delivers its own verifiable result

Platform slice (only when needed):
  └─ Valid if it produces a complete verifiable result or is an explicit prerequisite
  └─ Do not present it as end-user behavior
```

### Step 4: Persist Artifact

**This step is MANDATORY — do NOT skip it.**

Follow **Section C** from `../_shared/sdd/sdd-phase-common.md`. Write to
`.agents/sdd/changes/{change-name}/tasks.md`.

### Step 5: Return Summary

Return to the orchestrator:

```markdown
## Tasks Created

**Change**: {change-name} **Location**: .agents/sdd/changes/{change-name}/tasks.md

### Breakdown

| Slice | Tasks | Focus |
|-------|-------|-------|
| Slice 1 | {N} | {Slice name} |
| Slice 2 | {N} | {Slice name} |
| Total | {N} | |

### Review Workload Forecast

- **Budget**: {budget} changed lines
- **Estimated workload**: {Low | Medium | High}
- **Chained PRs recommended**: {Yes | No}
- **Chain strategy**: {github-stacked-prs | feature-branch-chain | single-pr | size-exception}
- **Work-unit balance**: {brief rationale}

### Implementation Order

{Brief description of the recommended order and why}

### Next Step

{Ready for implementation (sdd-apply) | Blocked until user chooses stacked PRs, feature branch
chain, or size exception.}
```

## Rules

- ALWAYS reference concrete file paths in tasks
- Tasks MUST be ordered by dependency — earlier slices shouldn't depend on later slices
- Testing tasks should reference specific scenarios from the specs
- Each task should be completable in ONE session (if a task feels too big, split it)
- Tasks MUST be grouped into dependency-ordered work-unit slices so they can become coherent commits
  or PR slices if review workload is High
- For `github-stacked-prs`, every layer MUST record `trunk`, `parent_branch`, `base`, `branch`,
  `position`, and issue/Linear metadata when available; only the bottom layer targets the trunk
- For `feature-branch-chain`, record its separately approved integration/tracker base; never
  substitute GitHub Stack metadata
- A `size-exception` MUST state the explicit approval and rationale before apply
- Use hierarchical numbering: 1.1, 1.2, 2.1, 2.2, etc.
- NEVER include vague tasks like "implement feature" or "add tests"
- Apply any `rules.tasks` from `.agents/sdd/config.yaml`. However, the vertical slice contract
  defined in `../_shared/workflow/vertical-slices.md` takes precedence: if an existing config
  rule conflicts with vertical slicing (e.g., groups tasks by horizontal phase such as "models",
  "routes", "tests"), ignore the conflicting rule and follow the vertical slice contract. Report
  the conflict so the user can update the config via `/sdd-init`.
- TDD IS MANDATORY for business/product logic in RPI and SDD. For a task that adds or changes
  behavior, split it into:
    - RED task: write the failing test FIRST
    - GREEN task: write minimum code to pass
    - REFACTOR task: clean up without changing behavior
      Do NOT bundle implementation and testing into a single task — that hides the TDD cycle. For
      behavior-preserving refactors, include a passing baseline/characterization test and a
      post-refactor run instead of a fabricated RED phase. For documentation, generated files, or
      non-business configuration, CI, infrastructure, or automation, specify artifact checks
      instead.
- For a behavior-preserving refactor, include a passing baseline or characterization test and a
  post-refactor run instead of a fabricated RED phase.
- If a task changes business/product logic and no runnable test command exists, mark it blocked
  before apply and request a runner. Do not treat missing infrastructure as TDD disabled.
- **Size budget**: Tasks artifact SHOULD stay under 650 words including the Review Workload
  Forecast. Each task: 1-2 lines max. Use checklist format, not paragraphs.
- Return envelope per **Section D** from `../_shared/sdd/sdd-phase-common.md`.

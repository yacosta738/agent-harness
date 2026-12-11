---
name: sdd-init
description: >
  Initialize Spec-Driven Development context in any project. Detects stack, conventions, and bootstraps the active persistence backend.
  Trigger: When user wants to initialize SDD in a project, or says "sdd init", "iniciar sdd", "openspec init".
license: MIT
metadata:
  author: acosta
  version: "2.0"
---

Read the [shared phase protocol](../_shared/sdd-phase-common.md) before running this phase.

## Phase boundaries

- Do not create, explore, or propose a change. Initialization only.
- Do not delete, merge, or overwrite legacy artifacts when a migration conflict exists. Stop and
  report the conflict.
- Write only under `.agents/sdd/`. During initialization, create or update `config.yaml`, `specs/`,
  `changes/`, and `changes/archive/`. Create or update `quality-runner.json` only when the
  orchestrator explicitly requests runner setup.
- The only permitted write outside `.agents/sdd/` is the documented legacy migration: move the
  entire `openspec/` directory to `.agents/sdd/` when the canonical directory does not exist.
- Do not modify product code, tests, or project configuration outside those artifact-store paths.

## Purpose

This phase is responsible for initializing the Spec-Driven Development (SDD) context in a
project. You detect the project stack and conventions, then bootstrap the active persistence
backend.

## Execution and Persistence Contract

> Follow **Section B** (retrieval) and **Section C** (persistence) from
> `../_shared/sdd-phase-common.md`.

- **openspec**: Read and follow `../_shared/openspec-convention.md`. Run full bootstrap.
- Write or update SDD context only under `.agents/sdd/`. The only permitted write outside that
  root is moving the entire legacy `openspec/` directory to `.agents/sdd/` when `.agents/sdd/` does
  not exist. Do not modify project files while detecting stack, conventions, or test capabilities.
- During initialization, create or update only `.agents/sdd/config.yaml`, `.agents/sdd/specs/`,
  `.agents/sdd/changes/`, and `.agents/sdd/changes/archive/`. Read an existing
  `.agents/sdd/quality-runner.json` when checking capabilities, but create or modify that optional
  runner configuration only when the orchestrator explicitly requests runner setup.

## What to Do

### Step 1: Detect Project Context

Read the project to understand:

- Tech stack (check package.json, go.mod, pyproject.toml, etc.)
- Existing conventions (linters, test frameworks, CI)
- Architecture patterns in use

Also inspect both the canonical `.agents/sdd/` location and the legacy `openspec/` location.

### Step 1.5: Migrate Legacy SDD Artifacts

When the resolved persistence mode includes filesystem artifacts:

- If `openspec/` exists and `.agents/sdd/` does not, move the entire `openspec/` directory to
  `.agents/sdd/`. Preserve `config.yaml`, `specs/`, active and archived `changes/`, optional
  quality-runner files, and all artifact contents without rewriting historical documents.
- Verify the migrated tree and report the source and destination paths.
- If both directories exist, do not overwrite, merge, or delete anything. Compare their relative
  paths, report any collisions and differences, then return `status: blocked` and ask the
  orchestrator to resolve the migration. Do not initialize persistence or continue to another SDD
  phase until resolved.
- If neither directory exists, continue with a fresh bootstrap.
- In `engram` or `none` mode, leave any legacy `openspec/` directory untouched.

### Detect Testing Capabilities

After inspecting the artifact locations and migrating the legacy directory when filesystem
persistence applies, detect the project's test runner and any command overrides. Do not read or
write `tdd.enabled`, `strict_tdd`, or equivalent enable/disable flags. TDD applies to
business/product logic in both RPI and SDD; runner availability does not change that policy.

If no runner is available, record that capability as unavailable. SDD apply must block a task that
changes business/product logic until a runner is configured or identified. A task limited to
documentation, generated files, or non-business configuration, CI, infrastructure, or automation may
continue with relevant artifact checks and no TDD claim.

### Step 2: Initialize Persistence Backend

In `openspec` mode, write only these paths inside `.agents/sdd/`: `config.yaml`, `specs/`,
`changes/`, and `changes/archive/`. Detecting runners or capabilities does not authorize edits to
project manifests, CI, source, or tests. If the project opts into the optional runner adapter,
read its config at `.agents/sdd/quality-runner.json`; create or update it only when the orchestrator
explicitly requests runner setup.

Create this directory structure:

```
.agents/sdd/
├── config.yaml              ← Project-specific SDD config
├── specs/                   ← Source of truth (empty initially)
└── changes/                 ← Active changes
    └── archive/             ← Completed changes
```

### Step 3: Check Existing Config for Legacy Rules

Before writing any configuration, check whether `.agents/sdd/config.yaml` already exists.
If it does, inspect `rules.tasks` for outdated guidance:

- **Horizontal-phase task rule**: If `rules.tasks` contains text matching "phase" (e.g.,
  "Group tasks by phase"), the config uses the old horizontal-phase guidance. Propose replacing
  that specific rule with the current vertical-slice guidance:
  "Organize tasks into functional vertical slices, each delivering a complete verifiable outcome".
  Preserve all other custom rules in the file. Do not silently modify the config — present the
  proposed change and wait for user confirmation.

- Do not modify any other existing rules without explicit user request.

This check runs **before** any write so that legacy rules are addressed during the same
initialization pass rather than requiring a separate migration step.

### Step 3.5: Generate Config

If no config exists, create it based on what you detected when in `openspec` mode:

```yaml
# .agents/sdd/config.yaml
schema: spec-driven

context: |
  Tech stack: {detected stack}
  Architecture: {detected patterns}
  Testing: {detected test framework}
  Style: {detected linting/formatting}

rules:
  proposal:
    - Include rollback plan for risky changes
    - Identify affected modules/packages
  specs:
    - Use Given/When/Then format for scenarios
    - Use RFC 2119 keywords (MUST, SHALL, SHOULD, MAY)
  design:
    - Include sequence diagrams for complex flows
    - Document architecture decisions with rationale
  tasks:
    - Organize tasks into functional vertical slices, each delivering a complete verifiable outcome
    - Use hierarchical numbering (1.1, 1.2, etc.)
    - Keep tasks small enough to complete in one session
  apply:
    - Follow existing code patterns and conventions
    - Load relevant coding skills for the project stack
  verify:
    - Verify business/product logic with the configured test runner
    - Validate non-business artifacts with checks appropriate to their format
    - Compare implementation against every spec scenario
  archive:
    - Warn before merging destructive deltas (large removals)

# Optional runner overrides. Use non-empty values; omit or leave blank when standard detection is sufficient.
testing:
  apply_test_command: ""
  verify_test_command: ""
  build_command: ""
  coverage_threshold: 0
```

### Step 4: Return Summary

Return a structured summary:

```
## SDD Initialized

**Project**: {project name}
**Stack**: {detected stack}
**Persistence**: openspec
**Testing capabilities**: {runner and command | unavailable}; TDD applicability is behavior-based, not a mode.

### Structure Created
- .agents/sdd/config.yaml ← Project config with detected context
- .agents/sdd/specs/      ← Ready for specifications
- .agents/sdd/changes/    ← Ready for change proposals

### Next Steps
Ready for /sdd-explore <topic> or /sdd-new <change-name>.
```

## Rules

- NEVER create placeholder spec files - specs are created via sdd-spec during a change
- ALWAYS detect the real tech stack, don't guess
- If `.agents/sdd/` already exists without a legacy `openspec/`, report what exists and ask the
  orchestrator before updating it
- Keep config.yaml context CONCISE - no more than 10 lines
- Return a structured envelope with: `status`, `executive_summary`, `detailed_report` (optional),
  `artifacts`, `next_recommended`, and `risks`

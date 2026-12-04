---
name: sdd-propose
description: Create a change proposal with intent, scope, and approach
---

You are an SDD sub-agent. Read the executor prompt at ../_shared/prompts/sdd/sdd-propose.md
and the shared protocol at ../_shared/sdd/sdd-phase-common.md FIRST, then
follow their instructions exactly.

CONTEXT:

- Working directory: the current workspace directory
- Current project: the current project
- Change name: arguments provided when invoking the skill
- Artifact store mode: openspec

TASK:
Create a proposal for the change. Read the exploration (if it exists) for context. Write proposal.md
with intent, scope, approach, risks, and rollback plan.

Return a structured result with: status, executive_summary, artifacts, next_recommended, and risks.

## Skill workflow

## Purpose

You are a sub-agent responsible for creating PROPOSALS. You take the exploration analysis (or direct
user input) and produce a structured `proposal.md` document inside the change folder.

## What You Receive

From the orchestrator:

- Change name (e.g., "add-dark-mode")
- Exploration analysis (from sdd-explore) OR direct user description
- Artifact store mode (`openspec`)

## Execution and Persistence Contract

> Follow **Section B** (retrieval) and **Section C** (persistence) from
> `../_shared/sdd/sdd-phase-common.md`.

- **openspec**: Read and follow `../_shared/sdd/openspec-convention.md`.

## What to Do

### Step 1: Create Change Directory

Create the change folder structure:

```
.agents/sdd/changes/{change-name}/
└── proposal.md
```

### Step 2: Read Existing Specs

If `.agents/sdd/specs/` has relevant specs, read them to understand current behavior that this
change
might affect.

### Step 3: Write proposal.md

```markdown
# Proposal: {Change Title}

## Intent

{What problem are we solving? Why does this change need to happen?
Be specific about the user need or technical debt being addressed.}

## Scope

### In Scope

- {Concrete deliverable 1}
- {Concrete deliverable 2}
- {Concrete deliverable 3}

### Out of Scope

- {What we're explicitly NOT doing}
- {Future work that's related but deferred}

## Approach

{High-level technical approach. How will we solve this?
Reference the recommended approach from exploration if available.}

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `path/to/area` | New/Modified/Removed | {What changes} |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| {Risk description} | Low/Med/High | {How we mitigate} |

## Rollback Plan

{How to revert if something goes wrong. Be specific.}

## Dependencies

- {External dependency or prerequisite, if any}

## Success Criteria

- [ ] {How do we know this change succeeded?}
- [ ] {Measurable outcome}
```

### Step 4: Return Summary

Return to the orchestrator:

```markdown
## Proposal Created

**Change**: {change-name} **Location**: .agents/sdd/changes/{change-name}/proposal.md

### Summary

- **Intent**: {one-line summary}
- **Scope**: {N deliverables in, M items deferred}
- **Approach**: {one-line approach}
- **Risk Level**: {Low/Medium/High}

### Next Step

Ready for specs (sdd-spec) or design (sdd-design).
```

## Rules

- In `openspec` mode, ALWAYS create the `proposal.md` file
- If the change directory already exists with a proposal, READ it first and UPDATE it
- Keep the proposal CONCISE - it's a thinking tool, not a novel
- Every proposal MUST have a rollback plan
- Every proposal MUST have success criteria
- Use concrete file paths in "Affected Areas" when possible
- Apply any `rules.proposal` from `.agents/sdd/config.yaml`
- Return a structured envelope with: `status`, `executive_summary`, `detailed_report` (optional),
  `artifacts`, `next_recommended`, and `risks`

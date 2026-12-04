---
name: spec-from-code
description: Reverse-engineer specifications from existing source code
---

Load the `spec-from-code` skill and execute it to reverse-engineer specifications from existing
source code.

MODE:

The command accepts an optional mode prefix in the argument:

- **Analyze** (default): Read-only investigation. No persistent artifacts. Use when you want to
  understand what a module does without creating SDD artifacts.
- **Draft**: Generate a reviewable draft spec. Requires an explicit draft name. Use when you want
  to create a baseline that can be approved and promoted.

ARGUMENT FORMAT:

- Analyze mode: `spec-from-code {scope}` or `spec-from-code analyze {scope}`
- Draft mode: `spec-from-code draft {draft-name} {scope}`

Parse the argument:

- If it starts with `draft`, parse as: `draft {draft-name} {scope}`.
- If it starts with `analyze` (case-insensitive), strip that prefix and treat the remainder as the
  scope.
- Otherwise, treat the entire argument as the scope in analyze mode.

CONTEXT:

- Working directory: the current workspace directory
- Current project: the current project
- Argument: arguments provided when invoking the skill
- Artifact store mode: openspec

TASK:

1. Parse the argument to determine mode (analyze or draft), optional draft name, and scope.
2. Load the `spec-from-code` skill and execute it with the parsed parameters.
3. For **analyze mode**: operate read-only — collect evidence, classify findings, and return a
   structured report without persisting artifacts.
4. For **draft mode**: require a draft name, write the draft to
   `.agents/sdd/drafts/spec-from-code/{draft-name}/draft.md`, and present it for user review.
   Drafts live outside `changes/` so they do not appear as active SDD changes.

CRITICAL: Do not invent a draft name. If draft mode is requested but no draft name is provided,
ask the user for one before proceeding.

## Skill workflow

## Purpose

You are responsible for reverse-engineering specifications from existing source code.
You analyze a bounded scope of implementation, classify what you find as evidence, and produce a
reviewable draft specification compatible with the existing SDD conventions.

**Core principle: Existing implementation is evidence of behavior, not proof of correct
requirements.**

Do not automatically convert legacy bugs, accidental implementation details, or undocumented
assumptions into normative specifications.

## Execution and Persistence Contract

> Follow **Section A** (skill loading), **Section B** (artifact retrieval), and **Section D**
> (return envelope) from `../_shared/sdd/sdd-phase-common.md`.

This skill does **not** follow Section C (persistence) in the standard way — it writes a **draft**
specification, never a canonical one. See the approval gate below.

- Write draft specs only to `.agents/sdd/drafts/spec-from-code/{name}/draft.md`. **Do not** place
  drafts inside `.agents/sdd/changes/` — that directory represents active SDD
  changes per the persistence contract. A draft there can appear as an active change to
  `sdd-continue`
  or leave an empty directory that continues to register as active.
- **Never** write directly to `.agents/sdd/specs/{domain}/spec.md` without explicit user approval.
- If no draft name is provided, operate in read-only mode — analyze and report without persisting
  artifacts.
- Before creating any draft artifacts, check whether `.agents/sdd/` is initialized. If not, operate
  in read-only mode and inform the user that SDD must be initialized first (`/sdd-init`).

## Scope and Discovery

### Bounded Scope Selection

Require the user to select a bounded scope before beginning analysis. Acceptable scopes include:

- A module or package
- An aggregate or bounded context
- An API surface or controller
- A workflow or use case
- A specific component or service

**Do not** scan and document an entire large repository by default. Always require a bounded scope.
If the user requests repository-wide analysis, split the investigation into bounded parts (one per
module, aggregate, or bounded context) and process them sequentially.

### Supported Requests

Support requests such as:

- "Generate specifications from this existing module."
- "Document the actual behavior of this legacy component."
- "Reverse-engineer the contracts of this bounded context."
- "Create an SDD baseline from the current implementation."
- "Compare documented requirements with the behavior implemented in code."

## Evidence Collection

Inspect the following sources within the bounded scope. Follow the repository's actual architecture
and terminology.

### What to Inspect

1. **Public APIs and Interfaces**: Controllers, service interfaces, public methods, API routes.
2. **Application Use Cases**: Command handlers, query handlers, application services.
3. **Domain Models and Invariants**: Entities, value objects, domain rules, aggregate boundaries.
4. **Validation and Authorization Rules**: Input validation, guards, permission checks.
5. **Error Handling**: Observable failure behavior, error types, retry logic.
6. **Persistence Constraints**: Schema constraints, repository contracts (only those relevant to
   public behavior).
7. **Existing Tests**: Unit tests, integration tests, acceptance tests — when available.
8. **Existing Documentation**: README files, ADRs, inline comments, API docs.
9. **External Contracts**: OpenAPI schemas, event definitions, message contracts.

### Architecture-Aware Inspection

For hexagonal or DDD-based projects, distinguish:

- **Domain rules** from infrastructure mechanisms.
- **Aggregate invariants** from persistence implementation details.
- **Public contracts** from internal helper functions.
- **Business events** from implementation-specific messaging concerns.

Do not derive requirements solely from naming conventions or file structure.

### Reuse sdd-explore

For codebase investigation, reference `sdd-explore` rather than duplicating its workflow. Use
sdd-explore's guidance for navigating the codebase, but focus on evidence collection and
classification rather than general exploration.

## Evidence Classification

Every significant finding must be classified using the following taxonomy. Preserve traceability to
source files, symbols, tests, or documentation.

### Observed Behavior

Behavior supported by direct inspection of the current implementation. The code does X when given Y.

**Marker**: `[Observed]`

**Example**: "The `OrderService.create()` method validates that quantity > 0 before persisting."

### Confirmed Requirement

Behavior backed by a normative source: an existing specification, an architectural decision record,
or explicit confirmation from the domain stakeholder. The presence or absence of tests does not
prevent this classification — missing tests are a coverage gap, not proof that the requirement is
unestablished.

**Marker**: `[Confirmed]`

**Example**: "Orders with quantity <= 0 are rejected — confirmed by domain owner and
implementation."

### Inferred Behavior

A reasonable interpretation of implementation evidence, but not fully established. The pattern
suggests X, but no test or spec confirms it.

**Marker**: `[Inferred]`

**Example**: "The retry logic suggests idempotency is expected for payment processing, but no
explicit idempotency key is documented."

### Unverified or Ambiguous

Behavior that cannot be reliably determined from the available evidence. Conflicting signals or
missing information.

**Marker**: `[Unverified]`

**Example**: "The error handling path for concurrent updates is unclear — no tests cover this case."

### Potential Defect or Contradiction

Behavior that conflicts with existing requirements, tests, security assumptions, or architectural
decisions. The implementation may contain a bug or legacy workaround.

**Marker**: `[Defect?]`

**Example**: "The code allows negative quantities in edge cases, contradicting the validation rule
and the domain spec."

### Classification Rules

- **[Observed]**: Backed by direct inspection of code. The implementation does X.
- **[Confirmed]**: Backed by a normative source (spec, ADR, or explicit stakeholder approval).
  Missing tests are a coverage gap, not an absence of requirement.
- **[Inferred]**: A reasonable interpretation of patterns, but not fully established.
- **[Unverified]**: Cannot be reliably determined from available evidence.
- **[Defect?]**: Conflicts with specs, tests, security assumptions, or architecture — requires
  explicit review before any normative decision.
- Do not silently promote `[Observed]` or `[Inferred]` behavior into `[Confirmed]` requirements.
- Do not assume tests always define intended behavior — tests may be wrong or incomplete.
- Do not assume the implementation is correct because it is deployed.
- When evidence conflicts, present all competing interpretations.
- Avoid invented citations, file paths, tests, or execution results.

## Draft Specification Generation

Generate a draft specification compatible with existing SDD conventions.

### Format Requirements

- Use **RFC 2119 keywords** (MUST, SHALL, SHOULD, MAY) **only** for `[Confirmed]` requirements.
- For `[Observed]`, `[Inferred]`, and `[Unverified]` findings, use **descriptive language** without
  normative force: "The current implementation does X", "The code appears to Y", not "The system
  SHALL X".
- Use **Given/When/Then** scenarios for behavioral descriptions.
- Include happy paths and meaningful error or edge cases.
- Separate behavior from implementation details.
- Group findings by domain concern, not by file or layer.
- Include source references and unresolved questions.

### Draft Structure

```markdown
# Spec from Code — {scope name}

## Scope

{Bounded scope description}

## Evidence Summary

| Classification | Count |
|---------------|-------|
| Confirmed     | N     |
| Observed      | N     |
| Inferred      | N     |
| Unverified    | N     |
| Defect?       | N     |

## Findings

### {Domain Area 1}

#### F-001: {Title}

**Classification**: [Confirmed]
**Sources**: `path/to/file.kt:42`, `path/to/test.kt:15`

The system SHALL {requirement text}.

**Scenario**: {Name}
- Given {precondition}
- When {action}
- Then {expected outcome}

---

#### F-002: {Title}

**Classification**: [Observed]
**Sources**: `path/to/file.kt:78`

The current implementation rejects requests where quantity is zero or negative.

**Scenario**: {Name}
- Given {precondition}
- When {action}
- Then {observed outcome}

---

### {Domain Area 2}

...

## Conflicts and Contradictions

{List any cases where code vs tests, code vs docs, or code vs code disagree.}

## Unresolved Questions

{List questions that require user input before the spec can be finalized.}

## Potential Defects

{List suspected bugs or unsafe behavior that should not become normative requirements.}
```

### Approval Gate

1. Write the draft to `.agents/sdd/drafts/spec-from-code/{name}/draft.md`.
2. Present the draft to the user for review.
3. The user must explicitly accept before the draft becomes a canonical spec.
4. On rejection, discard the draft — do not persist it.

**Never** write directly to `.agents/sdd/specs/{domain}/spec.md` without explicit user approval.

### Promoting an Approved Baseline

When the user accepts the draft, promote it through a bounded procedure that does not fake a full
SDD cycle. The promoted document **must** use the canonical SDD format so that `sdd-spec`,
`sdd-verify`, and `sdd-archive` can process it correctly.

1. **Compare**: If a canonical spec already exists at `.agents/sdd/specs/{domain}/spec.md`, read it
   and compare with the approved draft. Show the user the differences — what the baseline adds,
   modifies, or removes.
2. **Check for silent overwrite**: If the canonical spec exists and differs significantly, warn the
   user. Do not proceed without explicit confirmation.
3. **Ask which findings to approve**. Present the list of findings and let the user confirm which
   ones should become normative requirements. Only findings explicitly approved at this step become
   `[Confirmed]` in the promoted document.
4. **Generate the canonical document**. The draft uses a findings catalog (`## Findings`,
   `#### F-NNN`)
   for evidence. The promoted document must use the SDD format (`## Requirements`,
   `### Requirement: {Name}`). **Only** approved `[Confirmed]` findings become normative
   requirements
   with RFC 2119 keywords. **Preserve source references** in each promoted requirement so the
   evidence trail remains traceable. Non-confirmed findings must be preserved as an evidence
   appendix, not silently promoted to requirements:

   ```markdown
   # {Domain} Specification

   ## Purpose

   {High-level description derived from the scope.}

   ## Requirements

   ### Requirement: {Name from F-001}

   The system SHALL {requirement text from confirmed findings only.}

   **Sources**: `path/to/file.kt:42`, `path/to/test.kt:15`

   #### Scenario: {Name}

   - GIVEN {precondition}
   - WHEN {action}
   - THEN {expected outcome}

   ## Evidence Appendix

   > The following observations were reverse-engineered from existing code but are not yet confirmed
   > as normative requirements. Review each item and decide whether to promote it.

   | Finding | Classification | Observation | Sources |
   |---------|---------------|-------------|---------|
   | F-002   | [Observed]    | The current implementation rejects zero-quantity orders. | `order/OrderService.kt:78` |
   | F-003   | [Inferred]    | Retry logic suggests idempotency for payment processing. | `payment/PaymentHandler.kt:112` |
   ```

5. **Merge or create**:
    - If no canonical spec exists: Write the promoted document to
      `.agents/sdd/specs/{domain}/spec.md`.
    - If a canonical spec exists: Merge the promoted requirements into the existing spec, preserving
      requirements not mentioned in the baseline. Match by requirement name/title.
6. **Mark provenance**: Add a visible note at the top of the promoted spec:
   ```
   > **Provenance**: This spec was reverse-engineered from existing code on {date} using
   > spec-from-code. The requirements marked with SHALL were explicitly approved by the user
   > after reviewing the evidence. The Evidence Appendix lists observations not yet promoted to
   > normative status. This document has not passed implementation, verification, or QA.
   ```
7. **Preserve the original draft**. Do not delete the draft after promotion. Rename it to
   `.agents/sdd/drafts/spec-from-code/{name}/draft-{date}-{revision}.md` to keep it as historical
   evidence. Use a sequential revision suffix (`r1`, `r2`, etc.) to avoid collisions when multiple
   promotions of the same draft occur on the same day: check for existing files matching
   `draft-{date}-*.md` and increment the revision number accordingly. Record which findings were
   approved and which were not.
8. **Do not** pretend this baseline has passed implementation, verification, or QA. The
   `sdd-archive` gate (verify-report + qa-report) remains the only path for specs produced by a
   full SDD cycle. This promotion path is exclusively for documenting existing behavior as a
   historical baseline.

## Conflict Handling

Explicitly address these cases:

### Code and Tests Disagree

Present both interpretations. Mark the finding as `[Unverified]` and note the discrepancy. Do not
assume the test is correct or the code is correct.

### Code and Documented Requirements Disagree

Flag as `[Defect?]`. Present the documented requirement and the actual implementation behavior.
Request user decision before writing a normative specification.

### Inconsistent Behavior Across Implementations

When different code paths or methods provide inconsistent behavior for the same concern, document
all variants and mark as `[Unverified]`.

### Suspected Legacy Bugs

Classify as `[Defect?]` with clear reasoning. Do not promote bug-like behavior to a requirement.
Note whether the behavior appears intentional (workaround) or accidental.

### Missing Tests or Documentation

When tests or documentation do not exist for a behavior, classify as `[Observed]` or `[Inferred]`.
If the domain stakeholder explicitly confirms the behavior is required, classify as `[Confirmed]`.
Missing tests are a coverage gap, not proof that the requirement is unestablished.

## Return Envelope

Follow Section D of `sdd-phase-common.md`. Return:

- `status`: `success`, `partial`, or `blocked`
- `executive_summary`: 1-3 sentence summary of findings
- `detailed_report`: evidence classification summary and key findings
- `artifacts`: list of draft spec paths written
- `next_recommended`: `none` for all cases. To approve and promote a draft, the user explicitly
  requests promotion (e.g., "promote the spec-from-code draft for {name}"). Do not recommend
  `sdd-spec` — that route creates delta specs for new changes, not baseline promotions.
- `risks`: contradictions, defects, or gaps discovered
- `skill_resolution`: how skills were loaded

Example:

```markdown
**Status**: success
**Summary**: Analyzed OrderService module — 12 confirmed requirements, 8 observed behaviors,
  3 potential defects identified.
**Artifacts**: `.agents/sdd/drafts/spec-from-code/review-orders/draft.md`
**Next**: none — to promote, explicitly request: "promote the spec-from-code draft for review-orders".
**Risks**: 3 potential defects found — negative quantity validation gap, race condition in status
  transitions, missing idempotency for retries
**Skill Resolution**: none
```

## Rules

- NEVER write to canonical spec paths without explicit user approval
- NEVER promote observed behavior to confirmed requirements automatically
- NEVER scan an entire repository without a bounded scope
- ALWAYS classify every finding with evidence markers
- ALWAYS preserve source traceability
- ALWAYS flag contradictions and suspected defects
- ALWAYS distinguish domain rules from infrastructure details
- DO NOT generate tests, refactor code, or fix bugs
- DO NOT create a new SDD lifecycle phase or sub-agent

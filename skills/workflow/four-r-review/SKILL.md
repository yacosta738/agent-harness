---
name: four-r-review
description: Use when reviewing code changes, preparing a pull request, evaluating implementation quality, or writing risky code that should be checked for security, readability, reliability, and resilience before merge or release
---

# 4R Review

## Overview

The 4R Framework is a compact quality lens for both **code review** and **coding in progress**.

**Core principle:** do not review code only for correctness. Check whether it is safe to ship, easy
to understand, proven by tests, and able to fail without causing a bigger mess.

## When to Use

Use when:

- Reviewing a diff, PR, feature, refactor, hotfix, migration, or integration
- Asking “is this safe to merge?” or “what are the real risks here?”
- Writing code in sensitive areas: auth, payments, infra, data, concurrency, retries, external APIs
- Doing self-review before requesting formal review
- The current reviewer needs a compact evaluation rubric

Do not use when:

- The task is purely stylistic and low-risk
- You need domain-specific rules better covered by a specialized skill

When `/review` is the entrypoint, assess all four lenses even for a low-risk or stylistic candidate.
Mark a lens as not applicable with a reason; do not omit it from the review.

## Core Pattern

Review every meaningful change through these four lenses, in this order:

| R                  | Question                                                               | Flag when...                                                                            |
|--------------------|------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| **R1 Risk**        | Can this break production or introduce security issues?                | touches secrets, auth, data loss, migrations, privilege, infra, high-blast-radius code  |
| **R2 Readability** | Can another engineer understand and safely change it later?            | tangled flow, unclear names, hidden side effects, AI-mud, unnecessary abstraction       |
| **R3 Reliability** | Is behavior proven and failure-aware?                                  | weak/missing tests, no edge cases, poor error handling, timeout/cancellation gaps       |
| **R4 Resilience**  | Does the system degrade gracefully under stress or dependency failure? | no retries where needed, no backoff/idempotency, no observability, cascade-failure risk |

## Review Procedure

1. **Classify the change** — user-facing, infra, async, external dependency, critical path,
   sensitive data.
2. **Score all 4Rs** — never stop at readability only.
3. **Prioritize findings by severity**:
    - **CRITICAL**: security, production breakage, data corruption, missing essential safeguards
    - **WARNING**: maintainability, incomplete test coverage, weak resilience
    - **SUGGESTION**: simplification, naming, observability improvements
4. **Demand evidence**:
    - R1 → threat/blast-radius reasoning
    - R3 → tests, failure paths, timeout handling
    - R4 → retries, fallbacks, metrics/logs/traces, idempotency

### Optional R3 evidence: CodeGauge

For supported TypeScript PRs, use the opt-in command in `code-review` to compare matching
callables on the exact reviewed base and head. Keep this outside the blind review: the
orchestrator can report the evidence separately after collecting independent reviewer findings.

- `REGRESSION`: inspect the named callables and before/after scores. Check whether the candidate
  caused the change before reporting a finding; the metric alone does not determine severity.
- `NO_REGRESSION`: no increase among the matched callables in scope. It proves neither test
  quality nor approval.
- `INSUFFICIENT_EVIDENCE`: report why (for example unsupported scope, missing coverage, stale
  commits, or version mismatch). Never substitute a neutral or passing score.

Report the two commits, CodeGauge version, profile and relevant before/after scores when available.
The diagnostic does not change RDD state, block the PR, or replace tests. It does not analyze Rust.

## Rust changes: evidence checklist

Apply these checks within the four lenses when the diff changes Rust code or tests. Use the
repository's existing commands and CI policy; this checklist adds no required gate.

- **Risk:** Prefer safe Rust. For new or changed `unsafe`, require a narrow boundary and a
  `SAFETY:` explanation that ties each invariant to what callers or the wrapper enforce.
  Look for unchecked panics or discarded errors on external input and production paths.
- **Readability:** Check that domain and application code depend inward on domain types or
  ports, not on HTTP, database, or concrete adapter types. Keep adapter wiring at the edge.
  If a boundary checker changes, expect both a failing violation fixture and a passing
  neighboring case.
- **Reliability:** Assert observable business outcomes, including negative paths. A status
  change test should distinguish a real transition from a no-op; a duplicate-grouping test
  should prove the canonical parent is preserved. Prefer the project's formatter, Clippy,
  and focused tests over inferring correctness from a coverage percentage.
- **Resilience:** Where persistence, migrations, or isolation change, look for a disposable
  rehearsal that verifies retained data and denied cross-workspace access after the upgrade.
  Report only what the rehearsal actually exercised.

If the repository uses mutation testing, establish a clean baseline and scope a pinned tool
to a critical rule. Check that the normal assertions catch a known behavior-breaking mutation
and that a deliberately weakened test lets it survive in a disposable copy. Report caught,
survived, non-compiling, and timed-out counts separately, with the runner, toolchain, and
elapsed time. A non-compiling mutant is not a caught mutant; compare local and CI outcomes
before expanding the scope or making an advisory job required.

## Output Format

```markdown
## 4R Review

- R1 Risk: ✅ / ⚠️ / ❌ — finding
- R2 Readability: ✅ / ⚠️ / ❌ — finding
- R3 Reliability: ✅ / ⚠️ / ❌ — finding
- R4 Resilience: ✅ / ⚠️ / ❌ — finding

### Verdict

- Ship / Ship with fixes / Do not ship
```

## Common Mistakes

| Mistake                | Fix                                           |
|------------------------|-----------------------------------------------|
| Reviewing only style   | Start with R1 and blast radius                |
| “Has tests” = reliable | Check edge cases, errors, timeouts            |
| Retrying everything    | Retry only idempotent operations with backoff |
| Accepting clever code  | Prefer boring, obvious code in critical paths |
| Ignoring observability | Require logs/metrics/traces for risky flows   |

## Coding Mode

When writing code, use the same framework as a pre-merge checklist:

- **R1** What could hurt production?
- **R2** Can this be simpler?
- **R3** What test would fail first?
- **R4** If dependency X dies, what happens next?

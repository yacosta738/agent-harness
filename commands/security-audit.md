---
description: End-to-end scoped source-code security audit powered by the Cloudflare security-audit workflow, with automatic stack discovery, parallel hunting, independent verification, and validated reports.
argument-hint: "<scope_path>... [--quick|--standard|--deep] [--focus=auth,iac,cicd,...] [--budget=<N>] [--guidance] [--output=<dir>]"
---

# Security Audit

Load `skills/security/security-audit/SKILL.md` and follow its instructions. Pass `$ARGUMENTS`
through as optional arguments:

```text
<scope_path>... [--quick | --standard | --deep] [--focus=<domains>] [--budget=<N>] [--guidance] [--output=<dir>]
```

## Authorization and scope boundary (non-negotiable)

Invoking `/security-audit` with explicit repository-relative `<scope_path>...` authorizes a
read-only, scoped source-code security review of those paths in the current local checkout.

- **Explicit scope required**: never infer authorization or silently expand to the full repository.
  If `$ARGUMENTS` contains no repository-relative `scope_paths`, stop and ask one focused question
  for the authorized `scope_paths` (for example `src/ api/` or `.` if the user explicitly authorizes
  the whole repo) and whether they want **full audit mode** or **guidance mode**.
- **Local source only**: URLs, domains, IP addresses, cloud accounts, and deployed services are out
  of scope. Do not perform penetration tests, live-target probes, network scans, or third-party
  target tests.
- **Read-only inspection**: do not edit target source files, install dependencies, commit, push, or
  create issues/PRs. Run target-controlled builds, tests, or fixtures only when every control in
  `Universal execution safety` is enforced; otherwise record a `needs_validation` blocker with a
  safe local validation plan.

## Argument mapping

- **`<scope_path>...`**: required non-empty list of repository-relative paths (files, modules, or
  directories) for `scope_paths` in `run-metadata.json`. Respect `.gitignore` and exclude vendored,
  generated, and build output unless repository evidence shows it ships in scope.
- **`--quick` | `--standard` (default) | `--deep`**: maps directly to the `security-audit` run
  profile (`quick`, `standard`, `deep`).
- **`--focus=<domains>`**: optional comma-separated focus filter to prioritize domain companion
  files in `skills/security/security-audit/` (for example: `auth`/`web` →
  `WEB-PROTOCOL-AND-AUTH.md`,
  `iac`/`cloud` → `CLOUD-AND-DEPLOYMENT.md`, `cicd`/`deps` → `SUPPLY-CHAIN-AND-RELEASE.md`,
  `data` → `DATA-ISOLATION-AND-LIFECYCLE.md`, `client` → `CLIENT-SIDE.md`,
  `rpc`/`messaging` → `PROTOCOLS-RPC-AND-MESSAGING.md`, `memory`/`rust` →
  `MEMORY-SAFETY-AND-BINARY.md`,
  `ai`/`llm` → `AI-AND-LLM.md`, `desktop`/`mobile` → `DESKTOP-MOBILE-AND-LOCAL-IPC.md`,
  `dos`/`availability` → `RESOURCE-EXHAUSTION-AND-AVAILABILITY.md`). Load only the companions that
  match the detected stack and focus.
- **`--budget=<N>`**: optional strict maximum number of delegated agent invocations across all
  phases. Apply the skill's budget gate and reserve critics and validation before hunting.
- **`--guidance`**: run in **Guidance mode** (targeted security analysis without the full six-phase
  workflow or output directory).
- **`--output=<dir>`**: optional output directory. Default is
  `~/security-audit-skill/<repo-name>/run-<N>` outside the target repository. Use an in-repo path
  only when the user explicitly provides `--output=<dir>` AND version control ignores that entire
  directory; otherwise stop and request an external path.

## Execution posture

Analyze through three simultaneous defensive lenses — **Auditor** (flaws and broken controls),
**Attacker** (realistic reachable exploitation path across a real trust boundary), and **Architect**
(trust boundaries, data flows, least privilege) — aiming for maximum real risk
reduction, not finding count.

Follow all six phases of `skills/security/security-audit/SKILL.md` in full audit mode:

1. **Reconnaissance** (`RECONNAISSANCE.md`): auto-discover stack, sensitive data surfaces, exposure,
   trust boundaries, prior runs, companion selection, `run-metadata.json`, `architecture.md`, and
   initial `coverage-ledger.json`. Ask at most 3 grouped clarifying questions only if missing
   context would materially change prioritization.
2. **Coverage-led hunting waves** (`HUNTING.md`, `ATTACK-CLASSES.md`, selected companions):
   dispatch isolated subagent hunters per ledger unit and run coverage-critic passes under write
   isolation.
3. **Candidate validation** (`VALIDATION-AND-REPORTING.md`): assign every candidate to a fresh
   independent source verifier.
4. **Structured output**: write `findings.json` and validate with `report-schema.json`,
   `validate-findings.cjs`, and `validate-coverage-ledger.cjs`.
5. **Independent record verification**: verify final source claims with fresh agents and reconcile
   corrections.
6. **Target-neutral report**: generate `REPORT.md`, `FINDINGS-DETAIL.md`, and `NEEDS-VALIDATION.md`
   from the validated records, with no live-probe instructions.

Never stop mid-phase: finish only in a complete validated state or with `run_status: "incomplete"`
and the exact reason disclosed in the report.

## Related security skills (optional follow-up only)

Do not auto-run these during `/security-audit`; mention them only when relevant as next steps:

- `threat-model`: if the user wants a standalone repository-scoped threat model persisted first.
- `triage-finding`: if the user brings existing scanner, SARIF, CVE, Linear, or GitHub alerts.
- `fix-finding`: if the user later explicitly authorizes fixing a confirmed finding with TDD.

## Final chat summary

Keep the final reply concise, actionable, and grounded in validated output:

- Run scope, profile, and status (`complete` or `incomplete` with reason).
- Top confirmed risks (severity, `path:line`, crossed trust boundary, and smallest effective fix).
- Key `needs_validation` blockers (missing non-source facts or sandbox limits).
- Coverage summary (what was covered, deferred, or out of scope).
- Exact paths to `REPORT.md`, `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`, `findings.json`, and
  `coverage-ledger.json`.

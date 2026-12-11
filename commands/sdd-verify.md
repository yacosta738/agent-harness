---
description: Validate implementation against specs — the quality gate
agent: kerrigan
---

Run the `skills/sdd/sdd-verify/SKILL.md` procedure inline as the primary agent.

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Artifact store mode: openspec

TASK:
Verify the active SDD change using the shared active change resolution rule. You MUST:

1. Check completeness (all tasks done?)
2. Check correctness (specs match code?)
3. Check coherence (design decisions followed?)
4. Run tests and build (real execution, not just static analysis)
5. Build the spec compliance matrix (behavioral validation)
6. Persist verify-report.md

Return a structured result with: status, executive_summary, detailed_report, artifacts,
next_recommended, and risks.

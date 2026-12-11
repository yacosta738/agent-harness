---
description: Investigate codebase and think through ideas before committing to a change
agent: kerrigan
---

Run the `skills/sdd/sdd-explore/SKILL.md` procedure inline as the primary agent.

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Change/topic: {argument}
- Artifact store mode: openspec

TASK:
Explore the codebase to investigate: {argument}. Read code, compare approaches, and optionally save
an exploration.md artifact.

Return a structured result with: status, executive_summary, detailed_report, artifacts,
next_recommended, and risks.

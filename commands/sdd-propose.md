---
description: Create a change proposal with intent, scope, and approach
agent: kerrigan
---

Run the `skills/sdd/sdd-propose/SKILL.md` procedure inline as the primary agent.

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Change name: {argument}
- Artifact store mode: openspec

TASK:
Create a proposal for the change. Read the exploration (if it exists) for context. Write proposal.md
with intent, scope, approach, risks, and rollback plan.

Return a structured result with: status, executive_summary, artifacts, next_recommended, and risks.

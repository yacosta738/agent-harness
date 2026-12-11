---
description: Create technical design with architecture decisions and approach
agent: kerrigan
---

Run the `skills/sdd/sdd-design/SKILL.md` procedure inline as the primary agent.

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Artifact store mode: openspec

TASK:
Create the technical design for the active change. Read the proposal first (required). Write
design.md with architecture decisions, data flow, file changes, and testing strategy.

Return a structured result with: status, executive_summary, artifacts, next_recommended, and risks.

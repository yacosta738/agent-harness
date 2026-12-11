---
description: Write detailed specifications with requirements and scenarios
agent: kerrigan
---

Run the `skills/sdd/sdd-spec/SKILL.md` procedure inline as the primary agent.

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Artifact store mode: openspec

TASK:
Write delta specs for the active change. Read the proposal first (required). Write specs with
Given/When/Then scenarios and RFC 2119 keywords.

Return a structured result with: status, executive_summary, artifacts, next_recommended, and risks.

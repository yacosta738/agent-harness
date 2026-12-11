---
description: Initialize SDD context — detects stack and creates the .agents/sdd structure
agent: kerrigan
---

Run the `skills/sdd/sdd-init/SKILL.md` procedure inline as the primary agent.

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Artifact store mode: openspec

TASK:
Initialize the SDD context for this project. Detect the tech stack, create the `.agents/sdd`
directory structure, and generate config.yaml.

Return a structured result with: status, executive_summary, artifacts, next_recommended, and risks.

---
name: sdd-ff
description: Fast-forward all SDD planning phases — proposal through tasks
---

Follow the SDD Kerrigan workflow to fast-forward all planning phases for change "arguments provided when invoking the skill".

WORKFLOW:
Run these sub-agents in strict sequence:

1. Delegate to `sdd-propose` — create the proposal
2. Delegate to `sdd-spec`; after its delta specs are ready, delegate to `sdd-design`
3. Delegate to `sdd-tasks` — break down into implementation tasks
4. Update `.agents/sdd/changes/arguments provided when invoking the skill/state.yaml` after EACH phase completes

Present a combined summary after ALL phases complete (not between each one).

CONTEXT:

- Working directory: the current workspace directory
- Current project: the current project
- Change name: arguments provided when invoking the skill
- Artifact store mode: openspec

CRITICAL: Do NOT execute phase work inline — delegate to the dedicated sub-agents defined in
opencode.json. Update state.yaml after each phase completes.

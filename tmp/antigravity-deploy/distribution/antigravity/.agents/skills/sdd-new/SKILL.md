---
name: sdd-new
description: Start a new SDD change — runs exploration then creates a proposal
---

Follow the SDD Kerrigan workflow for starting a new change named "arguments provided when invoking the skill".

WORKFLOW:

1. Create the change directory: `.agents/sdd/changes/arguments provided when invoking the skill/`
2. Delegate to `sdd-explore` sub-agent to investigate the codebase
3. Present the exploration summary to the user and WAIT for approval
4. Delegate to `sdd-propose` sub-agent to create a proposal
5. Update `.agents/sdd/changes/arguments provided when invoking the skill/state.yaml` with completed phases
6. Present the proposal summary and ask the user if they want to continue

CONTEXT:

- Working directory: the current workspace directory
- Current project: the current project
- Change name: arguments provided when invoking the skill
- Artifact store mode: openspec

CRITICAL: Do NOT execute phase work inline — delegate to the dedicated sub-agents defined in
opencode.json. Update state.yaml after each phase completes.

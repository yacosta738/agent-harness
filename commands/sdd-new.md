---
description: Start a new SDD change — runs exploration then creates a proposal
agent: kerrigan
---

Follow the SDD Kerrigan workflow for starting a new change named "{argument}".

WORKFLOW:

1. Create the change directory: `.agents/sdd/changes/{argument}/`
2. Run `sdd-explore` inline to investigate the codebase
3. Present the exploration summary to the user and WAIT for approval
4. Run `sdd-propose` inline to create a proposal
5. Update `.agents/sdd/changes/{argument}/state.yaml` with completed phases
6. Present the proposal summary and ask the user if they want to continue

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Change name: {argument}
- Artifact store mode: openspec

Only select the next phase after checking its prerequisites. Stop on blocked or partial evidence.

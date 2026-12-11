---
description: Fast-forward all SDD planning phases — proposal through tasks
agent: kerrigan
---

Follow the SDD Kerrigan workflow to fast-forward all planning phases for change "{argument}".

WORKFLOW:
Load each named SDD skill and run it inline in strict sequence:

1. Run `sdd-propose` inline — create the proposal
2. Run `sdd-spec` inline; after its delta specs are ready, run `sdd-design` inline
3. Run `sdd-tasks` inline — break down into implementation tasks
4. Update `.agents/sdd/changes/{argument}/state.yaml` after EACH phase completes

Present a combined summary after ALL phases complete (not between each one).

CONTEXT:

- Working directory: {workdir}
- Current project: {project}
- Change name: {argument}
- Artifact store mode: openspec

Only select the next phase after checking its prerequisites. Stop on blocked or partial evidence.

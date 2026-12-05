---
description: Turn the conventions of a repository into deterministic rules (linter config, custom lint rules, tests) that fail in seconds. Written conventions first, patterns that only the code shows second.
---

# Deterministify

Load `skills/workflow/deterministify/SKILL.md` and follow its instructions. Pass `$ARGUMENTS`
through unchanged as optional `[docs | conventions] [path …]` arguments:

- No mode: written conventions first, then patterns mined from the code.
- `docs`: written conventions only (docs, `AGENTS.md`, ADRs, guidelines).
- `conventions` (or alias `patterns`): patterns mined from jobs the code does in more than one way.
- Optional `[path …]`: narrow the run to specific documents or an area of code (use `./docs` for a
  folder literally named `docs`).

Invoking `/deterministify` authorizes creating or updating rules, baselines, rule tests, and
documentation links within scope, after the single confirmation stop when cards require user input.
It does not authorize commits, pushes, or opening pull requests without explicit user authorization.

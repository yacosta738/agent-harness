---
name: agent-readiness
description: Audit whether a website is ready for AI agents by combining two scanners, is-agentic.com and isitagentready.com, into one prioritized fix backlog. Use when asked if a site is agent-ready, to check llms.txt, MCP, agent skills or AI bot rules, or to improve an agent-readiness score.
---

# Agent readiness

## Run

    python3 scripts/scan.py <domain>

Needs Node (npx) and outbound network to is-agentic.com and isitagentready.com.

## Fallbacks when a scanner is unreachable

- is-agentic: GET https://is-agentic.com/api/v1/report?url=<encoded> (404 means no report yet) or
  MCP https://is-agentic.com/mcp
- isitagentready: MCP https://isitagentready.com/mcp, tool `scan_site`
- If both fail, say so. Never estimate a score.

## Report

1. Show both results side by side. is-agentic is 0-100; isitagentready is a 0-5 level. Never average
   them.
2. Build one deduplicated backlog:
    - P0: is-agentic `essential` failures, and failures flagged by both scanners
    - P1: `essential` partials and next-level requirements from isitagentready
    - P2: `recommended`
3. Skip protocols that do not apply (commerce, OAuth, MCP on a static blog with no API) and say why.
4. For each item: evidence, fix, effort.

## Verify

Redeploy, rescan, compare timestamps. is-agentic may return a stored report for up to 6 hours.

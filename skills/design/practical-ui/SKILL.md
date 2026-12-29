---
name: practical-ui
description: Design and review user interfaces with concrete, logic-based rules for hierarchy, colour, spacing, typography, microcopy, buttons, forms and accessibility. Use whenever the user builds, styles or critiques any UI (web or mobile screen, component, form, dashboard, landing page, design tokens), asks why a screen looks cluttered or "off", or says "revisa esta UI", "mejora el diseño", "paleta", "formulario", even without mentioning design guidelines.
---

# Practical UI

Distilled, in our own words, from *Practical UI* (2nd ed.) by Adham Dannaway.

## Principles

1. Every detail needs a reason that helps usability. "Looks nice" is not a rationale.
2. Minimise usability risk: low contrast, unlabelled icons and colour-only meaning are risks.
3. Minimise interaction cost (clicks, travel, typing, remembering) and cognitive load.
4. Conventional patterns first; innovate only where the product differentiates.
5. Decide from a small system (tokens, components, usage rules), not ad hoc values.
6. Accessibility is the floor: at least WCAG AA.

## Workflow: designing

1. Name the screen's main task and its single most important action.
2. Order content by importance. Start on the smallest screen, in greys.
3. Group with space first, containers only when space is not enough.
4. Apply tokens from `assets/tokens.css` (or the project's own, which win).
5. Add the brand colour to interactive elements only.
6. Run the checklist.

## Workflow: reviewing

Report findings ordered by user impact (blocks task > accessibility failure > friction > polish).
For each: what is wrong, why it matters, concrete fix (value or code). Do not report taste.

## Checklist

- [ ] Text contrast ≥ 4.5:1 (large text ≥ 3:1); UI component boundaries ≥ 3:1
- [ ] Nothing relies on colour alone
- [ ] Targets ≥ 48×48pt, ≥ 8pt apart
- [ ] One primary button at most per view
- [ ] Spacing from the scale 8/16/24/32/48/80; tighter inside a group than between groups
- [ ] Single sans serif, regular + bold, body line height ≥ 1.5, 40–80 characters per line
- [ ] Left aligned by default
- [ ] Visible labels, single-column forms, errors say how to fix
- [ ] Sentence case, verb + noun buttons, descriptive links
- [ ] Hover, press, focus and disabled states exist
- [ ] Long data and edge cases don't break the layout
- [ ] Squint test: the primary action still stands out

## References (read only what the task needs)

| Task                                     | File                         |
|------------------------------------------|------------------------------|
| Process, simplification, choice overload | `references/fundamentals.md` |
| Palettes, dark mode, states, tokens      | `references/colour.md`       |
| Grouping, hierarchy, spacing, grid       | `references/layout.md`       |
| Fonts, scale, text on images             | `references/typography.md`   |
| Microcopy and errors                     | `references/copywriting.md`  |
| Actions and destructive flows            | `references/buttons.md`      |
| Forms and validation                     | `references/forms.md`        |

Each reference links before/after diagrams in `references/images/`; view them when explaining a rule.

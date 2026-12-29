# Buttons

![buttons](images/buttons.png)

## Three weights

- Primary: solid brand fill, white text. Max one; none if no action dominates.
- Secondary: brand border and text, no fill. Equal-weight choices both use this.
- Tertiary: underlined brand text. Least important or destructive actions.
  Hierarchy must not depend on colour alone. Same shape across weights. Avoid light grey secondaries (read as disabled).

## Layout

- Left aligned, most important first; stacked and full width on mobile. Small dialogs: right aligned is acceptable if
  consistent.
- Multi-step forms: primary on the left, "Back" as tertiary at the top left.
- Single-field forms (search, subscribe): button attached on the right.
- ≥ 48×48pt (book's target; WCAG 2.2 AA minimum is 24×24, AAA 44×44), 8–16pt apart. Extend hit areas of small icons.

## Labels and icons

Verb + noun ("Save post"). Match icon and text in size and weight, or lower icon contrast.

## Disabled buttons

Avoid. Instead: keep enabled and validate on submit; remove the action and explain; or show a lock icon and how to
unlock. If unavoidable, explain nearby and keep it focusable.

## Destructive actions, scale friction with severity

1. Always: low prominence, out of the way, not red.
2. Light: confirm. 3. Moderate: red confirmation. 4. Heavy: red plus a required checkbox.
   Offer undo where possible.

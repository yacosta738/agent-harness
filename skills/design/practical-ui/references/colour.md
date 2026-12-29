# Colour

![palette use](images/colour-purpose.png)

## Rules

- Text 4.5:1; large text (≥24px, or ≥18.66px bold) 3:1; component boundaries and meaningful icons 3:1.
- Never colour alone: errors add icon + border + fill; inline links add underline.
- System colours: red = error/urgent, amber = caution, green = success, always with icon or text.
- Design in black and white first, then add colour with purpose.
- One brand colour, reserved for interactive elements. No brand colour on headings or static icons.
- Light brand colour: use dark text for actions and a ≥3:1 border. Brand colour that already means danger/success: keep
  actions neutral. Several brand colours: highest contrast for actions, rest decorative.
- Avoid pure black text on white and pure black dark backgrounds.
- Hierarchy through saturation, hue and contrast.

## Solid palette (one hue, HSB thinking)

| Role          | Use                  | Requirement on fill |
|---------------|----------------------|---------------------|
| brand         | links, buttons       | 4.5:1               |
| text-strong   | headings, body       | 4.5:1               |
| text-weak     | secondary text       | 4.5:1               |
| stroke-strong | input borders, icons | 3:1                 |
| stroke-weak   | decorative dividers  | none                |
| fill          | subtle backgrounds   | -                   |

Verified values: `../assets/tokens.css`.

## Dark mode

- Same roles; go well above minimum contrast. Lighten and desaturate the brand colour; if it stops looking like the
  brand, make actions white.
- Shadows barely show: express elevation with three surfaces, base < raised < overlay (lighter = higher).
- Test foregrounds on the lightest surface (overlay).

## Transparent palette

Use alpha-based foregrounds (black in light, white in dark) when elements sit on several surfaces, so they keep the same
relative weight. Hover and press become overlays (fill, then stroke-weak) with no new colours.

## States

Options: opacity, fill swap, elevation, underline toggle, quick subtle motion. Focus gets a visible outline.

## Tokens

- Primitive: `colour.number` (higher = more contrast), e.g. `grey.50`, `green.700`.
- Semantic: `element.tone.emphasis.state`, e.g. `text.strong`, `bg.brand.weak.hover`. Semantic tokens map to different
  primitives per theme.

## Contrast methods

WCAG 2 is the compliance bar. APCA can be a useful second opinion on dark UIs, but it is not a standard: it was removed
from the WCAG 3 working draft in 2023 (the book presents it as part of the draft).

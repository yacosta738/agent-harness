# Layout and spacing

![spacing](images/spacing-groups.png)
![hierarchy](images/hierarchy.png)

## Grouping (strongest first)

1. Common container. 2. Proximity. 3. Similarity (look alike = behaves alike; static badges must not look like
   buttons). 4. Continuity (aligned line; break it to end a group).
   Use the fewest containers that keep groups clear.

## Hierarchy

Levers: size, colour, contrast, spacing, position, depth. Method: group → order items → order sections → style by
importance. Validate by squinting or blurring.

## Spacing

- Points at @1x. Scale: xs 8, s 16, m 24, l 32, xl 48, xxl 80 (4pt steps for dense UIs).
- Start small in the innermost boxes and grow outwards. When unsure, take the larger step.
- Typical: card padding 24, column gap 32, section padding 80.

## Grid

12 columns for main containers (fewer on small screens), fixed gutters (32 desktop, 16 mobile). Small elements use
spacing tokens, not columns.

## Alignment

Left edge as anchor; don't break it with icons. Mix as few alignments as possible. Align different text sizes on the
baseline.

## Actions and resilience

- Actions close to their object; menu items large and near the trigger.
- Design for long strings, big numbers and overflow; don't truncate essential info (prefer middle truncation to tell
  items apart).
- Visible but subtle depth: elevate sticky headers and primary actions.
- Photos: put the subject on a rule-of-thirds intersection.

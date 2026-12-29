# Forms

![forms](images/forms.png)

## Structure

- Ask only the essential. One column; tiny related fields may share a row (expiry, CVC).
- Labels on top, close to their input. Hints above the field and visible.
- No placeholder as label (search is the exception: ≥4.5:1 and an accessible label).
- Field width matches expected input. Conventional styles; borders ≥ 3:1.
- Mark required (`*`, not red, explained at top; or "required") and optional ("optional"). Prefer opt-in + revealed
  field over optional fields. Short familiar forms (login) may skip marks.

## Controls

- ≤ ~10 options: radio buttons. Long known list: autocomplete (≤ ~10 suggestions, bold the differences).
- Small numbers: stepper with −/+ side by side.
- Checkbox: applies on submit. Switch: applies immediately. Positive phrasing. Stack options vertically.

## Long forms

Steps of ~5 related questions, easy first, progress shown, say what's needed up front, review before submit, confirm
next steps. Otherwise group under headings.

## Validation

| Approach                 | Use                  | Watch out                |
|--------------------------|----------------------|--------------------------|
| On submit                | default, simplest    | late feedback            |
| On blur                  | format errors        | poor for checkbox groups |
| While typing (debounced) | passwords, usernames | premature errors         |

Errors: above the field, icon + red border + tint; for several, a counted summary with links. Clear as soon as fixed.
Keep submit enabled.

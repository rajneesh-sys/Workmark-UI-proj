# Frontend accessibility and responsive verification

## Implemented controls

- The application shell includes a skip-to-main link and focusable main
  landmark.
- The mobile navigation is removed from keyboard and accessibility navigation
  while closed, supports Escape to close, and returns focus to its trigger.
- Route loading and route-load failure states expose status/alert semantics.
- Company details and confirmation dialogs restore focus to the invoking
  control when closed; if a lifecycle action removes that control, focus
  returns to the details dialog.
- Existing semantic landmarks, labeled forms, focus-visible styles, reduced
  motion support, and Radix-managed dialog/menu/select behavior remain in use.
- Route-loading and error-description text use the darker `ink-700` token.
  The prior `ink-500` token measured 4.26:1 on white and 3.98:1 on the
  workspace surface; `ink-700` measures 8.09:1 and 7.55:1 respectively.

## Responsive verification

The authenticated application shell was checked after changes at 1440, 1024,
768, and 390 CSS pixels; Playwright asserted no horizontal overflow at each
width. The closed mobile navigation's keyboard-focus issue was fixed and
regression-tested, including Escape close and focus return. The public sign-in
page and an employee attendance page also pass mobile-width overflow checks.
The company directory is checked at the same four widths, including keyboard
opening and closing of its details and confirmation dialogs.

## Verification limits

Focused Playwright checks cover keyboard operation and responsive navigation.
No automated axe/WCAG scan, assistive-technology test, Lighthouse audit, or
formal conformance assessment was performed. Do not claim WCAG conformance
from these checks alone. Contrast values above cover the route-loading and
error-description text only; they are not a complete color-token audit.

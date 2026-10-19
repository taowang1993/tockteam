# Shared Feature Calendar

Source commit `00f25d59` adds the same feature-drawn calendar to Form.DatePicker and Action.PickDate. This completes the finite source scope of `tockteam-qwzg.8.3.6.7`. The full 37-group implementation and current visual, accessibility, native and installed acceptance remain incomplete.

## Result

Calendar opens a six-week day grid with the selected day, today, unavailable dates, localized weekday names and month heading. Previous Month and Next Month retain typing focus. Arrow keys move by day or week, Home and End move within a week, Page Up and Page Down change months, and Shift changes those keys to years. Enter or Space chooses the highlighted date. Escape closes Calendar before dismissing the surrounding action picker; Tab continues normal form traversal. Typing returns to the existing date-expression suggestions.

Both surfaces reuse the existing date control, field styling, date parser, range checks and owned callback path. The original manual date/time input remains available inside Calendar. No React root, dependency, runtime, framework or permission system was added. Production Tailwind scanning includes the new calendar module.

The pure model performs Gregorian day/month arithmetic separately from local instant conversion. It clamps short months and JavaScript's final partial month, renders 42 bounded cells, and uses the existing injected clock/calendar. Date and All Day selections retain canonical local day values. Timed selections retain the current wall clock; choosing the same repeated-hour day preserves the exact fold and milliseconds. Nonexistent wall times and skipped whole days remain unavailable. Inclusive bounds retain the original Date versus DateTime meaning, including while All Day is selected.

Every choice checks the current owner, enabled state and current range again. Repainting revokes old day buttons. Closing, reset, replacement, mode changes, pending actions and disposal retire the popup. An unrelated controlled update preserves the browsed month; a changed value moves the highlight to that value. Resolved range errors clear after current bounds admit the highlighted day.

The keyboard and semantics design was informed by the W3C [date-picker example](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) and [combobox grid-popup pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). This implementation retains DOM focus on the primary expression field and exposes its active grid cell through `aria-activedescendant`. Source semantics do not establish actual assistive-technology behavior.

## Verification

Final parent selection: **104/104**, no failures, cancellations or skips, exit 0:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs calendar-final-20261020-d --test --test-concurrency=4 --test-timeout=45000 tests/user-raycast-calendar.test.ts tests/user-raycast-calendar-renderer.test.ts tests/user-raycast-date.test.ts tests/user-raycast-date-expression.test.ts tests/user-raycast-date-expression-calendar.test.ts tests/user-raycast-date-suggestions.test.ts tests/user-raycast-date-expression-renderer.test.ts tests/user-raycast-date-controls-renderer.test.ts tests/user-raycast-date-controls-runtime.test.ts tests/user-raycast-date-expression-runtime.test.ts tests/user-raycast-form-date.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-form-date-reset.test.ts tests/user-raycast-pick-date.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-field-focus.test.ts tests/user-raycast-action-panel-boundaries.test.ts tests/user-raycast-action-panel-runtime.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs calendar-types-final-20261020-b node_modules/typescript/lib/tsc.js --noEmit
```

The global typecheck and whitespace check exited 0. An independent 16-file selection passed **110/110**, overlapping the parent selection; do not add the counts. Its exact command, source/test hashes, log digest and receipt are in the adjacent JSON proof.

The first-party runtime fixture executes an owned React extension with effects denied. It confirms a timed Form calendar choice reaches the SDK with its exact clock, All Day reaches SubmitForm as a real Date with the full-day marker, and a PickDate calendar choice reaches its current callback. Detached day buttons cannot replay it. Fixture tests assert child-group shutdown and private-root removal. These are source/DOM/SDK-child checks, without actual native effects.

The initial public RED failed because Calendar had no feature-drawn grid:

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-calendar-renderer.test.ts
```

## Review

Total confirmed calendar-slice defects found during development: **3**, all fixed and verified, ranked by severity:

1. **P2 — Input-method Escape dismissed the outer action picker.** Affected path: `src/user-raycast-renderer.ts`. A legacy composition event with key code 229 bypassed the calendar handler but dismissed the surrounding PickDate group. The public expanded calendar check failed before the guard was added. The group now respects composition, handled/modifier events and key repeats. Final parent and independent selections pass. **Fixed and verified.**
2. **P2 — The new calendar module was absent from production CSS scanning.** Affected path: `scripts/build.mjs`. Calendar-specific utilities were not guaranteed to reach the built launcher. The new production-scanner assertion failed before the exact source entry was added. The focused CSS check and final selections pass. **Fixed and verified.**
3. **P3 — A resolved date-range error remained visible.** Affected path: `src/user-raycast-calendar-renderer.ts`. Widening bounds while preserving the value enabled the highlighted day but left the earlier error announced. Independent review reproduced it; the new public regression failed 1/1 before the fix. Repaint now revalidates that day and clears the resolved status, while a changed external value clears the previous attempt. The regression and final selections pass. **Fixed and verified.**

Parent and independent review applied all three required simplification, security/hardening and performance references. No further confirmed calendar source finding remains. The model and view stay separate from the existing field/action authority; work is bounded to 42 cells and date-domain arithmetic. No native latency or rendering-performance claim follows from these tests.

Corrections to test setup are separate from product findings. New tests initially counted field-focus notifications as mutations; they now distinguish date/action changes. Three old tests expected Calendar to focus the manual native input; they now require primary expression focus and explicitly focus the manual input before exercising their original draft/reset checks. One old suggestion test now expects an expanded grid popup. The pure helper corrected invalid date-domain and callback-count assumptions. A selection initially named a nonexistent action-panel test file and stopped before launching tests; a baseline loader initially omitted TypeScript stripping. Neither setup attempt is passing evidence.

## Separate Baseline Failures

The broader parent run was 109/113, including two calendar integration checks subsequently corrected and two action-panel image-feedback assertions at `tests/user-raycast-action-panel-renderer.test.ts:103` and `:135`. Both image assertions also failed with the exact saved baseline renderer/date-renderer loaded through a private standard-library hook: **9/11**. The independent broader run reproduced the same two failures, **119/121**. At this source checkpoint their cause was uninvestigated; they were tracked separately as `tockteam-qwzg.8.9.31.1`, without being counted as confirmed calendar defects or hidden by the passing date selections.

Follow-up commit `50aa6a92` established that those tests selected an empty alert in a closed dialog. Reusing the existing visible-alert helper repairs the checks without changing production behavior. The combined selection now passes **122/122**; see [Visible Action Alert Checks](2026-10-20-raycast-visible-alert-checks.md) and its proof for diagnosis and exact commands. The earlier results above remain historical evidence.

## Cleanup and Open Acceptance

The one-time parent audit checked 14 current wrappers/root groups: all 42 positive/negative PID probes returned ESRCH. All 84 logged disposable-root receipts were absent. Helpers and the independent reviewer separately checked their own wrappers/groups and reported fixture cleanup; the parent did not re-probe those IDs. This is owned-run evidence, without a complete historical descendant journal. The detailed audit is embedded in the JSON proof.

Existing screenshot scripts were inspected. No applicable current Raycast calendar capture script or supported extended-display control was available. No browser, Electron GUI, native date-picker, account, clipboard, Keychain, OS-input effect, third-party command, product build/stage, installed update or push was performed. No screenshot was produced. Actual 1512 × 949 CSS-pixel / 2× geometry, paint, clipping, pointer/keyboard behavior, assistive technology, runtime errors and installed behavior remain unverified. Restart Electron after a later permitted updated build/install to exercise the UX change.

The ledger now pins 543 files and retains all 37 unique requirement groups. Completion and requirement-audit flags remain false. Forms/date, general provider PKCE, native SVG/menu lifecycle and other full-parent acceptance work remain open.

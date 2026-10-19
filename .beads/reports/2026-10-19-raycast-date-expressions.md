# Raycast Date Expressions and Suggestions — 2026-10-19

The primary Form and PickDate date boxes now accept bounded English date phrases and show owned suggestions. Source commits: 6153ee39fa8fe52e26592094b89b9a9dceb98f29, 1cae15a90ca9a1e84dbf3201aef08cbace4514d2, 2d5b047ee105c8e5e7e678f347dfe63c0abe9e4e, a75bb7e4fe78ed9348ab4f61fe27cfde5ae0cd32. The full compatibility goal and date/calendar acceptance remain open.

## Behavior

- Documented examples: tomorrow at10am, in3days, next friday, 25dec, in1h and10min; a time alone prefers its next future occurrence. A later matching time in a repeated hour is considered before tomorrow.
- No Date, Now, Today, Tomorrow and Yesterday share one captured clock; bounds filter suggestions. Date-only mode currently omits redundant Now as an implementation choice, pending exact visual/native parity acceptance.
- Explicit day choices retain full-day meaning. Timed choices retain ISO precision and fold identity through the existing field/datePicked paths. Form submission drains accepted date edits; canceled, retired and replaced suggestions cannot replay.
- The primary box retains typing focus; Arrow keys, Return, Escape, Tab, composition and AltGraph use owned control state. Calendar opens the existing native editor. This is not the complete feature-drawn calendar.

## Finite Grammar and Calendar Policy

Supported families are today/tomorrow/yesterday and adjacent-day phrases; now/no date/none/clear; in N units, N units ago/from now and next/last day/week/month/year; bare/next/last/this weekdays (full names or three-letter abbreviations); day+named month or named month+day with optional four-to-six-digit year and valid ordinals; canonical calendar days/ISO instants/local date-times; and numeric slash/dot dates using the supplied date order. This weekday uses the next matching day including today. Missing years prefer the next valid annual date, including leap years.

Time forms include 12/24-hour notation, noon/midnight, optional seconds and up to three subsecond digits. A bare number is not guessed as a time; an at clause can use 10. Calendar years/months/weeks/days are integral; months/years clamp at month end, then calendar days are applied, then elapsed subday duration. Millisecond-representable decimal durations use exact integer scaling. Relative phrases admit at most 32 terms; text is bounded to 16,384 characters and controls/unknown/partial/impossible values are rejected.

Clock and calendar are injected. The local adapter rejects explicit missing wall times and whole skipped days, resolves full-day midnight jumps within the chosen day, and probes 17 nearby transition offsets for a future repeated-hour time. Explicit-date phrases retain the normal earlier-fold interpretation; canonical ISO retains its exact instant. Tests cover UTC, New York, São Paulo and Apia. Suggestion values must fit the current positive-year native calendar/wall representation; existing SDK exact-instant wires are unchanged. This is not universal natural-language, locale or time-zone parity.

## Verification

- Parent focused: 69/69, exit 0. Related: 262 total, 261 passed, one explicit optional archive source-hash skip, exit 0. Types: exit 0.
- Independent: 81/81 across 13 current files, exit 0; all three review references applied. Current manifest hashes match all 13 files. Earlier 10/65 receipts and historical test hashes are not final evidence. Counts overlap.
- Actual selected production Main owner, Manager and fresh first-party child exercised Form timed/day submissions, PickDate named date, No Date, Cancel and stale-event refusal with visible result text and zero native calls. The inert reviewed artifact scaffold executed no third-party command.
- Production CSS scan includes the new control, semantic focus styles and popup hidden state. Native editor fixtures now explicitly open Calendar; reset/focus targets the primary expression box.

Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-expression-final4-focused-20261019 --test --test-concurrency=4 --test-timeout=30000 --test-reporter=spec tests/user-raycast-date.test.ts tests/user-raycast-date-expression.test.ts tests/user-raycast-date-expression-calendar.test.ts tests/user-raycast-date-expression-renderer.test.ts tests/user-raycast-date-expression-runtime.test.ts tests/user-raycast-date-suggestions.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-date-controls-renderer.test.ts tests/user-raycast-date-controls-runtime.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-pick-date.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-expression-final2-related-20261019 --test --test-concurrency=4 --test-timeout=30000 --test-reporter=spec tests/user-raycast-form-activation.test.ts tests/user-raycast-form-choice-image-boundaries.test.ts tests/user-raycast-form-choice-images-child.test.ts tests/user-raycast-form-choice-picker-renderer.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-form-date-reset.test.ts tests/user-raycast-form-date.test.ts tests/user-raycast-form-editing.test.ts tests/user-raycast-form-entry-focus.test.ts tests/user-raycast-form-files-renderer.test.ts tests/user-raycast-form-files.test.ts tests/user-raycast-form-ipc.test.ts tests/user-raycast-form-navigation.test.ts tests/user-raycast-form-persistence.test.ts tests/user-raycast-form-presentation.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-form-values.test.ts tests/user-raycast-date-controls-renderer.test.ts tests/user-raycast-date-controls-runtime.test.ts tests/user-raycast-date.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-pick-date.test.ts tests/user-raycast-field-focus.test.ts tests/user-raycast-action-panel-boundaries.test.ts tests/user-raycast-action-panel-build.test.ts tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-action-panel-runtime.test.ts tests/user-raycast-action-shortcuts.test.ts tests/trusted-raycast-projection.test.ts tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts tests/user-raycast-date-expression.test.ts tests/user-raycast-date-expression-calendar.test.ts tests/user-raycast-date-expression-renderer.test.ts tests/user-raycast-date-expression-runtime.test.ts tests/user-raycast-date-suggestions.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-expression-post-fold-independent-20261019 --test --test-concurrency=4 --test-timeout=90000 --test-reporter=spec tests/user-raycast-date.test.ts tests/user-raycast-date-expression.test.ts tests/user-raycast-date-expression-calendar.test.ts tests/user-raycast-date-expression-renderer.test.ts tests/user-raycast-date-expression-runtime.test.ts tests/user-raycast-date-suggestions.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-date-controls-renderer.test.ts tests/user-raycast-date-controls-runtime.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-pick-date.test.ts tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-form-date-reset.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-date-expression-final4-types-20261019 node_modules/typescript/bin/tsc --noEmit
```

The JSON proof stores complete final argument arrays, file hashes, logs and runner receipts. It records 51 current-turn receipts, 510 recorded identities, 1020 positive/negative signal-0 ESRCH checks and 141 absent journaled roots. No complete descendant journal is claimed. First-party runtime fixture identity/removal is recorded. Child time-zone setup errors in attempts 01/02, old native-control selectors/focus expectations, a test date-order typo and the initial syntax/setup drafts were corrected; those are not product findings or behavioral RED claims.

## Review Findings

Total confirmed findings: 8, all fixed; 0 unresolved confirmed findings. These were pre-save implementation defects, not a claim that eight shipped bugs existed.

1. P2 — An accepted instant outside the native wall/year representation could become an empty native value and clear a Form date. Affected parser/renderer boundary: src/user-raycast-date-expression.ts. Suggestions now reject those values; parser RED and Form no-clear/no-submit checks pass.
2. P2 — Partial matching words such as tom/no prevented an offered preset from being accepted by Form validation. Affected src/user-raycast-date-renderer.ts and src/user-raycast-renderer.ts. Selection now replaces the draft transactionally and restores it on refusal; actual Form RED/GREEN passes.
3. P2 — A time-only phrase skipped a still-future second occurrence in a repeated hour. Affected src/user-raycast-date-expression.ts. Bounded local-fold resolution and pure/Form regressions pass; explicit-date and ISO policies stay distinct.
4. P2 — Binary floating multiplication rejected representable durations such as 1.001 seconds. Affected src/user-raycast-date-expression.ts. Exact integer scaling fixes the behavioral RED/GREEN case.
5. P2 — The style build did not scan the new date control. Affected scripts/build.mjs. Explicit source registration passes the production scanner/focus/popup CSS checks.
6. P2 — Resize passed Window to Node.contains and failed to dismiss the popup. Affected src/user-raycast-date-renderer.ts. Owning-realm Node checks fix the observed controller failure; resize/disposal checks pass.
7. P3 — Malformed ordinals such as 2st were accepted. Affected src/user-raycast-date-expression.ts. Strict suffix validation passes RED/GREEN vectors.
8. P3 — Valid but out-of-range phrases showed a syntax prompt. Affected src/user-raycast-date-renderer.ts. Range-specific explanation now passes its DOM check without changing admission.

Additional state checks protect fresh clocks on reopen, composition retirement, focus after blur, pending echoes, mode/reset changes and listener retirement. One unverified native-browser presentation concern remains separate: a partial native date with badInput and an empty value may show No Date in the expression placeholder alongside an invalid-field error; no dispatch/clear was observed and DOM tests cannot reproduce that native state.

## Acceptance Still Open

No actual browser/Electron/native effect, product build/stage/install, installed smoke, third-party command execution or push ran. The supported extended-display guard is not exposed in this thread; no actual display inventory was taken and no foreground workaround was used. There is no current screenshot. The installed app was not changed; source becomes visible only after a later approved build/install and Electron restart.

The complete feature-drawn calendar, native/keyboard/accessibility fidelity, current screenshots, installed and human gates remain required. All 37 requirement groups remain; the ledger stays incomplete. The historical date-expression gap ID is retained with current subset progress rather than deleted. Other compatibility obligations and the further pinned real-command audit remain open.

References: pinned Tinycast documentation was used only for behavior, and the pinned Raycast Form documentation/image for public labels and examples. Official [Raycast changelog](https://www.raycast.com/changelog/page/4) corroborates compound durations and future time preference; these product notes do not replace the pinned SDK baseline.

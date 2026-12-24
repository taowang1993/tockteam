# TockLauncher Keyboard Checks

December 24, 2026 · [Recorded results](checks.json) · [Offline verifier](verify.py)

**Six of the nine remaining keyboard checks passed.** Three still need live Mac evidence. The [eight open tracker entries](../2026-12-24-launcher-actions/report.md#eight-entries-still-open) share requirements, so they do not represent eight more sessions. This review found **zero new confirmed defects**.

## Session Toast

The signed Apple silicon build at `a93f0b2a` ran on the extended iPad display. Each control received one keydown and one keyboard activation. No repeated key or pointer event contributed to these counts.

| Check | Key and Control | Observed Result |
| --- | --- | --- |
| H09 | Return on [Record Primary](session-primary-ready-desktop.png) | [One primary callback](session-primary-result-desktop.png) |
| H10 | Space on [Record Secondary](session-secondary-ready-desktop.png) | [One secondary callback](session-secondary-result-desktop.png) |
| H11 | Return on [Dismiss](session-dismiss-ready-desktop.png) | [Back to Search regained focus](session-return-desktop.png) |

The runner opened each notification and dismissed the first two. The operator dismissed the third. Three requests returned, the same extension process stayed active and the app quit normally. The review covered six full-size and six native-size captures. An earlier timeout supplied no passes.

## Mac Global Shortcuts

The `extended_display` tool ran the compiled launcher in a private, locally signed Electron 42.3.0 runtime. The shortcut settings were prepared in the app. The operator pressed the physical keys. The menu retry used `7c8a5fe5`, which changed only the repository instructions. All 208 compiled files matched.

- **H12 passed.** Control–Shift–J moved from [Not Set](01-not-set.png) to [Unavailable](02-unavailable.png). Only the competing app received the first press. After it released the key and the runner selected Reload Shortcuts, the binding became [Active](03-recovered.png). The second press opened Check Shortcut View once. This run later timed out waiting for a different key.
- **H14 passed.** The operator reported one Control–Shift–K press. The app logged one successful silent command and stayed hidden. The runner stopped this attempt before the separate menu check.
- **H15 passed.** [Control–Shift–M](active-menu.png) created **Shortcut Menu Ready …** on the iPad. [Control–Shift–K](active-no-view.png) ran in a separate session. The original session received the selection 19.29 seconds after the silent command succeeded. It acknowledged `action-0` once. The native observer recorded **Menu Item Chosen**. The launcher stayed hidden. Earlier attempts never established the full sequence.

The screenshots show launcher states. The menu evidence comes from the app’s native menu observer, extension events and the operator’s selection. All three bindings were available afterward. The runner stopped the processes and removed the temporary apps, profiles and builds.

## Remaining Checks

- **H13** · Test Passphrase was empty and selected in the page. The display tool prevents the window from taking keyboard focus. Esc, reload and a single successful submission still need a live check.
- **H16** · The tool blocks native notifications. The exact **Command Could Not Run** banner remains unverified.
- **H17** · The tool blocks native warning dialogs. After dismissal, verify that Cancel retains focus through reactivation and past four seconds, then that Esc returns to search without another attempt.

All 244 automated shortcut tests passed separately. H08 remains skipped by request. Of the [72 observations](../2026-12-23-launcher-acceptance/review.json), 65 now have evidence for their stated scope, three remain paused and one is skipped. The missing Linear diagnostic, retained provider restriction and withheld release approval account for the other three. Native permission requirements and final acceptance still apply.

Run `python3 -IB .beads/reports/2026-12-24-launcher-keyboard/verify.py` from the repository root to replay the recorded results and verify all 11 review images.

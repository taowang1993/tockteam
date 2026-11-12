# Collection Choices Corrections

The failed installed attempt exposed two verifier mistakes and a transparent Dropdown popup. The source corrections now pass **146 checks across seven files, zero failures/skips**, full TypeScript checking, and Root plus independent review using all three references. A fresh signed package and installed visual check remain pending.

Three confirmed findings:

1. **P2 — Product, Source Correction Applied:** The shared popup used `bg-background`, whose `--dsw-alias-bg-base` token is absent from the built-in themes. It now uses the existing `bg-overlay`. The real installed capture showed underlying text through it. The installed driver now checks the open popup’s actual computed background before accepting a capture; rendered verification is pending.
2. **P2 — Tooling, Fixed:** The driver required one visible listbox after choosing North America had closed the popup. It now waits for the closed state, which the actual child/renderer regression also checks.
3. **P2 — Tooling, Fixed:** The Grid inspector read `aria-hidden` on the nested image instead of its decorative wrapper. The installed driver and source test now call the same inspector. The new actual-runtime check first failed with all three hidden attributes null, then passed after the wrapper fix.

The original failed attempt remains unchanged in its owning report. Its three captures, raw receipts and retirement inventory are archived privately; all143 observed actors and both owned roots retired. All nine runtime fixture directories from this correction were inventoried and removed after normal Manager shutdown and a fresh process census.

Commands and exact inputs are recorded in `verification.json`. No separate class-name test was added for the one-line style correction: the existing installed flow checks actual rendered color and will provide the screenshot. The click-to-ack duration remains an observation without a minimum-latency claim. Native, physical/IME, VoiceOver, human and full-goal acceptance remain open.

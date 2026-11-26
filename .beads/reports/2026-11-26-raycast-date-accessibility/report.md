# Date Picker Accessibility

Two confirmed findings were fixed in `c709d381`.

1. **P2 — Fixed.** A closed date field showed its selection as placeholder text. Chromium exposed the names of the timed Form date, date-only Form date and **Pick a Date** field with empty accessibility values. The shared date expression now exposes the selected date as its value and keeps edits separate. The browser verified first-key replacement, composition, Tab, Escape, an empty draft closed by resize, a controlled update, and one exact date callback. [Before](evidence/previous-renderer.json) · [After](evidence/fixed-renderer.json)
2. **P3 — Fixed.** The stylesheet exposed a disabled **All Day** row in date-only mode. The shared control now hides the row in Form and Action date pickers. Chromium measured the row at `display: none` in both cases and verified that timed fields still offer the checkbox. [Rendered Form](images/closed-date-values.png)

The failing checks reproduced the missing selected value, the empty-draft dismissal case, and both date-only visibility cases. All 84 related tests and the project TypeScript check passed. An independent review found the empty-draft edge and verified the correction. [Initial Value Check](evidence/closed-value-red.tap.gz) · [Empty Draft Check](evidence/empty-draft-red.tap.gz) · [Date-Only Checks](evidence/date-only-green.tap) · [Related Tests](evidence/date-checks.tap.gz) · [TypeScript](evidence/types.json)

Two builds matched on all 208 outputs. The signed arm64 package matched all 150 archived build outputs, 66 assets and 47 notice bodies. The first recorder failed after signing, and its initial recovery stopped while writing the receipt. A subsequent static inspection verified the existing app and produced the receipt. The private iPad test copy passed static verification and stayed closed. [Package and Stage Evidence](proof.json)

Physical keyboard, the native date popover and spoken VoiceOver still require a Mac session. The full source and installation gates for this revision remain open. [Keyboard and VoiceOver Guide](keyboard-and-voiceover.md)

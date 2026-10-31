# Hidden Launcher Control Panels

Finite source checkpoint: `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. The launcher stylesheet now gives hidden controls a scoped `display: none !important` rule. Visible controls retain their layout, other surfaces are outside the rule, and case-insensitive `hidden="until-found"` retains its existing behavior. No app, browser, native control, installed application, or screenshot was exercised.

Confirmed findings: **1**, fixed.

1. **P2 — Layout utilities can reveal hidden launcher management panels.** `plugins/skins/src/client/tailwind.css` had no applicable author hidden-state rule for the retained **Command Nicknames**, **Command Shortcuts**, and **Saved Text Actions** panels, each of which sets `hidden` while retaining `display: flex`. CSS can override the HTML hidden state, as described in the [HTML Standard](https://html.spec.whatwg.org/multipage/interaction.html#the-hidden-attribute). The compiled-rule regression failed on the actual Nicknames element before implementation and passed after the six-line launcher-scoped correction. This is source and CSS-rule evidence; actual Chromium pixels remain unverified.

The new regression in `tests/launcher-control-styles.test.ts` compiles the production source list through `buildTailwindCss`, extracts the real flat flex/hidden display rules unchanged, and matches their CSSOM selectors against the actual three control constructors in a private JSDOM document. It checks hidden/visible/hidden transitions, the launcher root, both root and descendant hidden-until-found states, and the outside-root scope control. Request callbacks fail if invoked; all controls and the document are disposed in `finally`. The original style test and its assertions remain unchanged.

The first computed-style probe was unsuitable: JSDOM 29.1.1 reported `none` for a hidden flex element even when supplied only `.flex{display:flex}`, and failed its outside-root positive control. That original probe and failed receipt are preserved and are **not** product RED. The genuine subsequent RED checks the missing matching author declaration directly. It does not implement or claim a browser cascade or layout engine. A later work-only fence attempt also rejected a legitimate type import under `plugins`; its script and failure metadata remain preserved. The corrected fence includes that explicit repository scope and succeeds.

Final checks passed:

- **11/11**, zero failures/skips/cancellations: `.stage/node-runtime/bin/node --test --test-concurrency=4 --test-reporter=tap tests/launcher-control-styles.test.ts tests/tailwind.test.ts tests/tailwind-observer.test.ts`.
- TypeScript: `.stage/node-runtime/bin/node node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/tsc.js --noEmit`, exit 0.
- `git diff --check`, exit 0. The final test run's 158 selected before/after rows match exactly, including local type-import dependencies, staged Node, and selected TypeScript tools. Dependency-tree sealing and a broader process census are not claimed.

Parent applied all three review references: simplification, security/hardening, and performance. The fix stays in the existing style owner, adds no runtime authority or dependency, and leaves request ownership and cancellation intact. There is no performance improvement claim. The adjacent evidence directory preserves the failed probe, genuine RED/GREEN, final receipts, fence attempts, source snapshots, independent review, and saved-file verifier.

The fresh CPU product build is pending after source reconciliation. Actual app visibility and screenshots require the supplied extended-display/owned-CDP tooling, which is absent from current capabilities; no fallback was launched. Restart Electron after the new source has been built to see the correction. The installed app is unchanged. All 37 groups, 131 clauses, exactly three exclusions, approved extra controls, and the outstanding native/fidelity/provider/installed/human gates remain part of the incomplete goal.

# Launcher Control Styles Review

## Scope and pins

Read-only review of the two-path stylesheet correction at repository HEAD `15809826d3c8230ee1cfcba890edcdd67c657b96`. No source, test, build, native, process-probe, or GUI code was executed.

| File | SHA-256 | Review role |
| --- | --- | --- |
| `scripts/build.mjs` | `5aa351541ed35dbce2546c83afc63c30f53403560640eb117ea066f7216f74c8` | Production Tailwind scanner allowlist |
| `tests/launcher-control-styles.test.ts` | `6ed6357005353210294322775509dfb11353dfd5d4bd74fad41f515728e374ef` | AST and compiled CSS regression |
| `scripts/tailwind.mjs` | `b3ff54d8346aa3952281461ff92b5686733616d2cd4d16dc9cddde0a1640d62b` | CSS compile/scan implementation used by test |
| `src/launcher-user-raycast-extension-appearance.ts` | `e117495a93febecf46ddf49775e6ee76b3a2f2292d279fa498bfab3af63279ba` | Actual editor class names |
| `src/launcher-user-raycast-command-shortcuts.ts` | `8c4743bb2c6b896c92c9f48a29f1f3fa0e728bd14aa2f10d819e03419c2c984b` | Newly registered editor input |
| `src/launcher-user-raycast-build-storage.ts` | `7926fb2ddd713482f35ef1ef7df705fdcb283fd7b3b1e79ac98291b7f626dc9b` | Newly registered editor input |
| `plugins/skins/src/client/tailwind.css` | `6ccde226620e24390b600423c8f222e0e24cb456a0a0c70d5161bf8b12aad4d6` | Tailwind entry CSS read by the compiler |

## Findings

**Confirmed findings: 0.**

- The production change adds exactly three scanner inputs: Command Shortcuts, Extension Icon, and Build Storage. Existing scanner entries remain in place.
- The regression test parses `scripts/build.mjs` with the TypeScript AST and extracts the literal `launcherTailwindCss` call's source array. It checks each source entry has exactly `base`, `negated`, and `pattern`, with the expected literal values. The test reads the build script as text; it does not import or execute `scripts/build.mjs`.
- The test compiles a direct scan of the three editor files, then compiles the allowlist extracted from the production build source. It checks the four-column grid, reserved preview height, explicit image dimensions, minimum button height, and both selected-ring utilities. The real allowlist scan also confirms all three editor files appear in Tailwind's scanner file list.
- The CSS compiler used by the test reads the Tailwind entry CSS and assets and calls Tailwind's compile/scan/optimize APIs. It does not launch the application, perform native work, or call the destructive build script.

Parent reported a genuine one-failure RED (the direct editor CSS positive control passed, but the real production scan lacked the grid utility) and a one-pass GREEN after the allowlist fix. I did not rerun either selector.

## Limits

This review confirms the source wiring and the assertions in the regression test. It does not verify actual visual rendering, accessibility in a running app, or installed-app behavior. The actual visual gate remains unverified and is retained for the parent's final acceptance.

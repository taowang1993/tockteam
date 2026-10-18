# Raycast Open With Chooser

## Status

The bounded modern `Action.OpenWith` and legacy `OpenWithAction` chooser is implemented and verified through first-party child, Manager and rendered-UI checks. This is not a claim that the full Raycast compatibility plan, actual OS application opening, product Main routing or installed release is complete.

Task: `tockteam-qwzg.8.9.28`.

## Behavior

- The public **`path`** prop, default **Open With** title, **Upload** icon value, shortcut and original-string `onOpen(path)` callback follow the pinned SDK 2.0.3 declaration. The legacy name uses the same implementation.
- Selecting the action opens the existing mounted-navigation List. App reads happen separately from native mutation authority. Loading, no applications, no search matches and sanitized lookup failure have distinct states; failure offers **Try Again**, and **Back** preserves the original screen.
- Searches cover the whole admitted app collection. Pages contain at most 64 app actions plus finite page controls, keeping the existing 256-action protocol bound intact. No apps are silently truncated to one page.
- Selecting an app uses the existing private chosen-application open request. Only an accepted opening can invoke `onOpen`; rejection, callback failure, stale owners and late lookup results do not fabricate success or replay the effect.
- Paths, dispatch selectors and provider diagnostics remain private in child callbacks. Only app display names and opaque handles reach the inert renderer. No new renderer process/IPC authority or dependency was introduced.
- Shared List/Grid rendering now displays declared search hints and collection-wide ActionPanel controls, including when there are no rows.

The 317,955-byte official `@raycast/api@2.0.3` declaration was fetched as inert data and checked against the pinned-version CDN metadata SHA-256: `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`. It was not installed or executed. No Tinycast implementation was read or copied for this implementation.

## Confirmed Review Findings

Total confirmed findings in this slice: **3**, all fixed and verified. Simplification, security/hardening and performance references were applied to the final changes.

1. **[P2] Collection-wide actions were absent from the visible interface.** `src/user-raycast-renderer.ts` projected the chooser's retry/page handles but only rendered item actions. The live browser flow could not find **Try Again**; a focused List/Grid DOM regression also failed. The shared renderer now renders direct collection ActionPanels with the existing action presentation/activation path, current-screen/detached-control guards and pending acknowledgements. The regression, related renderer tests and final live retry flow pass. This also makes the existing child-side page controls reachable; the 131-app child test proves bounded page/search behavior.
2. **[P2] Declared search hints were discarded.** `src/user-raycast-renderer.ts` created the search input without its `searchBarPlaceholder`. The **Search Applications…** regression failed before the one-line fix. Both List and Grid now preserve the plain-text hint without HTML interpretation or draft loss. Focused DOM and final rendered placeholder assertions pass.
3. **[P2] The reusable proof bridge dropped field acknowledgements.** `scripts/user-raycast-open-action-proof.mjs` discarded the Promise returned by `manager.send`, so rendered search could appear acknowledged before its callback settled. A PID-free emitted-Main regression failed, then passed after returning that Promise. No product IPC behavior was weakened; the final app-scoped search flow passes.

The missing Open With API itself was the requested feature gap: its initial public check failed 0/2 because both exports were absent, then passed after implementation.

## Verification

Final focused source suite: **189/189**, actual exit **0**, no skips:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-application-lookup-child.test.ts tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-application-lookup-contract.test.ts tests/user-raycast-applications.test.ts tests/user-raycast-native-applications.test.ts tests/user-raycast-native-applications-main.test.ts tests/user-raycast-open-with-api.test.ts tests/user-raycast-open-with-proof.test.ts tests/user-raycast-application-open-proof.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-detail-renderer.test.ts tests/trusted-raycast-effect-callback.test.ts
```

Additional finite, fake-only Host/Main adapter checks: **4/4**, actual exit **0**. The test selector excludes legacy self-spawning fixtures:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 --test-name-pattern='the application Host|isolated Main application adapter' tests/user-raycast-application-open.test.ts
```

Focused TypeScript **6.0.3** no-emit check: **7 roots / 391 files / 0 diagnostics**. Roots were Main, the SDK shim, renderer, three Open With tests and the collection-renderer test. Scoped whitespace checks passed.

Root `NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` still exits **2** on the same **15 diagnostics in six unrelated TockTutor/Graph test files**. No unrelated repair was attempted. Full root tests/build/staging and installed smoke were not run against the shared dirty outputs.

Installed React Doctor exited **0**, reporting 100/100 for five files in its selected plugin projects. Its project selection did not establish coverage of these root SDK/DOM modules; it is not claimed as an effective feature-wide React gate. No global tooling update or package installation occurred.

### Actual Child Checks

Final corrected runtime test: **6/6**, actual PID `90760` exit **0** before TAP inspection, in:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-open-with-prepare.noindex-bwrQvM
```

The tests cover both variants and callback acknowledgement, read/open/callback failures, settled empty/malformed results, 131-app paging and full-collection search, Back with late data and owner-close cancellation. Providers and opening receipts are fake; no OS app was opened.

An earlier 6/6 run (`ZOYaO8`, PID `90354`) had a weak empty-state wait that could observe an empty node while loading. The final test additionally requires `isLoading === false`; its corrected run passed. The earlier count is not substituted for that correction.

The final runtime owner `91eb044d-2eb6-45a0-adba-9580fc74f09e` returned supported STOP with 14 recorded processes and `remaining:[]`. Its subsequent UI preparation job failed before app launch because the supplied fixture pin set omitted three required Markdown inputs; runtime and preparation outcomes are separate.

### Rendered Flow and Screenshots

Final preparation producer: actual PID `92207` exit **0**. Supported preparation owner `ca656be8-f72a-44f6-88ce-996e8e98c4e3` stopped, seven recorded processes, none remaining.

Final UI root:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-open-with-ui-v7.noindex-OPJUCr
```

- Supported UI ID `8e632e84-5127-4c90-8964-80637847d07d`, root PID `92239`, observed birth `Sat Oct 17 08:59:52 2026`, display **96**. Loaded runner revision matched `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`.
- Playwright attached only to the returned owned endpoint. App-scoped keyboard/search/selection/Back, pending native refusal, accepted legacy callback, callback failure, private lookup error, retry and empty-state flows passed.
- Capture client actual exit **0** was collected before inspecting proof. Three synthetic opening requests occurred, zero real OS effects. Browser runtime errors and unexpected requests were empty.
- Screenshots verify **1512 × 949 CSS**, **2×**, **3024 × 1898 PNG**; built-in dark, no root/body skin, loaded fonts and the same sans-serif class used by `src/launcher.html`. CSS geometry is emulated on the extended display, not native-fit geometry.
- Supported STOP returned `stopped:true`, recorded processes `92239, 92241, 92242, 92245, 92290`, `remaining:[]`. The actual child `92290` is included. Manager-close callbacks alone were not accepted as whole-tree proof.
- Only the three allowlisted PNGs and a final proof were published through `publishTrustedRaycastProofExclusive`, which refuses existing destinations and writes `proof.json` last. The final proof keeps the capture evidence and separately identifies the public STOP receipt as a transcription, not a raw persisted SDK ToolResult.

Published chooser:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-open-with/open-with-chooser.png
```

Published error and recovery states plus proof are in that same directory. The image was visually inspected; human acceptance remains pending.

## Earlier Attempts and Limits

All earlier actors and clocks remain terminal; none was renewed or adopted:

- Initial `n8Z6MD` runtime window expired its pre-start reserve. No test was authorized; supported STOP returned five recorded processes, none remaining.
- UI preparation `bwrQvM` failed on the omitted required pin set; no UI app launched from `QPKyiQ`.
- Preparation `KaGbaX` succeeded and stopped; its UI data `By3n6B` was not launched after the proof bridge was corrected.
- UI `PxD2a8` / `3be8835d-87a9-4541-9f0e-602b62602fa0` failed because the new sampler omitted the required `fontsReady` field. No screenshot was published. STOP: four recorded processes, none remaining; that short attempt did not independently observe its brief extension-child birth, so no stronger native coverage claim is made for it.
- UI `jhyip7` / `8f909196-c4fe-4f34-a1b2-1433d77f3a47` failed a case-sensitive expected-caption check; STOP: five recorded processes, none remaining.
- UI `aOewvn` / `a70ac892-89ae-4f74-a67e-17b3469c854d` failed because the driver requested a textbox instead of the existing searchbox role. STOP: five recorded processes, none remaining. Its partial screenshot was not published.
- UI `EGAZP3` / `4216501b-4d07-4dea-93cb-02145fecb621` meaningfully failed at the invisible **Try Again** control, prompting the shared renderer fix. STOP: five recorded processes, none remaining. Partial captures were not published.

The reusable verification code remains under `scripts/`; run-specific profiles, bundles and unpublished data remain in private temporary roots. No foreground control, user-app attachment, global settings, Keychain/account/clipboard operation, third-party extension execution, guard/helper modification, shared `dist` rebuild, staging, commit or push occurred.

The full Tinycast-scope behavior ledger, ImageLike/asset icon coverage, generic menus/refresh, provider-specific gates, native effect observation, product Main/full-app composition and final installed compatibility matrix remain open. Goal mode is inactive. Restart Electron after a separately authorized product rebuild to load the new interface; these private previews did not refresh the running product.

# Mac Menu, Confirmation and Linear Verification

December 27, 2026 · Mac icons at `96e94ac6` · Linear at `be67605d` · Release on hold

**Both live icon checks passed.** The [new observations](icons.json) resolve the two open artwork checks in the [previous review](../2026-12-27-launcher-review/report.md#native-icon-observations). They cover the measured menu and confirmation in clauses 110 and 111. The earlier three failed runs remain in that review.

## Confirmed Findings

Three findings were confirmed and fixed. The two Mac findings are listed here. The [Linear finding](#linear-revocation-verification) has separate offline and live checks.

1. **Medium · A short menu opening could disappear from JavaScript.** The [Mac menu bridge](../../../src/user-raycast-menu-native.mm#L302) kept only the last state when a menu opened and closed before the callback ran. The launcher could miss the whole interaction. Commit `21df36e2` preserves the first and final states in one pending callback and checks that the menu still exists before the second delivery. The [AppKit regression](../../../tests/user-raycast-menu-appkit.test.ts#L74) reproduced the missing opening for a single popup and a burst. It now passes, including suppression of a queued update after teardown. The live menu opened and closed once. JavaScript received `[true, false]` in order.
2. **Low · A confirmation lost 32 points of content height.** The [confirmation window](../../../src/user-raycast-desktop-alert.ts) started at 520 × 420, then shrank to 520 × 388 as macOS attached the sheet. Commit `96e94ac6` measures the attached window and corrects a mismatch using the dimensions already bounded by the display. The [regression](../../../tests/user-raycast-alert-desktop.test.ts#L117) failed with the short sheet before the fix. It now covers a small work area and a window that already fits. The focused sheet, content and viewport were 520 × 420 before and after the inspector attached.

## What Appeared on the iPad

The separate Electron test used a temporary folder and document on the extended display. The production menu bridge, file icon helper and confirmation preload matched both clean builds byte for byte. The test left the clipboard alone.

- **Finder Menu Artwork** displayed a mint folder beside the label while AppKit tracked the menu. The capture contained 582 tinted pixels.
- **Finder Artwork Confirmation** displayed the folder beside the title. Both buttons were readable, the full focus outline was visible and the parent lacked focus. The capture contained 5,384 tinted pixels.

I inspected both captures and the dark review image. The menu and review PNGs matched their previous hashes. All 873,600 pixels of the 1,040 × 840 native confirmation matched the center of the 3,024 × 1,898 review image. The test dismissed the confirmation, stopped its processes and removed the temporary app and profile. The screenshots remain private.

## Linear and Release Status

Commit `103673d8` adds the [provider’s token type hint](https://linear.app/developers/oauth-2-0-authentication) when the access and refresh tokens can be distinguished. Identical values still produce one request with no guessed type. The [cleanup code](../../../src/user-raycast-oauth-client.ts#L194) requires a direct HTTP 200 and does not retry a refusal. The new [request assertions](../../../tests/user-raycast-oauth-cleanup.test.ts#L84) failed before the change and passed afterward.

Seven offline checks passed against the checkout and again against the exact worker and API from the clean builds. They cover a successful read, failed revocation, shutdown during a request, process retirement and a single-use link bound to the original command. The builds agreed on all 208 output files. The worker built directly in the checkout differed from the exported builds only in 72 lines containing dependency paths.

### Live Linear Check

**Sign-in and the read-only query passed. Local cleanup passed. The first pair of runs left provider revocation unconfirmed.** See the [subsequent live result](#live-linear-cleanup-result) for the new grant. The [two sanitized results](linear.json) cover the [reviewed sample](../launcher-linear-oauth-prepared-v2/report.md) with the command manager and a temporary owner at `811362e6`. This used the same inputs as the offline check, an in-memory token store and a loopback callback. It did not use the packaged UI, Keychain or Raycast links.

- The first approved link expired after two minutes. No token exchange or account query occurred. The local deletion check did not run because no tokens were issued to the test.
- On a separately approved attempt, Linear accepted sign-in. The code exchange and the query for the viewer ID each returned HTTP 200. The test checked for a nonempty ID and discarded it. It read no issues. The SDK removed its local tokens, and a follow-up read returned no credentials.
- The SDK sent two revocation requests. One returned HTTP 200 and one returned HTTP 401. The aggregate counts do not identify which token received which response. The runner correctly exited unsuccessfully. Both attempts stopped their process groups, closed their listeners and removed their temporary directories.

The owner checked [Authorized applications](https://linear.app/docs/security-and-access) in personal settings and reported that **TockTeam Linear Test** was absent. There was no entry to remove. [Linear’s OAuth documentation](https://linear.app/developers/oauth-2-0-authentication) describes 401 as an authentication failure. It does not guarantee that a successful request for one token invalidates the other.

All 11 offline checks passed with live access disabled. Four additional simulations used the same worker and sample. In one model the first successful request invalidated both tokens. In the other it invalidated only one and the other request failed. With either token processed first, all four cases reproduced the complete live result. The simulated provider retained zero tokens in one model and one in the other. The observed responses cannot distinguish the two. This run establishes no new product defect.

The [full upstream Linear package](../2026-10-29-raycast-linear-capacity.md) also exceeds the installation limits. This successful login covers only the pinned sample.

### Linear Revocation Verification

The [live attempt](#live-linear-check) still has one unconfirmed response. The app already deleted the local tokens. The earlier aggregate result cannot identify which token Linear rejected. There is no credential to retest.

**One confirmed finding, fixed and verified offline.**

1. **Medium · The two requests could complete in either order.** The [OAuth client](../../../src/user-raycast-oauth-client.ts#L187) previously sent both requests together. If the provider invalidates the entire grant on the first request, the access token could win that race and leave the renewable credential without direct confirmation. Both new ordering tests failed before `c992145f`. The SDK now tries the refresh token first. It reserves half of the existing 1.5-second budget for the second request if the first one stalls. Each HTTP 200 counts once. Every other response stays unconfirmed, and subsequent callers share the same result. Local removal still precedes the network calls. This reproduces an ordering problem. It does not establish the cause of the live 401.

**Verification method.** [Linear](https://linear.app/developers/oauth-2-0-authentication) distinguishes a successful revocation from a failure to authenticate. [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009#section-2.1) allows one revocation to invalidate related credentials. The [one-command test helper](../../../tests/fixtures/linear-revocation-verification.mjs) at `38a4ffae` keeps direct results separate from proof that the same read no longer works. It runs only in an isolated check. The launcher performs no extra account read.

Each live check requires fresh owner approval. After a successful viewer ID query, it can repeat that query once if the refresh revoke returned 200, the subsequent access revoke returned 401, local cleanup passed and the credential has enough time left. It checks for HTTP 401 with no data and the [authentication error type used by Linear’s SDK](https://github.com/linear/linear/blob/master/packages/sdk/src/error.ts). A valid viewer result means access still works. Ambiguous responses, expiry, incomplete cleanup and a refused refresh revoke cannot establish loss of access. The test never renews a token. It discards account identifiers and response bodies.

The [offline evidence](linear-revocation.json) covers 188 OAuth tests, 21 checks of the isolated helper, 13 command manager and local sign-in page checks, and TypeScript. The earlier 26 focused checks overlap the 188. Testing included both ways to receive one 200 and one 401, a surviving credential, an oversized response and shutdown during verification. The temporary build and callback listeners were removed. An initial port check found recently closed connections in `TIME_WAIT`. The unchanged check passed after they cleared, with sign-in disabled.

Run the source checks from the repository root with Node 24.20.0.

```sh
node node_modules/typescript/bin/tsc --noEmit --incremental false
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth*.test.ts
node --test --test-reporter=tap tests/user-raycast-oauth-linear-verification.test.mjs
```

The 13 additional checks used a temporary copy of the [pinned sample](../launcher-linear-oauth-prepared-v2/report.md), the helper, a freshly built child and a simulated provider. The copy used the new runtime hashes and checked token type hints. The command in the temporary directory was `node --experimental-strip-types --test --test-reporter=tap green-harness.test.mjs page-current-owner.test.mjs` with `SOURCE_RUNNER_SHA` set to the recorded runner hash. The archived sample remains unchanged.

### Live Linear Cleanup Result

**The tested Linear sample completed sign-in and lost access after cleanup.** At `be67605d`, the [two approved runs](linear-revocation.json) used the same sample, SDK, worker, test helper and runner as the offline checks. The first link expired before token exchange. The owner separately approved another attempt and asked to open the local page on the Mac.

On the second attempt, the code exchange and the viewer ID query both returned HTTP 200. The test discarded the ID. It read no issues. The SDK cleared its in-memory credentials, and a local check found no tokens.

- **Direct revocation.** Linear confirmed the refresh token revocation with HTTP 200. The access token revocation returned HTTP 401. The runner requires two direct confirmations, so it exited with code 1 and recorded `cleanup-failed`. The SDK warning stands.
- **Independent access check.** The [test helper](../../../tests/fixtures/linear-revocation-verification.mjs) repeated the same read once with the same access token before its expected expiry. Linear returned HTTP 401 with an authentication error and no data. This met the check for loss of access. The test never renewed a token or retried revocation.

These observations resolve the sign-in and cleanup requirement for this grant. They do not establish why the earlier runs returned 401 or guarantee that Linear always invalidates a pair together. Both process groups stopped, all sign-in listeners closed and both temporary roots were removed. The sample used neither the Keychain nor a Raycast link handler. The full upstream package remains outside the measured scope.

With live access disabled, all 13 manager and page checks passed again. All 66 focused checks below also passed. These reruns overlap the earlier test totals.

```sh
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-linear-verification.test.mjs tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-request-callback.test.ts
```

### Release Status

The [release review](../2026-12-27-launcher-release/report.md) covers the earlier version. The installation check correctly rejected its 27 records after the menu, confirmation and OAuth source changes. The updated version needs fresh installation records, the coordinated Desktop and command review, and an explicit release decision. No release was authorized.

## Verification

The focused run passed 667 tests and skipped the opt-in AppKit pixel check. Running that check separately passed all 17 image cases. TypeScript passed. The 35 release tooling tests and seven prior review tests also passed. The matrix matched all 1,085 source files. All 27 bundled-command tests passed.

In two clean source exports, `node scripts/prepare-core-tests.mjs` and `node scripts/build.mjs` succeeded. The first attempt to run the appearance tests skipped four cases because its private test directory was missing. With a separate owned directory per suite, all 27 checks for appearance, command launch, Open With and search dropdowns passed. The temporary exports and test directories were removed.

### Focused Commands

Run from the repository root on macOS with Node 24.20.0. The first three commands reproduce the targeted regressions. The final command reports the stale installation evidence.

```sh
node --test tests/user-raycast-menu-appkit.test.ts
node --test tests/user-raycast-alert-desktop.test.ts
node --test tests/user-raycast-oauth-cleanup.test.ts
node --test --test-concurrency=2 'tests/user-raycast-alert*.test.ts' 'tests/user-raycast-file-icon*.test.ts' tests/user-raycast-launcher-artwork.test.ts 'tests/user-raycast-menu-*.test.ts' 'tests/user-raycast-desktop-menu*.test.ts' 'tests/user-raycast-oauth*.test.ts' tests/launcher-owned-keyboard-session-proof-mode.test.ts
TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE=run node --test tests/user-raycast-menu-artwork-pixels-native.test.ts
node node_modules/typescript/bin/tsc --noEmit
node --test tests/release-version.test.ts tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts
node scripts/ueli/check-package-feasibility.mjs
python3 -IB .beads/reports/2026-12-27-launcher-review/verify.py
python3 -IB .beads/reports/2026-12-27-launcher-review/test_review.py
node scripts/ueli/installed-evidence.mjs --release
```

### Private Capture Replay

Set `CAPTURES` to the directory containing the original PNGs and `record.json`. This uses ImageMagick and the earlier review’s pixel comparison without opening an app.

```sh
python3 -IB - <<'PY'
from hashlib import sha256
from pathlib import Path
from subprocess import check_output
import json, os, runpy

reports = Path(".beads/reports")
prior = reports / "2026-12-27-launcher-review"
compare = runpy.run_path(str(prior / "verify.py"))["compare_centered"]
old = json.loads((prior / "icons.json").read_bytes())
data = json.loads((reports / "2026-12-27-launcher-remediation/icons.json").read_bytes())
captures = Path(os.environ["CAPTURES"])
for name, digest in data["hashes"].items():
    assert sha256((captures / name).read_bytes()).hexdigest() == digest
for name in ("menu.png", "modal.png"):
    assert data["hashes"][name] == old["pictures"][name]["sha256"]
state = json.loads((captures / "record.json").read_bytes())
assert data["inspection"] == state and not state["errors"]
assert state["jsTransitions"] and state["menu"]["tracking"] == [True, False]
sheet = state["modal"]
assert sheet["frame"] == sheet["requested"] == [520, 420] and sheet["viewport"] == [520, 420, 2]
def pixels(name):
    return check_output(["magick", "png:-", "-depth", "8", "rgba:-"], input=(captures / name).read_bytes(), timeout=15)
assert compare(pixels("native-modal.png"), sheet["png"], pixels("modal.png"), state["projection"]["png"]) == 873600
print("Verified both menu events and all 873,600 confirmation pixels.")
PY
```

# Owned Shortcut Intent Preparation

This is the first backend checkpoint of `tockteam-qwzg.10.4.4`, based on `3614fcf50bfc245228da1bb6102315fb4d99ea8e`. It adds a pending Host request owner and a strict data contract. **Production Main, preload and Root wiring are still pending.** No real key, app, browser, native addon, extension child, account, clipboard or Keychain operation was exercised. The full 37 groups, 131 clauses, three exclusions and approved extra controls remain active.

## Behavior

- `captureBinding()` retains the exact acquired registration beyond the opening dispatch. Unchanged reordering preserves it; removal/re-addition, pause or close cannot revive an old request.
- `prepareShortcut()` returns one coherent immutable command row, input definition and mode snapshot from the existing catalog path. `shortcutRow()` remains available as a wrapper. Management selection, search scans and existing approval/digest admission remain unchanged.
- The browser-safe view contract accepts exact bounded own-data records, detached frozen copies, one command row and its matching input definition. Automatic activation requires zero declared arguments. Refresh and dismiss requests carry only the current intent ID and result nonce. No argument values or callback functions enter these messages.
- The Host owner retains one pending request with a five-minute deadline. It checks the exact binding, window/document ownership, availability and result frame before use. A distinct internal shortcut handler prevents a retired request from falling through to ordinary search admission. Refresh issues a new opaque action in review mode. Claim freshly resolves the original command and validates inputs before transferring it to the existing command owner; it never starts a child itself.
- View commands and declared arguments require a visible palette; a no-view command without arguments may prepare while hidden and capture its existing origin. A refreshed frame always requires visible review. Busy actions are checked before show/origin work, during those asynchronous steps and at publication.
- Cancellation retires authority before independently stopping its timer/listener, clearing only its own result frame and notifying its owned window. Failed cleanup remains available for retry. Close prevents publication, drains an opening operation and preserves cleanup errors. Accepted actions transfer out of pending-input ownership.

## Confirmed Findings

Four confirmed implementation findings were fixed. Final parent and independent reviews have **zero remaining findings**. These are source/private-fake findings; no live native or GUI reproduction is claimed.

1. **[P2] Refuse busy work before origin capture or window presentation.** `src/launcher-command-shortcut-intents.ts` originally discovered an active action only at publication, after showing a view or reading no-view origin. Independent review identified this path. The expanded public test failed with one origin capture, then passed after the earlier check and ongoing idle predicate were added. The publish-time guard remains.
2. **[P2] Bound text before encoding it.** `src/launcher-command-shortcut-contract.ts` initially encoded an arbitrarily long string/key before checking its byte budget. A small 262,145-character regression demonstrated the work before rejection. The clone now checks remaining character capacity before well-formedness and UTF-8 encoding, while retaining actual UTF-8 and final JSON size limits.
3. **[P2] Keep source ownership separate from the old refresh nonce.** A refresh's publication changed the result nonce before the post-publication check, so its own old-nonce predicate rejected the valid new frame. The public refresh check failed, then passed after separating the synchronous source/binding/window fence from the prechecked old frame. Refresh requires a new explicit review and never repeats automatic activation.
4. **[P2] Require visibility for refreshed no-view review.** A no-view target with no arguments could retain its hidden automatic policy after being refreshed into review mode. The public claim test failed with a missing refusal. Review activation now requires visibility, and hiding the palette retires it.

## Verification

The new lease, metadata and intent boundaries each executed before their implementation and failed for their selected behavior; missing imports were not counted as RED. The first Host integration uses the real private catalog, registration owner and action store, a fake global-shortcut API and fake owned window, then re-admits an action through the existing command preparation. Its marker confirms that fixture extension code was not imported. Other tests cover data bounds, modes, ownership changes, timeouts, in-flight close, active-action preservation, cleanup failure/retry and preservation of newer unrelated frames.

Final parent command: **120 passes**, zero failures/skips:

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-shortcut-contract.test.ts tests/launcher-command-shortcut-intents.test.ts tests/launcher-command-shortcut-intent-lifecycle.test.ts tests/launcher-ipc-owned-frame.test.ts tests/launcher-ipc-owned-frame-lifecycle.test.ts tests/user-raycast-command-shortcut-inputs.test.ts tests/user-raycast-command-shortcut-targets.test.ts tests/launcher-ipc.test.ts tests/launcher-actions.test.ts tests/launcher-preload-bridge.test.ts tests/launcher-command-input.test.ts tests/launcher-command-inputs.test.ts tests/user-raycast-root-input-contract.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-root-search-main.test.ts tests/user-raycast-launcher-artwork.test.ts tests/launcher-result-images.test.ts tests/launcher-result-images-preload.test.ts tests/launcher-result-images-renderer.test.ts tests/launcher-result-images-contract.test.ts tests/launcher-command-shortcuts.test.ts tests/launcher-command-shortcut-registrations.test.ts tests/launcher-command-shortcut-registration-failures.test.ts
```

`node_modules/.bin/tsc --noEmit` exits zero. All three review references were applied: simplification, security and hardening, and performance. The independent final command passed **31 checks**:

```sh
.stage/node-runtime/bin/node --test --experimental-strip-types tests/launcher-command-shortcut-contract.test.ts tests/launcher-command-shortcut-intents.test.ts tests/launcher-command-shortcut-intent-lifecycle.test.ts tests/launcher-command-shortcut-registrations.test.ts tests/user-raycast-command-shortcut-inputs.test.ts tests/user-raycast-command-shortcut-targets.test.ts
```

Independent typecheck and whitespace checks passed; no raw independent receipt was saved. All 15 parent RED/GREEN/intermediate/final receipts are retained verbatim. The earlier 120-check broad run predates the expanded busy-effect assertion; only `-final.tap` establishes the final 120-check snapshot. Whitespace validation excludes only this family's raw `.tap` files.

## Evidence Pins

| File | SHA-256 |
| --- | --- |
| `src/launcher-command-shortcut-intents.ts` | `76a5cc66283ddded64304abb320b8ae8e4b7510bc9c9bbe95a9575430ea7000b` |
| `src/launcher-command-shortcut-contract.ts` | `3d897fb67b84d672507bc33fb2f24516e9d07696d77010c1317d139c7260912f` |
| `src/launcher-command-shortcut-registrations.ts` | `d9cc68c9c0c0e50471d72af51317472327e6844ea30876318dba08e3629e24b6` |
| `src/user-raycast-launcher-search.ts` | `760257caca176a4302145a7b72cde5dae994359ba73f2279cf8c3654d85cc219` |
| `src/launcher-actions.ts` | `f6eb80a45f97e4263a7af2934fe8cceb1de0b5e991838b4089eda9d30bf1d833` |
| `src/launcher-contract.ts` | `787d55e6e5b4bc7c86fa3f4d2aea9deaf03045f3516424b544a15598309e6b16` |
| Contract test | `21cbc0eaf2f5814803a96edafcc4fdfe7f0a68d9ea26c60a92656ac69c234b0c` |
| Intent chain test | `fec0d03d5b50a46160f398c4cf36d4d305e0e86862a9152dd4e0cba480341082` |
| Intent lifecycle test | `7b9b38a2b013e21e9cf8861a4d885cac7685fd233e9e1a8dc7535d1b3bf6ef93` |
| Registration/lease test | `8c5f53e8eb3560001edeee86482c34ea0f509b9258c9392c679a28b4cf6eafd7` |
| Target/input test | `93d58108f09d9e3b447e206f6e183a120cde8f8e718e8ef09c561b858ffbb56d` |
| Final 120-check receipt | `4a2abea32143470bb6aef16d10af32632aad8c020dbe7add09fba905ae5a08b9` |
| Bounded encoding RED | `5694a3062d579e81c7a259d1026322b822d20421cec9bca9a5e9deae81f7a649` |
| Refresh RED | `ceb1cec5bd2d58e9d1be00992ca7a15309afdb744ee64252285d7aeb3e84723d` |
| Hidden-review RED | `41fab9174f711ac339ddb366cc4b2974c8c380f8ba06ce4cc5d97a43fc27afd2` |
| Busy-effect RED | `009e6cfe1ce697edb21057af1c1939996ccf78ce955b849f49efc8866e10bb9a` |

## Remaining Work

Main must connect startup/settings/availability, an independently current owned window and the registered key. Its returned window lease must outlive the opening dispatch. Pending frames must also block ordinary search publication so a queued initial search cannot replace them. Preload/Root still need event buffering, existing input-form integration, review/expiry recovery and preservation of SDK/menu UI ownership. The binding editor and root shortcut/recorder coordination remain open. No product build or Desktop/native/installed/provider/fidelity/human acceptance follows from this backend checkpoint. The supplied extended-display tool is unavailable; no raw/main-screen/native fallback, ledger refresh or native/user-action replay was used. `.10.4.4` remains in progress.

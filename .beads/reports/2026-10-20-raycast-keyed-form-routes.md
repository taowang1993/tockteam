# Keyed Form Persistence

Saved source checkpoint: `887351aa3ccc832619f8c7a161c7d53edf5eb6b6`. Beads: `tockteam-qwzg.8.3.5.4.1`. Fully keyed pushed screens now restore their own accepted choices after reopening or restarting the child. The broader Form requirement and full Raycast implementation remain unfinished.

There are **4 confirmed findings**, all fixed within this bounded slice:

1. **[P2] Reopening the same keyed editor lost its saved choice.** An accepted selection was saved but a new React useId could not restore it after pop and reentry. Affected path: `src/trusted-raycast-compat-api.ts`. Fixed for fully keyed pushed ancestry and stable mounted-Form order; original public RED then final GREEN.

2. **[P2] A different keyed editor inherited another screen’s choice.** A cold child could reuse the same legacy React useId for a different keyed editor. Affected path: `src/trusted-raycast-compat-api.ts`. Fixed in the keyed route scope; direct-key and keyed-parent isolation pass. Unidentified-screen policy remains open.

3. **[P2] An intermediate scope helper was exposed on the extension API.** The helper let a command choose another route’s persistence identity within its own command cache. Affected path: `src/trusted-raycast-compat-api.ts`. Fixed by keeping the wrapper entirely internal. Source exports independently reviewed; separate runtime export introspection and a pre-fix RED were not run.

4. **[P3] Repeated remounts grew the screen’s identity map without a limit.** A long-lived screen retained every distinct mounted Form useId until navigation retired it. Affected path: `src/trusted-raycast-compat-api.ts`. Public RED then GREEN: 8,192 identities are allowed per screen lifetime and the next allocation fails explicitly before cache initialization.

The implementation uses private hashed ancestry and a transient mounted-Form slot map. Every pushed ancestor needs an explicit key; no labels, names or props are guessed. Root and unidentified-screen keys stay compatible, and ambiguous saved records are preserved. No SDK method or child-renderer interface was added. Stable mounted-Form order is the supported identity contract; remount/reorder and aborted-tree semantics remain limited.

Fresh final parent checks passed **91/91** across seven focused files. Independent persistence/navigation-callback checks passed **29/29**, with all three review references applied and no remaining confirmed findings. Counts overlap. Type checking exited **0**. Original restoration/isolation checks first failed **2/2**; the separate lifetime-map regression first failed **1/1** before the 8,192-slot guard. The two intermediate fixture corrections are recorded separately in the JSON proof.

Exact final verification commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs form-keyed-route-parent-green-20261020-d --test --test-concurrency=1 --test-timeout=30000 tests/user-raycast-form-persistence.test.ts tests/user-raycast-navigation.test.ts tests/user-raycast-navigation-callbacks.test.ts tests/user-raycast-form-values.test.ts tests/user-raycast-form-editing.test.ts tests/user-raycast-form-ipc.test.ts tests/trusted-raycast-can-i-use-preference-form.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs form-keyed-route-independent-green-20261020-a --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-form-persistence.test.ts tests/user-raycast-navigation-callbacks.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs form-keyed-route-parent-types-20261020-d node_modules/typescript/bin/tsc --noEmit --pretty false
```

React Doctor 0.9.18 scanned only the two named source files using the installed tool and offline flags. It exited **1** with **3 error candidates and 6 warning candidates**, all outside the changed code. Those existing candidates were triaged; this is not a clean lint result or a numeric score comparison. No global tool update/install or online score was run. Exact command, candidates, logs and hashes are in the JSON proof.

Source/test pins match the local commit and the independent pre-run pins. Parent process audits record one terminal check per owned wrapper/root/group; fixture groups were checked by their own teardown. The slot RED helper recorded one empty ps snapshot, and the independent reviewer recorded its own one-time ESRCH results. No historical IDs were re-probed.

The unidentified-screen and menu-lifetime choices remain unanswered. Generic Main OAuth setup, native-menu SVG, the real command matrix, full root/build/stage/package/notices/installed checks and human acceptance remain open. No screenshot was taken because the required extended-display route remains unavailable. This slice used first-party fake command fixtures and temporary runtimes only. The installed app was not updated; restart Electron after a later permitted updated build/install.

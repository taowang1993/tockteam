# Command Preferences API Source Check

Source revision: `183f339ccca98fb68d7e2130853b13402f60d8b7`. The pinned Raycast API 2.0.3 declaration includes both `openCommandPreferences(): Promise<void>` and `openExtensionPreferences(): Promise<void>`.

Total confirmed findings: **1**, fixed and verified at source scope.

1. **[P2] Missing public method in `src/trusted-raycast-compat-api.ts`.** Extensions calling command preferences could not use the required public `openCommandPreferences` export. A namespace-lookup regression first failed on the absent method, then passed after the source change. The new zero-argument method awaits the existing captured preferences provider, refuses missing providers and extra arguments, preserves current-provider failures, and rejects late completion after owner replacement. The existing `openExtensionPreferences` implementation and tests remain intact.

The method uses the existing provider path, which carries the command owner and origin; it adds no provider, channel, IPC, target argument, or native authority. Focused verification passed 11 API tests and 18 related owner/channel/Main checks; noEmit and whitespace checks passed. Root and independent review covered three references with zero remaining findings.

A fresh private first-party child also invoked `openCommandPreferences` through the built `@raycast/api` shim. It delivered the captured current command, digest and session to the fake Host settings provider, waited for that provider, then continued. The child retirement assertion passed for PID 86584, the temporary fixture root was removed, and the existing harness stopped esbuild in `finally`. This adds one compiled-child check (30 focused checks total); it uses no official Raycast tools, native compiler, GUI or actual settings window.

This is source-level evidence only. The existing `buildUserRaycast` API entry will include the new export when built; no application package was built for this change. The earlier signed product does not contain this new method. Runtime behavior in a fresh private package and broader acceptance remain open. Parent scope .8.2 and the full 37 groups, 131 clauses, 3 exclusions, 6 controls, and 13 unfinished families remain incomplete. Existing clause 67 and installed extension-preferences evidence are unchanged.

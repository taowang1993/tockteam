# Native Fixture Process Ownership

Five native fixture tests now retain the actual ChildProcess references returned by the existing owned-spawn API. Retirement checks use public group-retired proof rather than saved PID/PGID probes. Their compiler flags, native programs, parser inputs, vector expectations, output limits and platform skips remain unchanged.

Fresh verification:

- Four extracted original assertStopped helpers made eight numeric requests through inert ports; the zero-numeric-operations oracle failed with exit 1. Final helpers made zero numeric requests and four same-handle/group proof checks. Each also rejected false public proof.
- A controlled missing-PID/startup-error case exercised all five actual extracted run helpers. Saved originals produced five unhandled completion rejections (RED exit 1); final helpers produced zero (GREEN exit 0), while all five cleanup stubs received the same child handle. No real process-control calls or native execution occurred in these extracted paths; the outer harness read sources and wrote metadata.
- Exact five-fixture run: 5 passed, 0 failed, 0 skipped, 0 cancelled; exit 0 and empty stderr.
- TypeScript --noEmit --pretty false: exit 0, empty diagnostics.
- All 20 selected source-input identities and hashes were unchanged across both jobs. Both outer groups completed public retirement. Every compiler/fixture handle checked by the tests retired, and all five private roots were removed after proof. Sessions 53911/49967 and workers 50342/50343 are terminal and must not be queried again.

Actual fixture coverage was 47 injected Finder descriptor cases, 324 raster metadata vectors plus 12 transforms and 16 dimension cases, 7 fake menu-reconciliation cases, 11 fake Paste-dispatch cases, and 58 Foundation SVG style vectors. Finder and Paste universal Mach-O header assertions passed. These are fixture checks on this arm64 host; they do not establish x86 runtime behavior, live Finder/Clipboard/input behavior, compressed-pixel decoding, font lookup, visible native menus, app behavior or human acceptance.

Root read all five original wrappers and inline programs, both external Objective-C fixtures, the ten first-party native source/include files, and the TypeScript raster parser/assets before execution. Referenced native/product sources were unchanged. Cleanup uses exact retained handles, retries unretired handles and preserves roots on failed proof, incomplete recording or cleanup uncertainty.

Two draft findings were fixed before native execution: incomplete handle recording now fails cleanup rather than silently preserving a root on an otherwise successful test; completion rejections are observed before any setup assertion can throw, with the original promise still awaited by the normal race. Root and independent reviews applied code simplification, security and hardening, and performance optimization; 0 material findings remain.

Finite task: tockteam-qwzg.10.5.12.2.1.5.8. The bounded 19-file inventory now has 14 migrated files, 2 inert fake-process fixtures and 3 remaining candidates. This is not a repository-wide audit. The full 37-group / 131-clause goal with exactly three exclusions plus approved extras remains incomplete, including native presentation, installed/provider/human and final source/licensing acceptance and the 735.324 ms restore pause. No native64 or manual-interaction replay occurred.

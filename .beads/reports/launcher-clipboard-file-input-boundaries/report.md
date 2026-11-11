# Private Clipboard File Input Boundaries

Two additional public preparation checks passed on macOS: a FIFO with no writer and a bound, unconnected Unix-domain socket. Each retained its exact file URL, plain-text path and concealed marker, omitted TIFF, and reported no NSApplication. The fixture only uses the production byte-preparation header; it contains no application creation or pasteboard access/publication.

Each synchronous native preparation ran in a separate original-owned Node child with a three-second parent timeout and a combined 64 KiB output limit. Exit0 and null signal were required, so a timed-out/killed child cannot be counted as successful refusal. The FIFO-creation utility and both preparation children required canonical group retirement in finally. The original socket server was closed and its private short-path root checked before cleanup. The compiled fixture and main private root were removed after the compiler retired; the empty run-temp parent was then removed.

Actual pinned-Node command (HOME preserved, own TMPDIR, PATH=/usr/bin:/bin, LANG/LC_ALL=C): /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-clipboard-content.test.ts. Both runs passed16tests (15subtests plus parent),0skips/failures. Only two cases are new; counts overlap the older source gate and are not added to6,954.

Full TypeScript command: pinned Node node_modules/typescript/bin/tsc --noEmit. The first run failed at the added UID assertion because getuid is optional in cross-platform Node types; the optional-call correction passed the second full check. The original failure is retained. No production source, native header or C++ fixture changed. These are additional verification cases for existing defenses, so baseline GREEN is expected; no RED or new behavior implementation is claimed.

Root and independent static review applied all three review references. Independent review found0material issues; Root ran the tests and typechecks. Confirmed findings:1test-preparation finding, fixed;0product findings.

1. [P2] A direct getuid call in the new Darwin-only test did not typecheck because a runtime platform skip does not narrow Node's optional method. Affected path: tests/user-raycast-clipboard-content.test.ts. Fixed with an optional call; final full noEmit passed.

Unverified: concurrent file mutation (the fixture has no deterministic synchronization point inside the read, and a writer timing race would be unreliable), decoder/process resource envelope, remaining image-format matrix, live Clipboard publication, Electron/signed/installed and human acceptance. This closes only finite task .8.32.2, not parent .8.32 or the full37groups/131clauses/three exclusions/six controls. The separate native command-link permission refusal stays unverified; no app or permission prompt was run here.

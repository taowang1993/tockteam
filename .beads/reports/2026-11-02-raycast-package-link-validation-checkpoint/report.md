# Package Link Validation Checkpoint

A bounded pure resolver now expands authenticated symbolic-link metadata, detects repeated resolution states and stops at explicit path-size, path-depth and expansion limits. It reports a needed target when the complete namespace identifies a link whose target has not been loaded. It never follows filesystem links. Its conclusions require complete authenticated link metadata and true-directory parents; lexical resolution does not prove target existence or usability.

The cycle test genuinely failed before implementation and passed unchanged afterward. The focused two-file run passed all 18 checks with no skips or cancellations. The checks cover indirect links, pending targets, cycles, exact limits, escaping paths, malformed lookup results and synchronous callbacks. Independent review applied all three references and found zero material module or test issues. Root verified the source, tests, receipts and review bindings.

The authenticated saved stage inventory contains 18,831 links, all with mode `120755`. All pass the initial relative-path and leading-parent-component checks. Keeping every full path/target description would require 6,144,445 bytes, above the 4,194,304-byte validation cap. No complete target map was retained, and the actual graph has not yet been checked for cycles.

That census sealed its compressed source, parser EOF, logical inventory and descriptor counts, then saved the result. Its wrapper subsequently exited 1 because the console summary referenced an undefined variable. The exact error, saved result and Root data admission are retained. The historical census script remains frozen; its exit is not reported as operational success.

Next work is the compact metadata graph consumer, using a bounded path-hash index and only the targets needed for resolution. The actual directory/link filesystem adapter, complete copied-tree hash/inventory verification, offline package inputs and guarded package protocol remain open in Task `tockteam-qwzg.10.5.12.11`.

No package owner, GO, full-stage copy, dependency acquisition, builder, signing, app, native or installed check occurred. The full goal remains incomplete: 37 groups, 131 clauses, exactly three exclusions and the approved extra controls.

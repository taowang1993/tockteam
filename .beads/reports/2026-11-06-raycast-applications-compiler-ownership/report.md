# Application Compiler Ownership

The application-helper builder now supplies its registered ChildProcess as the second onProcess argument. The existing PID remains first. This is the only builder change; compiler flags, cleanup ownership and default behavior stay the same.

The test retains compiler and helper handles and checks public group retirement. Output overflow and timeout reject into finally cleanup, and all promises are observed before callbacks can fail. Its private root is removed after all eight expected handles are known and retired; uncertain roots are preserved.

The new test first ran against the unchanged builder. Its observer-abort cleanup completed and the root was empty, then the expected missing-handle assertion failed. That private RED root remains preserved. After the one-line callback change, the same test passed: two compiler lifecycles, a universal arm64/x86_64 helper and all six original malformed-input refusals. All eight retained handles passed retirement checks and the GREEN root was removed.

TypeScript --noEmit exited 0. The existing selected integration wrapper also passed all six in-memory Git/compiler/helper cases, covering failed-cleanup custody and retry fencing. Each outer verification group retired; five captured source/header pins remained unchanged during the real test and typecheck.

Root read the native entry point and validation header. The selected malformed requests are rejected before application, AX, Finder or named-path operations. This checkpoint executes no valid application query and initializes no NSApplication. Root and the independent reviewer applied all three review perspectives with zero remaining findings.

The native source, runtime application artifacts and full compatibility acceptance remain outside this observer and fixture change. The broader cleanup classification stays open.

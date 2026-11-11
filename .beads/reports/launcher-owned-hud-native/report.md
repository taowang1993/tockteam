# Owned HUD in the Signed Mac App

Signed product **f25c66a9**, exercised with harness **b4568725**, displayed the exact first-party SDK HUD, hid its captured Launcher, closed after **2.003 seconds**, and retired the command naturally. The app and original supervisor both passed their strict checks and cleanup. No window took native focus; SecurityAgent did not appear; all **16,458** protected files were unchanged. All **72** observed actors retired.

The HUD surface is **640×160** at primary-display bounds **436,428**, captured as an unresized **1280×320** WebContents PNG. The separately emulated Launcher return capture is **3024×1898**, dark, with no skin and no renderer Node access. This receipt covers the immutable no-view fixture and normalized default close options.

![Owned HUD Fixture](native-hud.png)

The Main-only build reproduced the signed c5 baseline across **1,073 inputs** and changed exactly four authorized TypeScript sources. Deep, strict ad-hoc signature verification passed. The remaining **3,895** archive files, native modules, notice and sidecar payloads matched c5. Combined focused checks passed **171/171** with zero skips; TypeScript passed. Seven observer cases passed. Root and independent reviews found zero remaining findings after correction.

The first two attempts remain failed in the archived raw receipts. The first observer relied on a show event that the real inactive show did not emit. Its behavioral regression failed before correction; the observer now delegates the actual native method and measures visibility after return. The second reached the real HUD and normal app exit, then exposed a missing children array in scene aggregation; that return contract was corrected.

On the final run, the app and supervisor passed, while the outer post-reader exited 1 after a process census renamed the retired child to **(node)**. The corrected readback exited 0 by matching the original captured child birth, parent, group and executable path in both censuses. It verified all **222** original input records before and after, used only Node built-ins, and wrote a new verification receipt. It preserved the original outer exit and all raw receipt fields. No additional app was launched for that correction.

Evidence: [App](evidence/app.json), [Supervisor](evidence/supervisor.json), [Corrected Readback](evidence/readback.json), [Readback Source](evidence/readback.mjs), [Package](evidence/package.json), [Build](evidence/build.json), [Launcher Return](launcher-returned.png). [Verification Index](verification.json) binds the copied artifacts and source revisions.

The full compatibility goal remains open: **37 groups, 131 clauses, exactly three exclusions and six adjacent controls**. Broader installed and human acceptance, provider/OS effects, and the interrupted performance comparison remain separately tracked. The native PNG records the HUD WebContents surface together with visible-window checks; desktop-compositor and human acceptance retain their separate status.

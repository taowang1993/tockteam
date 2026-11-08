# Disposable Installed Detail Media

Signed product **173e6f94** passed Detail Media from one disposable **Applications** copy. The proof runner at **290c14b5** verified the copied bundle, launched its executable, and matched the 1,154,911 bytes of Launcher JavaScript Chromium loaded from that copy. The Launcher stayed nonfocusable on the primary display. Both reviewed captures use Default Dark at an emulated 1512 × 949 CSS viewport and DPR 2. [App Receipt](evidence/app.json) · [Standalone Capture](evidence/packaged-detail-media.png) · [Selected Row Capture](evidence/packaged-detail-media-selected.png)

Chromium decoded the exact inline and local-server PNGs. At 480 CSS px, the 640 px inline image box narrowed to 420 px and fit the Detail body. Arrow Down replaced the selected red image with the blue image, and **Back** restored the standalone body in the same child session. The three sampled pixels matched the previous signed run. [Media Readbacks](evidence/app.json) · [Direct Signed Run](../launcher-packaged-detail-media/report.md)

The two link controls had distinct owned action IDs. Enter on **Owned Markdown Link** displayed **Browser is unavailable for this owner**, and the control re-enabled. Chromium issued zero HTTP(S) requests during the scene. The local server received one `GET /image.png` with status 200 and then closed. The installed scene covers the guard. Earlier stand-in Host tests cover successful acknowledgement, and real macOS browser opening remains open. [Guard Readback](evidence/app.json) · [Host Checks](../launcher-packaged-detail/report.md)

The single-install routing check reproduced the initial refusal before the runner admitted the scene. All 79 focused runner, fixture, and Markdown image checks passed, along with TypeScript. The app and supervisor exited normally. Removal preserved all 1,370 private profile entries, all 15,958 protected entries matched, and both roots and all 102 recorded process identities retired. [Runner Check](/Users/taowang/projects/tockteam/tests/raycast-packaged-desktop-proof.test.ts:146) · [Retirement](evidence/retirement.json)

## Release Evidence

Each of the three signed packages used by the earlier bundled and reviewed-command checks has the same 3,895 ASAR file paths as the current package. In each comparison, 3,890 files match byte for byte. The five differences are Main, Launcher JavaScript, its source map, Launcher CSS, and the native menu addon. The three bundled extension archives, preload, and extension API and child code match. The earlier execution results remain tied to their recorded package versions. [Archive Comparison](evidence/matrix-package-comparison.json)

The current archive retains both tracked root notices, all 47 runtime notice entries, and the tracked built-in artwork provenance. Forty-six notice files match the declared dependency license files byte for byte. The `@nodable/entities` entry matches its generated supplemental notice. [Notice Inventory Audit](evidence/notice-audit.json)

One documentation finding remains open.

1. **P3 — The shipped CommonMark notice says Markdown images are unavailable.** That description conflicts with the verified inline, owned-asset, and HTTP image support. The exact text is present in the current package. Correcting the description remains part of final notices reconciliation. [Notice Source](/Users/taowang/projects/tockteam/THIRD_PARTY_NOTICES.md:156)

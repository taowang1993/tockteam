# Packaged Collection Viewport and Recovery

The signed private Launcher **5e8649a6** with runner **13775f99** kept all eight measured selected rows fully inside the 1512 × 949 CSS-pixel viewport at 2× device scale. The earlier source preview placed row 63 at y=4240 against viewport y=366–933 and changed seed row 79 at y=1380 against viewport y=386–933. [App Receipt](evidence/app.json)

| Interaction | Selected Row | Page | Scroll Offset (px) |
| --- | ---: | ---: | ---: |
| Initial Seed | 63 | 1 | 3055 |
| Arrow Down | 64 | 1 | 3115 |
| Arrow Down Across Pages | 65 | 2 | 46 |
| Changed Seed | 79 | 2 | 195 |
| Back to the Mounted List | 79 | 2 | 195 |
| Rejected Callback | 80 | 2 | 600.5 |
| Successful Retry | 81 | 2 | 600.5 |
| Later Rejected Callback | 82 | 2 | 600.5 |

The first alert was still visible 8.9 ms into a 700 ms retry. It cleared when that callback succeeded. The next rejection produced its own alert. A focused renderer check covers foreign outcomes and a retry that finishes on another screen. [Viewport Capture](captures/packaged-collection-viewport.png) · [Mounted Back Capture](captures/packaged-collection-mounted-back.png) · [Recovered Capture](captures/packaged-collection-recovered.png)

The first run timed out in the **Actions** popup. The successful run used the selected row's visible buttons. The outer verifier initially rejected the two standard smoke flags. The corrected verifier read the same terminal receipts offline. The signed app, extension child and supervisor all stopped. The protected inventory matched all 15,807 entries, and the four private run roots were removed. [First App Attempt](evidence/first-app.json) · [First Supervisor Attempt](evidence/first-supervisor.json) · [Supervisor Receipt](evidence/supervisor.json) · [Protected Inventory](evidence/protected-files-metadata.json) · [Retirement](evidence/retirement.json)

The Default Dark captures had identical selected and neighboring row fill pixels, `[27,27,27,255]`, at two interior sample coordinates. The captures establish geometry and recovery. The visual fill and system-installed and human acceptance have separate gates.

The scoped source and runner suite passed 96 tests.

```sh
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=45000 \
  tests/user-raycast-collection-renderer.test.ts tests/raycast-packaged-desktop-proof.test.ts
```

# Live Menu Bar Icon Comparison

**Sharing the circle icon preserved the visible behavior of both test items.** I inspected 16 native screenshots from a fresh signed test app on December 18, 2026. Opening **Saved benchmark-062** highlighted the left item. Opening **Saved benchmark-005** highlighted the right item. Both circles remained legible and each menu bar returned to its exact starting pixels after closing.

[Open the side-by-side review](menu-icons.html) · [View the full comparison image](menu-icons.png) · [Inspect the capture measurements](manifest.json)

![Separate images and one shared image before, during and after opening each item](menu-icons.png)

## What the Screenshots Show

- The separate and shared versions have identical resting and closed pixels. For each open state, the largest difference was 2 out of 255 in any color channel. Neither open state was pixel-identical between versions.
- The dark outline of each circle matched in the two versions, including when highlighted. The check compares dark pixels in the same small box around each circle. It excludes the text and menu bar edge.
- Opening 062 changed 10,703 of the 22,320 pixels in its half by at least 12 color levels. Opening 005 changed 10,721 in its half. In both versions, the rounded highlight extended four pixels across the middle, changing 56 pixels there. The other circle stayed unchanged.
- The disabled **Loading…** menu matched exactly in each pair. [062 separate](fresh-062-menu.png) · [062 shared](shared-062-menu.png) · [005 separate](fresh-005-menu.png) · [005 shared](shared-005-menu.png)

## How the Check Worked

Two locally signed builds used revision `ffaf50dc` and Electron 42.3.0 on Apple silicon. A test-only copy of the first-party native menu code measured image identity and native menu events. The application source remained unchanged. Each pass restored two real menu bar items in one turn. The reference used separate system images. The second pass shared the same unmodified image between buttons. The two original saved menu payloads and button widths matched.

The first run recorded manual interaction with 062. The separate and shared versions each delivered opening and closing events. The second run supplied the visual evidence independently. It invoked each test button directly through AppKit and closed its inert menu on a timer. Both native events occurred during each accepted capture. The synchronous test action let the JavaScript notification queue combine events, so only the first run establishes delivery of both JavaScript transitions. Neither run invoked an extension action.

Only the two test items and their own menu windows were captured. The accepted captures came from the active menu bar of the extended iPad display at 2×. The menu bar strips are 744 × 60 pixels and the individual menus are 372 × 68. The review page displays enlarged copies. The pixel tests use the original PNGs.

The first reference attempt captured an inactive menu bar without a highlight. Three shared attempts lost a stable display or item position. Those attempts are excluded. The first comparison script assumed the items appeared in creation order. I corrected the analysis to identify the side from both button frames and the open menu’s position. The accepted images and thresholds stayed the same. [Run evidence and frame positions](result.json)

## Scope and Verification

There are **zero confirmed new product findings**. This comparison covers two saved items in the observed menu bar appearance. The disabled menu is intentional. The [64-item restore delay](../2026-12-18-raycast-menu-rendering/report.md) remains open. This check measured no speedup and made no change to the shipping app.

Both runs passed 116 menu tests and five controls each. The capture run also passed five region and highlight checks. Two additional tests verified the corrected position mapping. Both apps exited normally, both signatures verified after exit, and the temporary builds, installations and profiles were removed. The registered app links stayed unchanged. The offline review used a 1512 × 949 viewport at 2× and reported no browser errors.

Recheck all 16 original images and the comparison page from the repository root with Python 3 and ImageMagick 7.

```sh
python3 -I -B .beads/reports/2026-12-18-raycast-menu-icons/verify.py
```

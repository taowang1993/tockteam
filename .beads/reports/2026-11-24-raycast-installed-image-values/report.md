# Public Raycast Image Values in the Installed App

The signed Mac build `a8a7f128` exposed all 477 icon names and values from the pinned Raycast SDK 2.0.3 map. Nine color literals, the light and dark values of Brown, and the Circle and RoundedRectangle masks matched. The ImageMask alias referenced the same object. The extension checked the exact map digest and JSON round trip. [Values in the installed app](images/image-values-public-values.png)

The **Record Image Values Callback** action updated the selected item’s Detail to **Image Values Action Completed** in the same command process. **Back to Search** returned to the launcher and the process exited. [Callback screenshot](images/image-values-callback.png) · [Observed values](evidence/scene.json)

An earlier test stopped before app launch when it counted the empty legacy catalog slot as an installed extension. The corrected setup used the catalog’s ID calculation and verified which commands were installed and enabled. [Earlier attempt](evidence/earlier-setup.json) · [Catalog results](evidence/private-catalog.json)

Both extensions shared one private installation. The app quit normally, both focus checks reported zero focused windows, and all 191 observed processes exited. The temporary app and its 1,383-entry profile were removed. [Cleanup](evidence/cleanup.json)

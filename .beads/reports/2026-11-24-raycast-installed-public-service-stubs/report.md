# Raycast-Only Service Imports in the Installed Mac App

A first-party extension opened from TockLauncher search in signed build `a8a7f128`. It imported `AI`, `BrowserExtension` and `WindowManagement`. Each of the seven tested methods threw the documented error explaining that the service is unavailable. The extension also read the model and desktop-type constants. [All twelve rows](images/sdk-imports-before-callback.png) · [Exact values](evidence/scene.json)

**Acknowledge Unavailable Results** updated the AI row in the same extension process. **Back to Search** retired that process. The app quit normally, both focus checks counted zero focused windows and all 206 observed processes exited. Cleanup removed the temporary app and its 1,378-entry profile. [Callback](images/sdk-imports-after-callback.png) · [Cleanup](evidence/cleanup.json)

The compatibility ledger records this behavior for clauses 123 and 124. The hosted Raycast services are explicit exclusions. This check exercised their local error behavior. [Fixture and scope](evidence/fixture-contract.json)

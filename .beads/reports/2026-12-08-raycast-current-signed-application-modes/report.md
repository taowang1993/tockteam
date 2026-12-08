# Signed Application Lookup Routing

The signed Main code in release candidate f0703077 kept the captured fixture app for view and no-view commands. A menu-bar command fetched the newer fixture app and excluded the launcher’s process identity from its request. The signed SDK and worker returned the expected results in all three modes. [Main Results](main-readback.json) · [SDK Results](sdk-readback.json)

The Main checks rejected mismatched owners, replaced windows, destroyed contents and shutdown. A new capture superseded an older pending capture. A canceled menu lookup discarded a late reply, and the corresponding SDK worker sent no late update. The application metadata stayed out of public frames. All three workers retired and their temporary files were removed.

The tests supplied synthetic app identities through a fixture application adapter. The installed macOS behavior, actual frontmost application read and live acceptance remain open.

# OAuth Credentials After Removing an Extension

Two test extensions in the signed Mac app used the same synthetic OAuth provider. Removing one through **Raycast-Compatible Extensions** deleted its installation and credential file. Its sibling stayed enabled. The sibling’s file retained its original identity and contents, and a fresh reader recovered its test credentials. [Credential observations](evidence/credential-observations.json)

Before removal, the installed extension called the public SDK to read, write and delete credentials. With OS credential access disabled for the test, each call reported “OAuth credentials are unavailable.” Both files retained their original identities and bytes through all three calls. [Command screenshot](images/oauth-custody-primary-refusals.png)

The fixture seeded the two stores through production installation code using a reversible codec. The fresh reader used the same codec. Live Linear authorization, provider revocation, macOS Keychain behavior and the original Linear cleanup warning remain open. The Settings screenshot caught the interface updating after **Confirm Remove**. The catalog and file observations establish the final state. [Fixture preflight](evidence/fixture-preflight.json) · [Settings screenshot](images/oauth-custody-primary-removed-sibling-preserved.png)

The test used signed build `0a3fbf12`. The app quit normally, all 206 observed processes exited, and the temporary app and private profile were removed. [Cleanup](evidence/cleanup.json)

# Signed OAuth Callback and Token Exchange

A first-party extension used the public OAuth SDK from signed Mac build `0a3fbf12`. Its production Manager admitted a registered loopback redirect. The callback returned HTTP 404 for a single slash and HTTP 400 for a wrong state or duplicate code. The registered double-slash callback returned HTTP 200 and the command received the test code. [Callback record](evidence/runtime.json)

A local token endpoint refused a mismatched verifier with HTTP 400. It recomputed the S256 challenge from the correct verifier, checked the client, code and redirect URI, and issued one test token. The command displayed only the outcome. Public frames contained no test code or token. [Exchange evidence](proof.json)

The owned command and supervisor processes exited. Both localhost ports could be bound again, the private test profile was removed, and the signed runtime files matched their input hashes. Provider approval, live revocation, Keychain and the installed app’s browser path remain open. [Cleanup record](evidence/processes.json)

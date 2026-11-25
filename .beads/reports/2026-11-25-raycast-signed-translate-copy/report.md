# Copy Translation in the Signed Google Translate Worker

The Google Translate worker from signed build `78aa9a81` projected `你好` for the test input `hello`. Its **Copy Translation** action advertised ⌘C. The normal TockLauncher manager refused the request from a different owner before reaching the test clipboard. [Worker and action results](evidence/translation-copy.json)

Both accepted-owner requests passed the exact text `你好` to the injected callback. The first callback returned a refusal, and the command stayed open. During the second request, success remained pending until the callback resolved. The worker retired and its private workspace was removed. [Outcomes and process records](evidence/runs.json)

The translator received four in-memory responses through the reviewed HTTP fixture. The check used the packaged Node and Google Translate worker with the matching TockLauncher manager source. The operating-system clipboard, installed app, and physical keyboard remain outside this verification. [Controlled requests](evidence/http-fixture.jsonl)

The initial worker start timed out. The next attempt reached readiness but the verifier expected the first projection to still be the latest one. It was already followed by a patch. The corrected check passed and both failed attempts’ private scratch directories were removed.

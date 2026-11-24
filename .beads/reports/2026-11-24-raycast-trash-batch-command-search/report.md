# Three-File Trash Check

At 22:24 Shanghai time on November 24, the signed launcher opened. The test recorder rejected the command title before it submitted a search. It invoked zero Trash actions. The temporary app and profile were removed, the process group exited, and the original file identities and contents were verified again. [Original attempt](evidence/original-attempt.json)

The recorder still expected “Owned Trash Put Back Check.” It now takes “Finish Recovered Trash Batch” from the reviewed extension manifest. The regression reproduces the old failure and exercises the corrected search, clearing the field and typing the title again. It rejects three unrelated queries and four unavailable field states. The launcher catalog independently returned the expected installed-command ID and title. [Search regression](evidence/command-search.json)

The fresh copy passed deep, strict signature verification. The signed-package preflight verified the same three originals and the earlier background return of the two individually moved files. The three-file native move and return are pending. Finder’s Put Back remains unverified. [Signed preflight](evidence/signed-preflight.json)

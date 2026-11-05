# Runtime Selection Preparation

The copier and walker source is now available as inert text, and the path-policy helper passed eight focused tests. The replacement app is still unbuilt. Full Raycast acceptance remains incomplete.

The first bounded local read observed builder-util 26.15.3 package.json, out/fs.js and out/util.js: three closed reads totaling 37,029 bytes. The known manifest hash matched. The two compiled file hashes are new local observations, with no official-artifact correspondence claim. The independent caller checked all three saved copies; Root and independent post reviews checked metadata and native controls without source replay.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| package.json | 1193 | 9aa4e9a5d165c7779d956bb037a68b3f691755fb654c6c487ebacb4f0e4dba9d |
| out/fs.js | 11743 | 69c433388691bb4dde009f5d50f9650aeaa600ce4d8340c971ac3de98d6afa51 |
| out/util.js | 24093 | 83ef1efb33f18337c52d70f5413182da064e7b2e5a3fe3f3a5dbb9b0e4018e76 |

The observed entry point re-exports ./fs. Its walk function uses builtin lstat, skips exact .DS_Store and .gitkeep names before filtering, and descends into directories. copyDir records literal symlink targets and creates symlinks after the walk. It does not traverse those links, and empty directories are not created. These facts require refining the previous conservative prefix audit before using it as a packaging selection.

The new pure helper classifies only dsh-runtime and node-runtime paths, structural roots, exact skipped segments and unselected paths. It validates canonical relative paths and a 4096-byte UTF-8 limit, preserves literal backslashes and other dotfiles, and returns detached frozen records. Its first RED run produced eight assertion failures against the 59-byte null stub. Root independently joined that native output before installing the 1070-byte implementation. The first GREEN run passed the same eight tests, with no skips, cancellations or stderr. No original files, candidate packets, filesystem fixtures or third-party modules were queried by those tests.

Root and independent reviews found zero material issues across code simplification, security and hardening, and performance before each effect and after the completed observations and tests. Old global test counts remain separate.

Next work is applying the helper once to the accepted saved runtime candidate packets, checking excluded files, aliases and required directories, then closing the copy plan, destination ownership and lifecycle. Effective selector admission, alias closure, runtime body hashing/copying, full tool correspondence/import closure, the app build and final acceptance remain open. No current runtime candidate pass has applied this new helper. The 735.324 ms pause and failed 512 MiB memory floor remain open; neither was retried. Product source, stage, app and installed app are unchanged.

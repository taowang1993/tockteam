# Reviewed VS Code Test Project

The exact approved `index` output now displays **Fixture Project** under Recent Projects and shows its Actions menu through the selected production Main/IPC/preload/Manager/renderer flow. The extension digest remains `f4b8de470c514db051f641b862d55b2fbc8d739d496f3b7c869822843e7423c2`. [Proof](2026-10-29-raycast-reviewed-commands/vscode/proof.json) records the original inputs, exact controlled setup, all three attempts, final captures and complete cleanup.

Total confirmed implementation defects in this slice: **0**. The earlier static fixture proposal omitted a required empty folder: the extension’s `isFolderEntry` checks that its URI exists. Both failed GUI attempts are retained and are not compatibility failures. The actual dropdown initialization was traced and working. Creating the empty test folder in the child’s private HOME produces the populated row without changing the extension.

Only the fresh private HOME receives the storage JSON and empty folder. The test leaves the recent-project database absent, turns Git branch display off, supplies fake application information and treats fixture artwork as unavailable. The preloader stops if real installed Code product metadata would be selected. No real recent projects, apps, account, clipboard, shell, project launch, pin or removal action was used. The Actions menu is presentation evidence; its effects remain unverified.

All three attempts are terminal: **32 observed actors stopped**, **4,712 protected files unchanged** in each, with zero remaining owned processes, new SecurityAgent or marker matches. Only the final two allowlisted screenshots were published transactionally after cleanup. Built-in dark, no skin, 1512×949 CSS pixels at 2× scale, 3024×1898 PNGs. The final view has no browser errors or requests and zero Host native effect calls. Four application-read callbacks use test data. No retired process IDs were re-probed.

![Test Project and Actions](2026-10-29-raycast-reviewed-commands/vscode/actions-dark.png)

Proof-tool and renderer checks pass **33/33**; TypeScript no-emit and whitespace checks pass. The added empty-collection filter test passed immediately and is additional coverage, not a claimed behavioral RED. Source checkpoint `c2ab864f` changes proof tooling and a test only. Parent applied all three review references. The [earlier Mac artwork report](2026-10-29-raycast-mac-artwork-startup.md) retains the separate source fixes and headless fixture history.

The full goal remains incomplete: translation/copy, selected color, other actions and actual native effects, independent provider registrations, Linear capacity, final coordinated product build/stage/package/installed and human acceptance remain open. The installed app was not updated and no push occurred.

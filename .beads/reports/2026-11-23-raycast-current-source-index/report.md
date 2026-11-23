# Tinycast Compatibility References for the Signed Mac Build

All 131 compatibility clauses now have source and test locations for TockLauncher `bf68cb1b`. The index traces 629 links to 510 distinct citations in 217 files. Each citation records the original line, the line in the signed source, its Git file identity and the clauses that use it. [Source and test index](proof.json)

| How the citation was located | Citations |
| --- | ---: |
| The entire file matched the November 9 source | 259 |
| The file changed and the cited line stayed in place | 69 |
| The same line moved within the file | 170 |
| An edit touched the cited lines and required individual review | 12 |

Of the 217 cited files, 68 changed between the two revisions. The 12 individually reviewed entries cover Grid and Detail artwork, Form persistence, action panels, preferences, launch metadata, application lookup and Trash. Each entry identifies the current implementation and explains the change. For example, static submenus still group actions into sections. An interactive submenu opens its own list.

The 240 test citations map to **250 distinct passing cases** in the retained suite. The default run supplied 237 passes. Thirteen cases skipped there passed in the extension-worker recheck. The preference-opening test now covers `openExtensionPreferences` and `openCommandPreferences` separately. Two List accessory citations share one passing case. All 135 cited test files were selected in the signed-source suite.

The comparison uses Tinycast `6fc6aa1b` and preserves the November 9 source index at `fc9a6af6` for the original observations. The 15-command installed check ran on `39ccba43`. The normal installed check on `bf68cb1b` and the physical keyboard and VoiceOver observations remain open.

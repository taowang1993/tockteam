# Launcher Search

December 21, 2026 · Mac with an extended iPad display · Tested revision `d883826b`

**Both remaining Launcher Search checks passed.** The installed launcher accepted Japanese text without running a command. VoiceOver named the row selected with the keyboard. There were zero confirmed product findings.

## H01 · Japanese Input

The [main search field](images/search.png) contained `Fallback Café 資料` with two spaces on each side. The operator composed [にほん](images/marked-kana.png), converted it to [日本](images/marked-japan.png) and pressed Return once. [The underline disappeared](images/state-2.png). **Packaged Fallback Peer** stayed selected and no command ran.

The first recorder counted one Return during composition and missed the end of composition. Its flag stayed set, so it also ignored the next arrow key. Before resetting the field, a separate read of the installed launcher confirmed composition had ended. The input, committed query and displayed results all matched the original spaced text followed by 日本. No search was pending. The cause of the missed event is unknown.

## H02 · VoiceOver and Down Arrow

Automation restored the sample query and focused the top field. An independent listener in that field recorded one physical Down Arrow, with **Packaged Fallback Peer** selected on keydown and **Packaged Fallback View** on keyup. [The screenshot](images/state-4.png) and accessibility tree both showed the second row selected. **Proof Note** was empty and focus remained in search.

VoiceOver was running before, during and after the keypress. The operator reported hearing “Packaged Fallback View”. No audio was recorded.

## Scope and Verification

These results complete the two outstanding checks for `tockteam-qwzg.8.13.9` in the [acceptance review](../2026-12-21-raycast-acceptance-review/report.md). Earlier checks covered [ordinary search](../2026-10-19-raycast-root-search.md), [fallbacks](../2026-10-19-raycast-command-fallbacks.md), [command arguments](../launcher-current-command-arguments/report.md), [installed launches](../2026-12-19-raycast-installed-retry/report.md) and [physical submission of the separate note](../2026-12-20-raycast-keyboard-voiceover/report.md).

The [run record](proof.json) preserves the first recorder’s counts separately from the independent observations. All 87 focused tests and the TypeScript check passed. All 208 compiled outputs matched the [previous build](../2026-12-21-raycast-automatic-checks/results.json). The Mac app had a local ad hoc signature. Seven launcher captures yielded five distinct images at the native 750 × 475 window size, 2× scale, in dark mode without a skin.

The app exited normally. All 26 observed processes stopped. No extension child, renderer error or failed request was recorded. Signature verification passed again after the run. Cleanup removed the installation, profile and build. The default link handlers were unchanged.

**15 targeted checks remain** across Mac Menu Actions (5), Session Toast (4) and Mac Command Shortcuts (6 awaiting the display tool). The 48 release checks and reviews bring the total to **63**. The two external dependencies remain separate.

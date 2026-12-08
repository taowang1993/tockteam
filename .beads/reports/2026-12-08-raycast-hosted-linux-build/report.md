# Hosted Linux Build and Local Correction

The Linux-only bootstrap on published main fa963e2b failed before packaging. GitHub installed the root workspace and passed the package feasibility gates. Tailwind then tried to read Crepe under the separately installed TockTutor workspace. The downloaded 300-byte artifact contains only the failed gate record. No Debian baseline was produced. [GitHub Actions](https://github.com/taowang1993/tockteam/actions/runs/47980691363)

Commit caec4e43 resolves Crepe and KaTeX through the Workbench dependency declared by the root workspace. The clean-layout regression reproduced the hosted error before the fix. Fourteen stylesheet tests passed after it. Each of the three compiled stylesheets differed by one byte, the KaTeX version label. All 60 embedded font files matched.

The first isolated source build reached the macOS process checker and stopped on a system process with UID -2. Commit cc91daa9 brings the signed 6c2a1de1 checker and its tests into main. Both cases failed before the port and all 28 process cases passed afterward. The full root-workspace build then produced 208 files and all 66 launcher assets without a nested install. The observed build group stopped and both disposable source copies were removed. Sixteen package contract tests, the package audit and TypeScript passed.

The corrections are local. The Linux baseline and subsequent rollback need a hosted run on a revision with the build fix. The current signed package and the earlier live evidence retain their original revisions. There are 18 open items. [Run Evidence](proof.json)

# Third-Party Notices

TockTeam-owned code is proprietary; see [LICENSE](./LICENSE). Third-party
components retain their respective licenses and copyright notices. The
projects below are either bundled at a pinned revision or informed
independently implemented adapters.

Upstream UI, themes, and component styling are not bundled. TockTeam adapts
compatible features to its own persistence, layout, localization, and theme
contracts. Direct upstream sources are tracked as pinned submodules. Upstream
releases and features are reviewed regularly.

## Synara model picker icons

- Source: `apps/web/public/central-icons-fill/openai.svg` and `claudeai.svg` in Synara
- Declared license: MIT

TockCoder's provider tabs incorporate these two icon paths. The following
upstream notice applies to the copied icons, not to TockTeam-owned additions:

```text
MIT License

Copyright (c) 2026 T3 Tools Inc.
Copyright (c) 2026 Emanuele Di Pietro

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Oh-DSH

- Project: <https://github.com/hust-open-atom-club/oh-dsh>
- Reviewed upstream baseline: `v0.2.0` (`c6fdd2705f70a077755ce64315ce5265c632f475`)
- Declared license: MIT

TockTeam incorporates code derived from Oh-DSH. The following upstream notice
applies to that code, not to TockTeam-owned additions:

```text
MIT License

Copyright (c) 2026 Oh-DSH contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## shadcn/ui

- Project: <https://github.com/shadcn-ui/ui>
- Declared license: MIT
- TockTeam component: `@tockteam/ui`

The shared UI package includes adapted shadcn/ui components. The following
notice applies to the upstream components:

```text
MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Lucide

- Project: <https://lucide.dev>
- Version: `0.473.0`
- Declared license: ISC

TockTeam uses Lucide icons throughout its Desktop, Web, TockTutor, and adapted
DSH interfaces. Product marks and non-icon data visualizations remain original.
TockLauncher also includes generated vector artwork derived from Lucide `0.473.0`.
The following exact upstream ISC notice applies to those vectors:

```text
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

## Tailwind CSS

- Project: <https://tailwindcss.com>
- Version: `4.3.3`
- Declared license: MIT

TockTeam uses Tailwind CSS at build time to generate a browser-only utility
layer mapped to DSH semantic theme tokens. TockTeam TUI continues to use its
native renderer and the shared TockTeam skin palette.

## CommonMark and Table Parsing

TockLauncher's bounded Detail text renderer uses `mdast-util-from-markdown`
`2.0.3` and `micromark` `4.0.2`, plus `mdast-util-gfm-table` `2.0.0` and
`micromark-extension-gfm-table` `2.1.1`, with their locked MIT dependencies.
It creates native DOM text and tables. Raw HTML stays literal. Admitted Markdown
images use the bounded image loader, and web links use the existing child-owned
action path. Exact package licenses and their inventory are retained under
`dist/user-raycast/third-party-notices`.
The following retained copyright notices and MIT grant cover the parsing
libraries and their supporting utilities and type definitions:

```text
MIT License

Copyright (c) Titus Wormer <tituswormer@gmail.com>
Copyright (c) 2016 Titus Wormer <tituswormer@gmail.com>
Copyright (c) 2015 Titus Wormer <tituswormer@gmail.com>
Copyright (c) 2015 Titus Wormer <mailto:tituswormer@gmail.com>
Copyright (c) 2017 Titus Wormer <tituswormer@gmail.com>
Copyright (c) 2017 Victor Felder <victor@draft.li>
Copyright (c) 2020 Titus Wormer <tituswormer@gmail.com>
Copyright (c) 2023 Titus Wormer <tituswormer@gmail.com>
Copyright (c) Microsoft Corporation.
Copyright (c) Luke Edwards <luke.edwards05@gmail.com> (lukeed.com)
Copyright (c) 2014-2017 TJ Holowaychuk <tj@vision-media.ca>
Copyright (c) 2018-2021 Josh Junon
Copyright (c) 2020 Vercel, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## html-to-image

- Project: <https://github.com/bubkoo/html-to-image>
- Version: `1.11.13`
- Declared license: MIT

TockTeam uses html-to-image in Desktop and Web to render a finalized assistant
response into a browser-local PNG. Its license text remains in the bundled
package; TockTeam TUI does not include or activate this browser feature.

## Fira Code

- Project: <https://github.com/tonsky/FiraCode>
- Declared license: SIL Open Font License 1.1

TockTeam bundles Fira Code for source editors. The license text is distributed
with the font under the TockTutor workbench package.

## dsh-web-panel

- Historical project: dsh-web-panel (its previous public locator is no longer available)
- TockTeam component: `@tockteam/panel-controls`

TockTeam adapts the Terminal dock for its desktop layout, session model, themes,
and localization. The dock uses the shared Better Sidebar PTY Host, so no
separate Web Terminal or shell plugin is required.

## DSH-better-sidebar

- Project: <https://github.com/omdsh-dev/DSH-better-sidebar>
- Pinned release: `v0.18.0`
- Pinned revision: `9e1a03452794532cda1f6ac677b72579dff48dfc`
- Declared license: MIT
- TockTeam components: `@tockteam/better-sidebar-runtime` and
  `@tockteam/sidebar`

TockTeam compiles the pinned upstream Host for PTY, bounded Files, Git status,
branch operations, history, and commit diffs. It does not load the upstream
client UI. The TockTeam sidebar adapts those capabilities into its own tabs,
viewers, Git Review, line comments, themes, and bilingual desktop layout. We
thank the maintainers and review upstream features regularly.

## plugin-registry and dsh-hub

- Projects: <https://github.com/vlln/plugin-registry>,
  <https://github.com/omdsh-dev/dsh-hub>, and
  <https://github.com/whyihaveyou/dsh-suite>
- Declared licenses: MIT
- TockTeam component: `@tockteam/plugin-marketplace`

TockTeam distills source locking, trust review, installed/enabled state,
candidate previews, updates, and recovery into one desktop transaction. Its
navigation, approval flow, and bilingual UI are implemented in this
repository.

## dsh-skins

- Historical project: dsh-skins (its previous public locator is no longer available)
- TockTeam component: `@tockteam/skins`

TockTeam follows the ThemeService extension model while providing original
skins, a desktop Settings interface, and Host-backed persistence.

## dsh-TUI

- Project: <https://github.com/ccch1mneyyy/dsh-TUI>
- Upstream package: `@deepseek-harness-tui/dsh-tui@0.10.0-beta.5`
- Pinned revision: `8f1444a2627fab01682e679a0e44de8989b66f77`
- Declared license: MIT
- TockTeam component: `@tockteam/tui`

TockTeam bundles the pinned upstream renderer, session interaction, commands,
and terminal compatibility layer. The small downstream component owns only
the unified launcher, Profile defaults, data boundary, and release packaging.
We thank the upstream maintainer and keep the original license with the
packaged source artifacts.

## Ueli launcher assets

TockTeam packages selected Ueli v9.29.0 launcher assets, including the finite
operating-system extension icons, from the pinned upstream release. Ueli is MIT
licensed; source: <https://github.com/oliverschwendener/ueli>.
Copyright (c) 2023 Oliver Schwendener.

The assets `linux-applications.png` and `linux-generic-app-icon.png` by GNOME Project
(<https://www.gnome.org>) are licensed under CC BY-SA 3.0
(<https://creativecommons.org/licenses/by-sa/3.0/>).

The Custom Web Search icon is designed by OpenMoji (<https://openmoji.org/>) and
is licensed under CC BY-SA 4.0
(<https://creativecommons.org/licenses/by-sa/4.0/>).

## Bundled Raycast Commands

The Desktop build includes three reviewed archives. Each retains its upstream
source, dependency notices, checksums and provenance. The adjacent `build.json`
identifies the archive and the derived files, which include TockTeam compatibility
code. Including an archive in the package does not grant permission to run it.
These commands run locally with the user's account privileges when approved.

## Google Translate

The bundled `translate` command comes from Raycast extensions
revision `1063bfaa34be81528c4e397c91b57c42ec370d79`, Google Translate extension
(MIT). The SHA-256 digest of `dist/trusted-raycast/artifact.tar` is
`5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54`.

The archive contains `LICENSE-FILES`, `LICENSE-INVENTORY.json`, `PROVENANCE.txt`,
source checksums, assets and dependency locks. The private child uses the
archive's exact React 19.0.0 (MIT), react-reconciler
0.31.0 (MIT), scheduler 0.25.0 (MIT), and reviewed upstream dependency closure,
including axios 0.31.1 (MIT). The archive retains the runtime dependency notices.
TockTeam rebuilt `SHA256SUMS` to match the bundled files without changing the
source, dependencies or notices inside the archive.

The [Raycast extension](https://github.com/raycast/extensions/blob/1063bfaa34be81528c4e397c91b57c42ec370d79/LICENSE)
and the code from [TRACTION’s Google Translate project](https://github.com/iamtraction/google-translate/blob/217407f982f0e2422612b7b3e71cb46e483af153/LICENSE)
in `source/vendor/@iamtraction-translate` share the following MIT terms.
The TRACTION link identifies the license text. The extension snapshot does
not specify which upstream revision it adapted.

```text
MIT License

Copyright (c) 2021 Raycast
Copyright (c) 2020 TRACTION

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Kaomoji Search

The bundled `index` command comes from Raycast extensions
revision `b7845053e3f39dadcf984217be5249fb51ab2ce8`, Kaomoji Search extension
(MIT). The SHA-256 digest of `dist/trusted-raycast-kaomoji/artifact.tar` is
`9b611940dc90e7ece19c370068d2eb087ea8d125613a034a70fbbb35390bc31f`.

The archive contains the exact upstream source subtree, an explicitly
non-installable runtime subset, source/runtime checksums, provenance, official
metadata assets, and license inventory. It includes exact runtime bytes for
asciilib 1.0.1 (MIT), React 19.0.0 (MIT), react-reconciler 0.31.0 (MIT), and
scheduler 0.25.0 (MIT). The asciilib registry package and matching source tag
contain no standalone license text. The archive identifies
`licenses/asciilib-MIT.txt` as a supplemental notice reconstructed from package
metadata.

## Can I Use

The bundled `index` command comes from the [Raycast Can I Use extension](https://github.com/raycast/extensions/tree/186d955eda64f9e956b25a3fdf5566b1d38f57f2/extensions/can-i-use)
(copyright © 2021 Raycast, MIT). The SHA-256 digest of
`dist/trusted-raycast-can-i-use/artifact.tar` is
`0e23b06703ad85e91f9c6793c5de689204e9fe3bdb0fed3106a1324406bf3858`.
The archive includes `licenses/raycast-extensions.txt` and the licenses for
React 19.0.0, react-reconciler 0.31.0 and scheduler 0.25.0.

Browser support data comes from [Can I Use](https://caniuse.com/) contributors
via [caniuse-lite 1.0.30001761](https://github.com/browserslist/caniuse-lite/tree/59e2d41ee743d54efec1bb8ce067957b9766ca50)
by Ben Briggs and contributors, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
TockTeam unpacked the data to JSON, fixed the default query date, sorted and
deduplicated browser targets, retained the original order through indexes and
derived support flags for display. No endorsement is implied.
The archive retains `CAN_I_USE_ATTRIBUTION.md`, `THIRD_PARTY_NOTICES.md` and
the full license and disclaimers in `licenses/caniuse-lite.txt`.

## Raycast SVG Image Palette Runtime

The Host and browser image palette uses `color@4.2.3` and its installed JavaScript dependency graph. The full license texts below apply to these bundled modules. Exact upstream license bytes are also retained in the packaged third-party notices.

### color

- Package: `color@4.2.3`
- Declared license: MIT

```text
Copyright (c) 2012 Heather Arthur

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```

### color-convert

- Package: `color-convert@2.0.1`
- Declared license: MIT

```text
Copyright (c) 2011-2016 Heather Arthur <fayearthur@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```

### color-string

- Package: `color-string@1.9.1`
- Declared license: MIT

```text
Copyright (c) 2011 Heather Arthur <fayearthur@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```

### color-name

- Package: `color-name@1.1.4`
- Declared license: MIT

```text
The MIT License (MIT)
Copyright (c) 2015 Dmitry Ivanov

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### simple-swizzle

- Package: `simple-swizzle@0.2.4`
- Declared license: MIT

```text
The MIT License (MIT)

Copyright (c) 2015 Josh Junon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### is-arrayish

- Package: `is-arrayish@0.3.4`
- Declared license: MIT

```text
The MIT License (MIT)

Copyright (c) 2015 JD Ballard

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

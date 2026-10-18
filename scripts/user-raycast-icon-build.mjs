import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as lucide from 'lucide'
import { UserRaycastIcon, USER_RAYCAST_CONSTANTS_SOURCE_SHA256 } from '../src/user-raycast-image-constants.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'
import { userRaycastIconOverrides } from './user-raycast-icon-mapping.mjs'
import { userRaycastOwnedGlyph } from './user-raycast-owned-glyphs.mjs'

const hash = value => createHash('sha256').update(value).digest('hex')
const escape = value => String(value).replace(/[&<>"']/gu, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character])
const serialize = ([tag, attributes, children = []]) => `<${tag}${Object.entries(attributes ?? {}).map(([key, value]) => ` ${key}="${escape(value)}"`).join('')}>${children.map(serialize).join('')}</${tag}>`
const additions = Object.freeze({
  disabled: '<path d="M3 3 21 21"/>', ringing: '<path d="m2 7 2-2m16 0 2 2"/>',
  missed: '<path d="m16 2 6 6m-6 0 6-6"/>', ellipsis: '<circle cx="7" cy="12" r=".5"/><circle cx="12" cy="12" r=".5"/><circle cx="17" cy="12" r=".5"/>',
  rise: '<path d="M2 21h20m-4-6v-5m-2 2 2-2 2 2"/>',
  'badge-down': '<path d="M19 2v9m-3-3 3 3 3-3"/>', 'badge-up': '<path d="M19 2v9m-3-6 3-3 3 3"/>',
  'badge-plus': '<path d="M19 1v6m-3-3h6"/>', 'badge-x': '<path d="m16 1 6 6m-6 0 6-6"/>',
})

/** Reproduce static artwork from the pinned existing library and owned geometry. */
export function generateUserRaycastIconData() {
  const require = createRequire(import.meta.url), metadataPath = require.resolve('lucide/package.json'), folder = dirname(metadataPath)
  const metadata = JSON.parse(readFileSync(metadataPath, 'utf8')), license = readFileSync(join(folder, 'LICENSE'))
  assert.equal(metadata.version, '0.473.0'); assert.equal(metadata.license, 'ISC')
  assert.equal(hash(license), '1e7290b35280a048667bbf0ebabac1c7fd52a75300e8b2946ac165715997f2bc')
  const modules = new Map()
  for (const match of readFileSync(join(folder, 'dist/esm/lucide.js'), 'utf8').matchAll(/export \{ ([^}]+) \} from '(\.\/icons\/[^']+)';/gu)) {
    for (const alias of match[1].matchAll(/default as (\w+)/gu)) modules.set(alias[1], join(folder, 'dist/esm', match[2]))
  }
  const groups = new Map()
  for (const [name, literal] of Object.entries(UserRaycastIcon)) {
    const names = groups.get(literal) ?? []; names.push(name); groups.set(literal, names)
  }
  for (const name of Object.keys(userRaycastIconOverrides)) assert.ok(Object.hasOwn(UserRaycastIcon, name), `Unknown SDK override ${name}`)
  const images = {}, entries = []
  for (const [literal, names] of groups) {
    const name = names[0], number = /^Number(\d{2})$/u.exec(name)
    const choice = number ? ['owned', 'number', Number(number[1])] : userRaycastIconOverrides[name] ?? name
    let svg, provenance
    if (Array.isArray(choice) && choice[0] === 'owned') {
      svg = userRaycastOwnedGlyph(choice[1], choice[2])
      provenance = { kind: 'owned', shape: choice[1], ...(choice[2] === undefined ? {} : { value: choice[2] }) }
    } else {
      const glyph = Array.isArray(choice) ? choice[0] : choice, variant = Array.isArray(choice) ? choice[1] : undefined
      assert.ok(Array.isArray(lucide[glyph]), `Missing pinned Lucide glyph ${glyph} for ${name}`)
      const node = structuredClone(lucide[glyph])
      if (variant === 'filled') node[1].fill = 'currentColor'
      else assert.ok(variant === undefined || Object.hasOwn(additions, variant), `Unknown artwork variant ${variant}`)
      svg = serialize(node)
      if (variant !== undefined && variant !== 'filled') {
        const rootEnd = svg.indexOf('>') + 1, content = svg.slice(rootEnd, -6)
        const composite = variant.startsWith('badge-')
        svg = `${svg.slice(0, rootEnd)}${composite ? `<g transform="translate(0 4) scale(.75)">${content}</g>` : content}${additions[variant]}</svg>`
      }
      const module = modules.get(glyph)
      assert.ok(module, `Missing exact source provenance for ${glyph}`)
      provenance = { kind: 'lucide', glyph, ...(variant === undefined ? {} : { variant }), module: relative(folder, module).replaceAll('\\', '/'), moduleSha256: hash(readFileSync(module)) }
    }
    const data = canonicalUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
    images[literal] = data
    entries.push({ literal, sdkNames: names, ...provenance, dataSha256: hash(data) })
  }
  assert.equal(groups.size, 458); assert.equal(Object.values(UserRaycastIcon).length, 477)
  const inventory = { schemaVersion: 1, sdkSha256: USER_RAYCAST_CONSTANTS_SOURCE_SHA256,
    lucide: { version: metadata.version, license: metadata.license, licenseSha256: hash(license),
      libraryEntrySha256: hash(readFileSync(require.resolve('lucide'))), sharedAttributesSha256: hash(readFileSync(join(folder, 'dist/esm/defaultAttributes.js'))) },
    mappingSha256: hash(readFileSync(new URL('./user-raycast-icon-mapping.mjs', import.meta.url))),
    ownedShapesSha256: hash(readFileSync(new URL('./user-raycast-owned-glyphs.mjs', import.meta.url))),
    iconDataSha256: hash(JSON.stringify(images)), entries }
  const source = `// Generated by scripts/user-raycast-icon-build.mjs; do not edit by hand.\n// Lucide0.473.0 vectors retain ISC terms in packaged third-party-notices/lucide.LICENSE.\n// Other glyphs are original TockTeam artwork. No Raycast/Tinycast artwork is included.\nexport const USER_RAYCAST_BUILTIN_IMAGE_DATA: Readonly<Record<string, string>> = Object.freeze(${JSON.stringify(images, null, 2)})\n`
  return { source, inventory }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.length !== 4) throw Error('Expected explicit generated TypeScript and inventory output paths')
  const result = generateUserRaycastIconData()
  writeFileSync(process.argv[2], result.source); writeFileSync(process.argv[3], JSON.stringify(result.inventory, null, 2) + '\n')
}

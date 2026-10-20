import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// This report tool inventories bytes and relationships. It never grants reading credit.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const output = join(root, '.beads/reports/2026-10-20-tocktutor-coverage-ledger.json')
const previous = existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : null
const prior = new Map(previous?.files.map(file => [file.path, file]) ?? [])
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const revision = git('rev-parse', 'HEAD')
const trackedPaths = git('ls-files', '-z').split('\0').filter(Boolean)
const ownedUntrackedPaths = git('ls-files', '--others', '--exclude-standard', '-z', 'scripts').split('\0').filter(path => /^scripts\/tocktutor-(?:web-viewer|import-review|assistant-approval|marketplace-metadata)-proof\.mjs$/u.test(path))
const paths = [...new Set([...trackedPaths, ...ownedUntrackedPaths])]
const pathSet = new Set(paths)
const entries = new Map()
const packageRoots = new Map()
const keywords = /tocktutor|tockbot-note-|noteVault|tockbot-web-clip|webClip|web-clip|note-vault|vault-selection|desktop-(?:caller|picker|popout|microphone|print|reveal|vault|operation)|tockTeamDesktop/iu
const generatedPattern = /(?:^|\/)(?:lib|dist|typert)\//u
const codePattern = /\.(?:[cm]?js|[cm]?ts|tsx|jsx)$/u
for (const path of paths) {
  if (path === 'upstream/DSH-better-sidebar' || path === 'upstream/dsh-TUI') {
    entries.set(path, { path, kind: 'third-party-submodule', scope: 'third-party', purpose: 'Pinned upstream submodule; source internals not first-party', sha256: null, gitObject: git('ls-files', '-s', path).split(/\s/u)[1], lineCount: null, status: 'third-party-unreviewed', reviewedRanges: [], reviewer: null, findings: [], reasons: ['separately inventoried upstream dependency'] })
    continue
  }
  const bytes = readFileSync(join(root, path))
  const binary = bytes.includes(0)
  const content = binary ? '' : bytes.toString('utf8')
  const lineCount = binary ? null : content.length ? content.split('\n').length - (content.endsWith('\n') ? 1 : 0) : 0
  if (path.endsWith('/package.json') || path === 'package.json') {
    try { const manifest = JSON.parse(content); if (manifest.name) packageRoots.set(manifest.name, { root: dirname(path), manifest }) } catch {}
  }
  const generated = generatedPattern.test(path) || path.endsWith('.map') || path === 'plugins/tocktutor/build-manifest.json' || path === 'host.d.ts'
  const kind = generated ? 'generated' : path === 'pnpm-lock.yaml' || path === 'plugins/tocktutor/pnpm-lock.yaml' ? 'generated-dependency-input' : binary ? 'binary-asset' : /(?:^|\/)(?:tests|fixtures)\//u.test(path) ? 'test-or-fixture' : /\.(?:md|txt)$/iu.test(path) ? 'documentation' : codePattern.test(path) ? 'first-party-source' : 'configuration-or-asset'
  const reasons = []
  if (path.startsWith('plugins/tocktutor/')) reasons.push('TockTutor workspace')
  if (path === 'plugins/plugin-marketplace/package.json') reasons.push('Owning marketplace package export and protected-bundle composition contract')
  if (!path.startsWith('.beads/') && keywords.test(path + '\n' + content)) reasons.push('TockTutor name/service/configuration reference')
  if (/^(?:plugins\/(?:shared|ui|sidebar|skins)\/|nix\/|\.github\/|bin\/|web\/|plugins\/tui\/)/u.test(path)) reasons.push('shared surface, UI, or distribution boundary')
  if (/^(?:package\.json|pnpm-(?:lock|workspace)\.yaml|tsconfig.*\.json|dsh-source\.json|cordis\.patch\.yml|client\.d\.ts|host\.d\.ts|flake\.(?:nix|lock)|\.npmrc|\.gitmodules)$/u.test(path)) reasons.push('root composition, dependency, or packaging contract')
  const scope = path.startsWith('.beads/') ? 'review-evidence' : reasons.length ? 'in-scope' : 'outside-current-closure'
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const old = prior.get(path)
  const unchanged = old?.sha256 === sha256
  const disposition = scope === 'review-evidence' ? 'excluded-review-evidence' : scope === 'in-scope' ? generated ? 'generated-unverified' : binary ? 'asset-uninspected' : 'unread' : 'excluded-unrelated'
  entries.set(path, { path, purpose: `${kind}: ${path.split('/').at(-1)}`, kind, scope, sha256, sourceRevision: revision, lineCount, reviewer: unchanged ? old.reviewer : null, reviewedRanges: unchanged ? old.reviewedRanges : [], status: unchanged && old.scope === scope ? old.status : disposition, findings: unchanged ? old.findings : [], reasons, ...(old && !unchanged && old.reviewedRanges.length ? { invalidatedCoverage: { sha256: old.sha256, ranges: old.reviewedRanges, reviewer: old.reviewer } } : {}) })
  entries.get(path)._content = content
}
const resolveRelative = (from, specifier) => {
  const base = posix.normalize(posix.join(dirname(from), specifier))
  const sourceBase = base.replace(/\.(?:mjs|cjs|js)$/u, '')
  return [base, ...['.ts', '.tsx', '.js', '.mjs', '.cjs', '/index.ts', '/index.tsx', '/index.js'].map(ext => sourceBase + ext)].find(path => pathSet.has(path)) ?? null
}
const importEdges = []
const external = new Map()
for (const entry of entries.values()) {
  if (!codePattern.test(entry.path) || generatedPattern.test(entry.path) || entry.path.startsWith('.beads/')) continue
  const source = ts.createSourceFile(entry.path, entry._content, ts.ScriptTarget.Latest, true)
  const add = node => {
    const specifier = node.text
    const location = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
    let target = null
    if (specifier.startsWith('.')) target = resolveRelative(entry.path, specifier)
    else {
      const packageName = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]
      const local = packageRoots.get(packageName)
      if (local) {
        const subpath = specifier.slice(packageName.length).replace(/^\//u, '')
        const candidates = subpath ? [`src/${subpath}.ts`, `src/${subpath}.tsx`, `${subpath}.ts`, `${subpath}.js`] : ['src/index.ts', 'src/index.tsx', 'index.js', 'src/plugin.ts']
        target = candidates.map(candidate => posix.join(local.root, candidate)).find(path => pathSet.has(path)) ?? posix.join(local.root, 'package.json')
      } else if (!specifier.startsWith('node:')) {
        if (!external.has(packageName)) external.set(packageName, [])
        external.get(packageName).push({ path: entry.path, line: location, specifier })
      }
    }
    importEdges.push({ from: entry.path, line: location, specifier, to: target })
  }
  const visit = node => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) add(node.moduleSpecifier)
    if (ts.isCallExpression(node) && node.arguments.length && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === 'require') && ts.isStringLiteralLike(node.arguments[0])) add(node.arguments[0])
    ts.forEachChild(node, visit)
  }
  visit(source)
}
// Include import dependencies and callers until the cross-package closure stabilizes.
// Feature-private Raycast modules stay separately excluded even when the shared main
// process imports them; the shared dispatch/lifecycle boundary remains in scope.
const unrelatedPrivate = path => /(?:^|\/)(?:user-raycast|trusted-raycast|raycast-|ueli|trusted-extension)/u.test(path)
let changed = true
while (changed) {
  changed = false
  for (const edge of importEdges) {
    const from = entries.get(edge.from), to = entries.get(edge.to)
    if (!to) continue
    for (const [candidate, other, reason] of [[to, from, 'import dependency'], [from, to, 'import caller']]) {
      if (other.scope !== 'in-scope' || candidate.scope !== 'outside-current-closure' || unrelatedPrivate(candidate.path)) continue
      candidate.scope = 'in-scope'
      candidate.status = candidate.kind === 'generated' ? 'generated-unverified' : candidate.kind === 'binary-asset' ? 'asset-uninspected' : 'unread'
      candidate.reasons.push(`${reason}: ${other.path}`)
      changed = true
    }
  }
}
// Only explicitly approved, exact-path dispositions affect the closure. A
// historical artifact never grants implementation-reading or fresh-proof credit.
const dispositionPath = '.beads/reports/2026-10-20-tocktutor-scope-dispositions.json'
if (existsSync(join(root, dispositionPath))) {
  const dispositions = JSON.parse(readFileSync(join(root, dispositionPath), 'utf8'))
  const dispositionSha256 = createHash('sha256').update(readFileSync(join(root, dispositionPath))).digest('hex')
  for (const decision of dispositions.entries) {
    const entry = entries.get(decision.path)
    if (!entry) throw new Error(`Approved scope path is missing: ${decision.path}`)
    entry.scope = 'in-scope'
    entry.scopeDecision = { report: dispositionPath, sha256: dispositionSha256, decision }
    entry.reasons.push(`Explicit coordinator disposition: ${decision.disposition}`)
    if (decision.disposition === 'excluded-from-tocktutor-review' && decision.sha256 === entry.sha256) {
      entry.scope = 'outside-current-closure'
      entry.status = 'excluded-unrelated'
      entry.reviewedRanges = []
      entry.reviewer = dispositions.reviewer
      entry.reviewNotes = decision.coordinatorReason
    } else if (decision.disposition === 'historical-generated-evidence' && decision.sha256 === entry.sha256) {
      entry.kind = 'historical-generated-evidence'
      entry.status = 'historical-generated-evidence-metadata-inventoried'
      entry.reviewedRanges = []
      entry.reviewer = dispositions.reviewer
      entry.historicalEvidence = { producerMetadata: decision.producerMetadata, sourceCodeReadingCredit: false, freshProductProofCredit: false }
    } else if (entry.status === 'excluded-unrelated' || decision.sha256 !== entry.sha256) {
      entry.status = 'unread'
      entry.reviewedRanges = []
      entry.reviewer = null
    }
  }
}
const generatedProvenance = []
for (const entry of entries.values()) {
  const old = prior.get(entry.path)
  if (old && old.sha256 === entry.sha256 && old.scope === entry.scope
    && entry.scopeDecision?.decision.disposition !== 'historical-generated-evidence') {
    entry.status = old.status
    entry.reviewer = old.reviewer
    entry.reviewedRanges = old.reviewedRanges
    entry.findings = old.findings
    entry.purpose = old.purpose
    if (old.reviewNotes) entry.reviewNotes = old.reviewNotes
    for (const key of ['reviewRevision', 'reviewedAt', 'checks', 'readingEvidence']) {
      if (old[key] !== undefined) entry[key] = old[key]
    }
  }
  if (entry.scope !== 'in-scope' || entry.kind !== 'generated') continue
  const owner = [...packageRoots.values()].filter(pkg => entry.path.startsWith(pkg.root + '/')).sort((a,b) => b.root.length-a.root.length)[0]
  const sources = []
  if (entry.path.endsWith('.map')) {
    try { const map = JSON.parse(entry._content); for (const source of map.sources ?? []) sources.push(posix.normalize(posix.join(dirname(entry.path), map.sourceRoot ?? '', source))) } catch {}
  }
  generatedProvenance.push({ path: entry.path, packageRoot: owner?.root ?? null, buildCommand: owner?.manifest.scripts?.build ?? 'Trace owning root build script', sourceMapSources: sources, verifiedBuild: null })
}
for (const entry of entries.values()) delete entry._content
const files = [...entries.values()].sort((a,b) => a.path.localeCompare(b.path))
const ledger = { ...previous, schemaVersion: 1, objective: 'Complete TockTutor file-by-file implementation review; inventory does not imply review', issue: 'tockteam-sri5', createdAt: previous?.createdAt ?? new Date().toISOString(), refreshedAt: new Date().toISOString(), inventoryRevision: revision, inventoryMethod: ['all tracked paths', 'workspace/name/service/configuration seeds', 'TypeScript AST static import/export/dynamic-literal edges and reverse callers', 'conservative shared UI/surface/distribution inclusion', 'CodeGraph exploration (index stale; on-disk source authoritative)'], limitations: ['Tracked superset reconciled with independent outside-package inventory; newly discovered dynamic scope must still be added explicitly', 'Dynamic/computed paths, manifest exports and build copy lists require manual reconciliation', 'Generated-to-source mapping is preliminary until reproducible builds verify it', 'No inventory or search output grants source-reading credit', 'Untracked externally owned files are not modified; untracked scope additions require explicit inventory entry'], counts: Object.fromEntries([...new Set(files.map(file => file.status))].map(status => [status, files.filter(file=>file.status===status).length])), files, importEdges, generatedProvenance, thirdPartyImports: [...external].map(([name, references]) => ({ name, references: references.filter(ref=>entries.get(ref.path).scope==='in-scope'), coverage: 'dependency internals unreviewed; review package pins, adapters, trust and resource boundaries' })).filter(pkg=>pkg.references.length) }
writeFileSync(output, JSON.stringify(ledger, null, 2) + '\n')
process.stdout.write(JSON.stringify({ output, revision, trackedFiles: trackedPaths.length, ownedUntrackedPaths, inventoryFiles: files.length, counts: ledger.counts, imports: importEdges.length, generated: generatedProvenance.length, externalPackages: ledger.thirdPartyImports.length }) + '\n')

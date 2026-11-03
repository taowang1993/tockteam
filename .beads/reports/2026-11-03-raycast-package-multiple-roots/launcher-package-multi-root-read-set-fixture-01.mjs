const rootPrefix = '/fixture/.pnpm'
const a = rootPrefix + '/a@1.0.0/node_modules/a'
const b = rootPrefix + '/b@1.0.0/node_modules/b'
const shared = rootPrefix + '/shared@1.0.0/node_modules/shared'
const sha = 'a'.repeat(64)

export function createMultiRootReadSetFixture() {
  let nextIno = 100
  const identity = ({ mode, size = 0 }) => ({
    dev: '1', ino: String(nextIno++), uid: '501', mode: String(mode), size: String(size),
    mtimeNs: '1', ctimeNs: '1',
  })
  const seeds = [a, b]
  const nodeSpecs = [
    { path: a, name: 'a', dependencies: { shared: '^1' } },
    { path: b, name: 'b', dependencies: { shared: '^1' } },
    { path: shared, name: 'shared', dependencies: { a: '^1' } },
  ]
  const directoryPaths = new Set([rootPrefix])
  for (const { path } of nodeSpecs) {
    let current = rootPrefix
    for (const part of path.slice(rootPrefix.length + 1).split('/')) {
      current += '/' + part
      directoryPaths.add(current)
    }
  }
  const directoryIdentities = new Map([...directoryPaths].map(path => [path, identity({ mode: 0o40755 })]))
  const nodes = nodeSpecs.map(({ path, name, dependencies }) => {
    const manifestPath = path + '/package.json'
    return {
      path,
      rootIdentity: { ...directoryIdentities.get(path) },
      manifest: {
        path: manifestPath, bytes: 80, sha256: sha,
        identity: identity({ mode: 0o100644, size: 80 }),
      },
      declarations: { name, version: '1.0.0', dependencies },
    }
  })
  const nodeByPath = new Map(nodes.map(row => [row.path, row]))
  const edgeSpecs = [[a, 'shared', shared], [b, 'shared', shared], [shared, 'a', a]]
  const edges = edgeSpecs.map(([parent, dependency, target]) => {
    const aliasPath = parent.slice(0, parent.lastIndexOf('/')) + '/' + dependency
    const literalTarget = '../../' + target.slice(rootPrefix.length + 1)
    return {
      parent, dependency,
      declarations: [{ kind: 'dependencies', specifier: nodeByPath.get(parent).declarations.dependencies[dependency] }],
      status: 'present',
      alias: {
        path: aliasPath,
        identity: identity({ mode: 0o120777, size: Buffer.byteLength(literalTarget) }),
        literalTarget,
      },
      target: { path: target, identity: { ...directoryIdentities.get(target) } },
    }
  })
  const records = [
    ...[...directoryIdentities].map(([path, rowIdentity]) => ({ kind: 'directory', path, identity: { ...rowIdentity } })),
    ...nodes.map(row => ({
      kind: 'manifest', path: row.manifest.path, identity: { ...row.manifest.identity },
      bytes: row.manifest.bytes, sha256: row.manifest.sha256,
    })),
    ...edges.map(edge => ({
      kind: 'alias', path: edge.alias.path, identity: { ...edge.alias.identity }, literalTarget: edge.alias.literalTarget,
    })),
  ]
  return { rootPrefix, seeds, nodes, edges, records }
}

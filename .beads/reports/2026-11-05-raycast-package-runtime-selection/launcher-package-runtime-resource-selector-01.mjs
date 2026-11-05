export function classifyRuntimeResourcePath(relativePath) {
  if (typeof relativePath !== 'string'
    || relativePath.length > 4096
    || Buffer.byteLength(relativePath, 'utf8') > 4096
    || Buffer.from(relativePath, 'utf8').toString('utf8') !== relativePath
    || /[\x00-\x1f\x7f]/.test(relativePath)) {
    throw new TypeError('Invalid runtime resource path')
  }
  if (relativePath === '') return Object.freeze({ selection: 'unselected', runtimeRoot: null })
  const segments = relativePath.split('/')
  if (segments.some(segment => segment === '' || segment === '.' || segment === '..')) {
    throw new TypeError('Invalid runtime resource path')
  }
  const runtimeRoot = segments[0] === 'dsh-runtime' ? 0 : segments[0] === 'node-runtime' ? 1 : null
  const walkerSkipped = segments.some(segment => segment === '.DS_Store' || segment === '.gitkeep')
  const selection = walkerSkipped ? 'walker-skipped'
    : runtimeRoot === null ? 'unselected'
    : segments.length === 1 ? 'structural-root' : 'descendant'
  return Object.freeze({ selection, runtimeRoot })
}

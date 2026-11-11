// In-memory test responses for the pinned Undici dispatcher seam. No sockets.
exports.installControlledHTTP = function installControlledHTTP(responses, record) {
  if (!Array.isArray(responses) || responses.length > 16) throw Error('Invalid controlled HTTP fixtures')
  let total = 0
  const fixtures = responses.map(value => {
    if (!value || typeof value.url !== 'string' || value.url.length > 4096 || typeof value.body !== 'string'
      || Buffer.byteLength(value.body) > 65536 || typeof value.contentType !== 'string' || !/^[\w/+.;= -]{1,128}$/.test(value.contentType)
      || value.ignoreToken !== undefined && typeof value.ignoreToken !== 'boolean'
      || value.tokenPrefix !== undefined && (value.ignoreToken !== true || typeof value.tokenPrefix !== 'string' || !value.tokenPrefix || !value.tokenPrefix.isWellFormed() || value.tokenPrefix.includes('\0') || Buffer.byteLength(value.tokenPrefix) > 256)) throw Error('Invalid controlled HTTP fixture')
    const url = new URL(value.url)
    if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.searchParams.has('tk')) throw Error('Invalid controlled HTTP fixture URL')
    total += Buffer.byteLength(value.body)
    if (total > 262144) throw Error('Controlled HTTP fixtures exceed their byte allowance')
    return { url: url.href, body: Buffer.from(value.body), contentType: value.contentType, ignoreToken: value.ignoreToken === true, tokenPrefix: value.tokenPrefix }
  })
  const dispatcher = Object.freeze({
    dispatch(options, handler) {
      let fixture, path = ''
      try {
        const url = new URL(options.path, String(options.origin))
        path = url.origin + url.pathname
        fixture = fixtures.find(value => {
          const target = new URL(url)
          if (value.ignoreToken) {
            const tokens = target.searchParams.getAll('tk')
            if (tokens.length !== 1 || (value.tokenPrefix === undefined ? !/^\d{1,16}\.\d{1,16}$/.test(tokens[0])
              : !tokens[0].startsWith(value.tokenPrefix + '.') || !/^\d{1,16}$/.test(tokens[0].slice(value.tokenPrefix.length + 1)))) return false
            // Preserve every other parameter's original encoding and order.
            target.search = target.search.slice(1).split('&').filter(part => !/^tk=/.test(part)).join('&')
          }
          return (options.method ?? 'GET') === 'GET' && options.body == null && target.href === value.url
        })
      } catch { /* An unrecognized request has no fallback dispatcher. */ }
      record({ kind: 'network', method: 'undici.dispatch', allowed: !!fixture, path: path.slice(0, 256) })
      let aborted = false
      const abort = error => { if (!aborted) { aborted = true; handler.onError(error ?? Error('Controlled HTTP request aborted')) } }
      queueMicrotask(() => {
        if (!fixture) { abort(Error('Controlled network call unavailable')); return }
        try {
          handler.onConnect(abort)
          if (aborted) return
          handler.onHeaders(200, [Buffer.from('content-type'), Buffer.from(fixture.contentType), Buffer.from('content-length'), Buffer.from(String(fixture.body.length))], () => {}, 'OK')
          if (aborted) return
          handler.onData(Buffer.from(fixture.body))
          if (!aborted) handler.onComplete([])
        } catch (error) { abort(error) }
      })
      return true
    },
    close: async () => {}, destroy: async () => {},
  })
  globalThis[Symbol.for('undici.globalDispatcher.1')] = dispatcher
}

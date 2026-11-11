// Test instrumentation only. This does not sandbox trusted extension code.
exports.installControlledRuntime = function installControlledRuntime({ journal, processes = [], httpResponses }) {
  const fs = require('node:fs'), child = require('node:child_process')
  const { isAbsolute } = require('node:path')
  const { EventEmitter } = require('node:events'), { PassThrough } = require('node:stream')
  const { promisify } = require('node:util')
  if (!isAbsolute(journal)) throw Error('A private absolute control journal is required')
  if (!Array.isArray(processes) || processes.length > 64 || processes.some(item => typeof item.file !== 'string' || !Array.isArray(item.args) || item.args.length > 16 || typeof item.stdout !== 'string' || Buffer.byteLength(item.stdout) > 65536)) throw Error('Invalid controlled process fixtures')
  const fd = fs.openSync(journal, 'wx', 0o600), write = fs.writeSync.bind(fs)
  let entries = 0
  const record = value => {
    if (entries++ >= 128) throw Error('Controlled runtime journal limit exceeded')
    write(fd, JSON.stringify({ pid: process.pid, ...value }) + '\n')
  }
  if (httpResponses !== undefined) require('./user-raycast-controlled-http.cjs').installControlledHTTP(httpResponses, record)
  for (const method of ['exec', 'execSync', 'execFile', 'execFileSync', 'spawn', 'spawnSync', 'fork']) {
    child[method] = (...args) => {
      const actualArgs = Array.isArray(args[1]) ? args[1] : []
      const result = method === 'fork' ? undefined : processes.find(item => item.method === method && item.file === args[0] && JSON.stringify(item.args) === JSON.stringify(actualArgs))
      record({ kind: 'process', method, allowed: !!result, file: String(args[0]).slice(0, 256) })
      if (!result) throw Error('Controlled process call unavailable')
      const options = args.find((value, index) => index > 0 && value && typeof value === 'object' && !Array.isArray(value)) ?? {}
      const output = encoding => encoding && encoding !== 'buffer' ? Buffer.from(result.stdout).toString(encoding) : Buffer.from(result.stdout)
      if (method === 'execSync' || method === 'execFileSync') return output(options.encoding)
      if (method === 'spawnSync') return { pid: undefined, status: 0, signal: null, stdout: output(options.encoding), stderr: output(options.encoding)?.slice(0, 0), output: [null, output(options.encoding), output(options.encoding)?.slice(0, 0)] }
      const fake = new EventEmitter()
      fake.stdin = new PassThrough(); fake.stdout = new PassThrough(); fake.stderr = new PassThrough()
      fake.stdio = [fake.stdin, fake.stdout, fake.stderr]; fake.exitCode = null; fake.signalCode = null
      fake.kill = () => true; fake.ref = fake.unref = () => fake
      const callback = typeof args.at(-1) === 'function' ? args.at(-1) : undefined
      setImmediate(() => {
        fake.emit('spawn'); fake.stdout.end(result.stdout); fake.stderr.end(); fake.stdin.end()
        setImmediate(() => { fake.exitCode = 0; fake.emit('exit', 0, null); fake.emit('close', 0, null); callback?.(null, output(options.encoding ?? 'utf8'), '') })
      })
      return fake
    }
  }
  for (const method of ['exec', 'execFile']) Object.defineProperty(child[method], promisify.custom, { value: (...args) => {
    let fake
    const promise = new Promise((resolve, reject) => { fake = child[method](...args, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr })) })
    promise.child = fake
    return promise
  } })
  child.ChildProcess.prototype.spawn = () => { record({ kind: 'process', method: 'ChildProcess.spawn', allowed: false }); throw Error('Controlled process call unavailable') }
  process.kill = () => { record({ kind: 'process', method: 'kill', allowed: false }); throw Error('Controlled process call unavailable') }
  const refuseNetwork = method => function controlledNetworkCall() { record({ kind: 'network', method, allowed: false }); throw Error('Controlled network call unavailable') }
  global.fetch = async () => refuseNetwork('fetch')()
  if (global.WebSocket) global.WebSocket = refuseNetwork('WebSocket')
  for (const [name, methods] of [['http', ['request', 'get']], ['https', ['request', 'get']], ['http2', ['connect']], ['net', ['connect', 'createConnection']], ['tls', ['connect']], ['dgram', ['createSocket']]]) {
    const module = require('node:' + name)
    for (const method of methods) module[method] = refuseNetwork(name + '.' + method)
  }
  require('node:net').Socket.prototype.connect = refuseNetwork('Socket.connect')
  const dns = require('node:dns')
  for (const name of Object.keys(dns).filter(name => /^(lookup|resolve|reverse)/.test(name))) {
    dns[name] = refuseNetwork('dns.' + name)
    if (typeof dns.promises[name] === 'function') dns.promises[name] = refuseNetwork('dns.promises.' + name)
  }
  require('node:worker_threads').Worker = function controlledWorker() { record({ kind: 'process', method: 'Worker', allowed: false }); throw Error('Controlled process call unavailable') }
  process.dlopen = () => { record({ kind: 'native', method: 'dlopen', allowed: false }); throw Error('Controlled native addon unavailable') }
  require('node:module').syncBuiltinESMExports()
}

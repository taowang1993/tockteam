import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { waitForHostFunction, type HostProofPage } from '../scripts/user-raycast-proof-waits.mjs'

const scripts = new URL('../scripts/', import.meta.url)
const files = readdirSync(scripts).filter(name => /raycast.*proof.*\.(?:mjs|mts|ts)$/u.test(name) || name === 'launcher-extension-settings-proof.mts')

test('Raycast proof predicates poll synchronous DOM state, never a Promise from the Host bridge', () => {
  const failures: string[] = []
  const inspect = (name: string, text: string): void => {
    const source = ts.createSourceFile('proof.ts', text, ts.ScriptTarget.ES2024, true)
    let checker: ts.TypeChecker | undefined
    const findNamedCallback = (name: ts.Identifier): ts.FunctionDeclaration | undefined => {
      if (!checker) {
        const options = { noLib: true, noResolve: true }
        const host = ts.createCompilerHost(options)
        host.getSourceFile = file => file === source.fileName ? source : undefined
        checker = ts.createProgram([source.fileName], options, host).getTypeChecker()
      }
      const declarations = checker.getSymbolAtLocation(name)?.declarations
      const declaration = declarations?.length === 1 ? declarations[0] : undefined
      if (declaration && declaration.getSourceFile() === source && ts.isFunctionDeclaration(declaration)) return declaration
    }
    const visit = (node: ts.Node): void => {
      if (ts.isNoSubstitutionTemplateLiteral(node) && node.text.includes('waitForFunction')) inspect(name + ':embedded', node.text)
      if (ts.isTemplateExpression(node)) {
        const embedded = node.head.text + node.templateSpans.map(span => 'undefined' + span.literal.text).join('')
        if (embedded.includes('waitForFunction')) inspect(name + ':embedded', embedded)
      }
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'waitForFunction') {
        const supplied = node.arguments[0]
        const callback = supplied && (ts.isArrowFunction(supplied) || ts.isFunctionExpression(supplied)) ? supplied
          : supplied && ts.isIdentifier(supplied) ? findNamedCallback(supplied) : undefined
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
        if (!callback
          || callback.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)
          || /window\.(?:fixtureProof|argumentProof|dshDesktop)\b|\bPromise\b|\.then\s*\(/u.test(callback.getText(source))) failures.push(`${name}:${line}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  for (const name of files) inspect(name, readFileSync(new URL(name, scripts), 'utf8'))
  assert.deepEqual(failures, [], 'Playwright must not treat an asynchronous Host predicate as a truthy Promise')
})

test('common-shortcut proof waits for this action outcome, not a previous successful receipt', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(new URL('user-raycast-common-shortcuts-proof.mjs', scripts), 'utf8'), ts.ScriptTarget.ES2024, true)
  let initializer: string | undefined, reads = 0
  const visit = (node: ts.Node): void => { if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'settled') initializer = node.initializer?.getText(source); ts.forEachChild(node, visit) }
  visit(source); assert.ok(initializer)
  const page: HostProofPage = { evaluate: async (callback, argument) => await callback(argument) }
  const window = { fixtureProof: { snapshot: async () => ({ messages: ++reads < 3 ? [{ type: 'outcome', succeeded: true }] : [{ type: 'outcome', succeeded: true }, { type: 'outcome', succeeded: true }] }) } }
  const settled = runInNewContext(`(${initializer})`, { page, window, outcomes: 1, waitForHostFunction, plan: { captureDeadline: Date.now() + 8000 } }) as () => Promise<void>
  await settled(); assert.equal(reads, 3)
})

test('successful shortcut captures can retain their bounded child for native status, but failed/default captures close it', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(new URL('user-raycast-common-shortcuts-proof.mjs', scripts), 'utf8'), ts.ScriptTarget.ES2024, true)
  let cleanup: string | undefined
  const visit = (node: ts.Node): void => { if (ts.isFunctionDeclaration(node) && node.name?.text === 'captureCommonShortcutsPreview') for (const statement of node.body!.statements) if (ts.isTryStatement(statement)) cleanup = statement.finallyBlock?.getText(source); ts.forEachChild(node, visit) }
  visit(source); assert.ok(cleanup)
  for (const [requested, passed] of [[true, true], [true, false], [false, true]]) {
    let closes = 0, disconnects = 0
    const proof: Record<string, unknown> = { captureChecksPassed: passed }
    const context = { page: { evaluate: async () => { closes++ } }, proof, scope: { nativeObservationBeforeStop: requested }, clearTimeout, timer: undefined, cdp: { detach: async () => {} }, browser: { close: async () => { disconnects++ } }, errors: [], requests: [], check: () => {}, save: () => {}, join: (...parts: string[]) => parts.join('/'), output: '/unused' }
    await runInNewContext(`(async()=>${cleanup})()`, context)
    const held = requested && passed
    assert.equal(closes, held ? 0 : 1); assert.equal(disconnects, 1)
    assert.equal(proof.nativeObservationPending === true, held)
    assert.equal(proof.managerClosed === true, !held)
  }
})

test('Host polling awaits repeated false IPC results before accepting a real true result', async () => {
  let reads = 0
  const page: HostProofPage = { evaluate: async (predicate, argument) => await predicate(argument) }
  await waitForHostFunction(page, async expected => ++reads === expected, 3)
  assert.equal(reads, 3)
})

test('Host polling forwards the exact argument and stops after one successful read', async () => {
  const argument = { value: 'Owned 李', enabled: false }, calls: unknown[] = []
  const page: HostProofPage = { evaluate: async (predicate, value) => { calls.push(value); return await predicate(value) } }
  await waitForHostFunction(page, value => value === argument, argument)
  assert.deepEqual(calls, [argument])
})

test('Host read failures reject the proof instead of being retried or treated as success', async () => {
  const failure = new Error('Fixture Host read refused'); let reads = 0
  const page: HostProofPage = { evaluate: async () => { reads++; throw failure } }
  await assert.rejects(waitForHostFunction(page, () => true), error => error === failure)
  assert.equal(reads, 1)
})

test('a malformed non-boolean Host predicate cannot pass as truthy', async () => {
  const page = { evaluate: async () => 'not-a-boolean' }
  await assert.rejects(Reflect.apply(waitForHostFunction, undefined, [page, () => true]), /must return a boolean/u)
})

test('the original remaining deadline bounds even a never-resolving read and suppresses late retries', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  let reads = 0, release: (value: boolean) => void = () => { throw new Error('Read not started') }
  const held = new Promise<boolean>(resolve => { release = resolve })
  const page: HostProofPage = { evaluate: async () => { reads++; return await held } }
  const rejected = assert.rejects(waitForHostFunction(page, () => false, undefined, 1200), /timed out/u)
  t.mock.timers.tick(200); await rejected
  release(false); await Promise.resolve(); await Promise.resolve(); t.mock.timers.tick(20000)
  assert.equal(reads, 1)
})

test('an already expired or invalid deadline rejects before reading the Host', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  let reads = 0
  const page: HostProofPage = { evaluate: async () => { reads++; return true } }
  for (const deadline of [0, 1000, -1, Infinity, Number.NaN, 1000.5]) {
    await assert.rejects(waitForHostFunction(page, () => true, undefined, deadline), /deadline has expired/u)
  }
  assert.equal(reads, 0)
})

test('Host polling never borrows a longer supplied deadline beyond its eight-second per-read budget', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const page: HostProofPage = { evaluate: async () => await new Promise<boolean>(() => {}) }
  const rejected = assert.rejects(waitForHostFunction(page, () => true, undefined, 100000), /timed out/u)
  t.mock.timers.tick(8000); await rejected
})

test('Open With waits for a fresh response after earlier chooser navigation', async () => {
  const path = new URL('user-raycast-open-with-proof.mjs', scripts)
  const source = ts.createSourceFile(path.pathname, readFileSync(path, 'utf8'), ts.ScriptTarget.ES2024, true)
  let initializer: string | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'settled') initializer = node.initializer?.getText(source)
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.ok(initializer)
  const prior = { type: 'outcome', succeeded: true, message: '' }
  const refused = { type: 'outcome', succeeded: false, message: 'Opening was refused.' }
  const history = [prior, prior, prior]
  const pending = { calls: 1, pending: true, messages: history }
  const completed = { ...pending, pending: false, messages: [...history, refused] }
  const frames = [
    { ...pending, pending: false },
    { ...completed, messages: [refused, prior, prior, refused] },
    { ...completed, pending: true },
    completed,
  ]
  let read = 0
  const page: HostProofPage = { evaluate: async (callback, argument) => await callback(argument) }
  const window = { fixtureProof: { snapshot: async () => frames[Math.min(read++, frames.length - 1)] } }
  const settled = runInNewContext(`(${initializer})`, {
    assert, page, window, outcomes: 0, waitForHostFunction, plan: { captureDeadline: Date.now() + 1500 },
  }) as (succeeded: boolean, baseline: typeof pending) => Promise<void>
  await settled(false, pending)
  assert.equal(read, frames.length)
})

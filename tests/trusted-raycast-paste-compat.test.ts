import assert from 'node:assert/strict'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { build, stop } from 'esbuild'

const repository = resolve('.')
const timeoutMs = 5000

test('the trusted child keeps Action.Paste on its plain-text legacy native wire', { timeout: 20000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-trusted-paste-compat-'))
  let child: ChildProcessWithoutNullStreams | undefined
  let groupStopped = true
  try {
    const childEntry = join(root, 'trusted-child.mjs')
    const copiedSource = join(root, 'child.ts')
    writeFileSync(copiedSource, readFileSync(resolve('src/trusted-raycast-child.ts')))
    const reactRuntime = `
const flatten = value => value == null || typeof value === 'boolean' ? [] : Array.isArray(value) ? value.flatMap(flatten) : [value];
const React = {
  createElement(type, props, ...children) { const next = { ...(props ?? {}) }; if (children.length) next.children = children.length === 1 ? children[0] : children; return { type, props: next }; },
  Children: { toArray: flatten, count: value => flatten(value).length },
  createContext(value) { const context = { current: value }; context.Provider = props => props.children; return context; },
  useContext(context) { return context.current; },
  useState(value) { return [typeof value === 'function' ? value() : value, () => {}]; },
  useRef(value) { return { current: value }; }, useMemo(fn) { return fn(); }, useCallback(fn) { return fn; }, useEffect() {},
  Fragment: Symbol.for('react.fragment'),
};
export default React;
`
    const reconciler = `
export default function createReconciler(host) {
  return {
    createContainer(root) { return root; },
    updateContainer(tree, root, _parent, complete) {
      host.clearContainer(root);
      const append = (parent, child) => parent === root ? host.appendChildToContainer(parent, child) : host.appendInitialChild(parent, child);
      const render = (value, parent) => {
        if (value == null || typeof value === 'boolean') return;
        if (Array.isArray(value)) { for (const child of value) render(child, parent); return; }
        if (typeof value === 'string' || typeof value === 'number') { append(parent, host.createTextInstance(String(value))); return; }
        if (typeof value !== 'object' || !Object.hasOwn(value, 'type')) return;
        const { type, props = {} } = value;
        if (type === Symbol.for('react.fragment')) { render(props.children, parent); return; }
        if (typeof type === 'function') { render(type(props), parent); return; }
        const instance = host.createInstance(type, props, root, null, null);
        render(props.children, instance);
        append(parent, instance);
      };
      render(tree, root); host.resetAfterCommit(root); complete?.();
    },
  };
}
`
    const command = `
import React from 'react';
import { List, Action, ActionPanel, showToast } from '@raycast/api';
const item = (title, content, callbackTitle) => React.createElement(List.Item, { title, actions: React.createElement(ActionPanel, null,
  React.createElement(Action.Paste, { title, content, onPaste: () => showToast('success', callbackTitle, 'paste callback') })) });
export default function FixtureCommand() {
  return React.createElement(List, { onSearchTextChange() {} },
    item('Plain Paste', 'Paste me 李', 'Plain paste callback'),
    item('Refused Paste', 'Refuse me', 'Refused callback must not run'),
    item('HTML Paste', { html: '<p>HTML is not allowed through the old wire</p>' }, 'HTML callback must not run'),
    item('File Paste', { file: '/tmp/private.txt' }, 'File callback must not run'));
}
`
    const manifest = { name: 'first-party-paste-fixture', title: 'First Party Paste Fixture', commands: [{ name: 'translate', title: 'Translate', mode: 'view' }] }
    const built = await build({ entryPoints: [copiedSource], outfile: childEntry, bundle: true, write: false, format: 'esm', platform: 'node', target: 'node24', logLevel: 'silent',
      alias: {
        '@raycast/api': resolve('src/trusted-raycast-compat-api.ts'),
        '@tockteam/trusted-raycast-child-contract': resolve('src/trusted-raycast-contract.ts'),
        '@tockteam/trusted-raycast-projection': resolve('src/trusted-raycast-projection.ts'),
        '@tockteam/trusted-raycast-can-i-use-source': resolve('src/trusted-raycast-can-i-use-source.ts'),
      },
      plugins: [{ name: 'first-party trusted child fixture', setup(builder) {
        builder.onResolve({ filter: /^\/tmp\/trusted-raycast-source\/src\/translate$/ }, () => ({ path: 'command', namespace: 'trusted-fixture' }))
        builder.onResolve({ filter: /^\/tmp\/trusted-raycast-source\/package\.json$/ }, () => ({ path: 'manifest', namespace: 'trusted-fixture' }))
        builder.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'trusted-fixture' }))
        builder.onResolve({ filter: /^react-reconciler$/ }, () => ({ path: 'reconciler', namespace: 'trusted-fixture' }))
        builder.onLoad({ filter: /.*/, namespace: 'trusted-fixture' }, args => {
          if (args.path === 'command') return { contents: command, loader: 'js' }
          if (args.path === 'manifest') return { contents: `export default ${JSON.stringify(manifest)}`, loader: 'js' }
          if (args.path === 'react') return { contents: reactRuntime, loader: 'js' }
          if (args.path === 'reconciler') return { contents: reconciler, loader: 'js' }
          return { errors: [{ text: 'Unexpected fixture module' }] }
        })
      } }],
    })
    assert.equal(built.outputFiles?.length, 1)
    writeFileSync(childEntry, built.outputFiles![0]!.contents, { mode: 0o600, flag: 'wx' })

    const extensionId = 'google-translate', sessionId = 'first-party-paste-session', generation = 'first-party-paste-generation'
    child = spawn(process.execPath, [childEntry], { cwd: root, detached: true, env: {
      PATH: '/usr/bin:/bin', HOME: root, TMPDIR: root, TMP: root, TEMP: root,
      TRUSTED_RAYCAST_EXTENSION_ID: extensionId, TRUSTED_RAYCAST_SESSION_ID: sessionId, TRUSTED_RAYCAST_GENERATION: generation,
      TRUSTED_RAYCAST_PREFERENCES: '{}', TRUSTED_RAYCAST_PREFERENCES_CONFIGURED: '1',
    }, stdio: ['pipe', 'pipe', 'pipe'] })
    if (child.pid !== undefined) groupStopped = false
    const messages: Array<Record<string, any>> = []
    let pending = '', stderr = '', outputBytes = 0, failure: Error | undefined
    child.on('error', error => { failure = error })
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; if (Buffer.byteLength(stderr) > 65536) failure = Error('Fixture diagnostics exceeded their bound') })
    child.stdout.setEncoding('utf8').on('data', chunk => {
      outputBytes += Buffer.byteLength(chunk)
      if (outputBytes > 512 * 1024) { failure = Error('Fixture output exceeded its bound'); return }
      pending += chunk
      let newline: number
      while ((newline = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, newline); pending = pending.slice(newline + 1)
        try { messages.push(JSON.parse(line)) } catch { failure = Error('Trusted child emitted an invalid JSON frame') }
      }
    })
    const waitFor = async (predicate: (message: Record<string, any>) => boolean, label: string): Promise<Record<string, any>> => {
      const deadline = Date.now() + timeoutMs
      while (Date.now() < deadline) {
        if (failure) throw failure
        const message = messages.find(predicate)
        if (message) return message
        if (child!.exitCode !== null || child!.signalCode !== null) throw Error(`Trusted child exited before ${label}; stderr=${stderr.slice(0, 1000)}`)
        await new Promise(resolve => setTimeout(resolve, 5))
      }
      throw Error(`Timed out waiting for ${label}; stderr=${stderr.slice(0, 1000)}`)
    }
    const ready = await waitFor(message => message.type === 'ready', 'initial render')
    assert.equal(ready.extensionId, extensionId)
    assert.equal(ready.sessionId, sessionId)
    assert.equal(ready.generation, generation)
    const findAction = (title: string): Record<string, any> => {
      const visit = (node: Record<string, any>): Record<string, any> | undefined => {
        if (node.type === 'raycast-action' && node.props?.title === title) return node.props
        for (const child of node.children ?? []) if (child && typeof child === 'object') { const found = visit(child); if (found) return found }
        return undefined
      }
      const found = visit(ready.root)
      assert.ok(found?.actionEventId, `Missing trusted child action ${title}: ${JSON.stringify(ready.root)}`)
      return found!
    }
    let invocation = 0
    const activate = async (title: string): Promise<{ eventId: string; props: Record<string, any> }> => {
      const props = findAction(title), eventId = `paste-action-${++invocation}`
      child!.stdin.write(JSON.stringify({ extensionId, sessionId, generation, revision: ready.revision, eventId, kind: 'action', value: props.actionEventId }) + '\n')
      return { eventId, props }
    }
    const nativeRequests = () => messages.filter(message => message.type === 'native')
    const callbackToasts = new Set(['Plain paste callback', 'Refused callback must not run', 'HTML callback must not run', 'File callback must not run'])
    const toastCount = (title: string) => messages.filter(message => message.type === 'toast' && callbackToasts.has(message.title) && message.title === title).length

    const first = await activate('Plain Paste')
    const request = await waitFor(message => message.type === 'native' && message.eventId === first.eventId, 'plain-text paste request')
    assert.deepEqual(request, { type: 'native', extensionId, sessionId, generation, revision: ready.revision, eventId: first.eventId, requestId: 'native-1', kind: 'paste', text: 'Paste me 李' })
    assert.equal(Object.hasOwn(request, 'clipboard'), false, 'the bundled child must not widen its legacy native wire')
    child.stdin.write(JSON.stringify({ type: 'nativeOutcome', extensionId, requestId: request.requestId, succeeded: true, message: '' }) + '\n')
    const firstOutcome = await waitFor(message => message.type === 'outcome' && message.eventId === first.eventId, 'successful plain-text action')
    assert.equal(firstOutcome.succeeded, true, firstOutcome.message)
    await waitFor(message => message.type === 'toast' && message.title === 'Plain paste callback', 'accepted callback')
    assert.equal(toastCount('Plain paste callback'), 1)

    const second = await activate('Refused Paste')
    const refusedRequest = await waitFor(message => message.type === 'native' && message.eventId === second.eventId, 'refused paste request')
    child.stdin.write(JSON.stringify({ type: 'nativeOutcome', extensionId, requestId: refusedRequest.requestId, succeeded: false, message: 'Fixture refusal' }) + '\n')
    const refused = await waitFor(message => message.type === 'outcome' && message.eventId === second.eventId, 'refused action outcome')
    assert.equal(refused.succeeded, false)
    assert.equal(toastCount('Refused callback must not run'), 0)

    for (const title of ['HTML Paste', 'File Paste']) {
      const beforeNative = nativeRequests().length
      const action = await activate(title)
      const outcome = await waitFor(message => message.type === 'outcome' && message.eventId === action.eventId, `${title} refusal`)
      assert.equal(outcome.succeeded, false)
      assert.equal(nativeRequests().length, beforeNative, `${title} must be denied before native publication`)
      assert.equal(toastCount(title === 'HTML Paste' ? 'HTML callback must not run' : 'File callback must not run'), 0)
    }

    child.stdin.end()
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Trusted child did not exit after stdin closed')), timeoutMs)
      child!.once('close', (code, signal) => { clearTimeout(timer); code === 0 && signal === null ? resolve() : reject(Error(`Trusted child close status ${code}/${signal}; stderr=${stderr.slice(0, 1000)}`)) })
    })
    const pid = child.pid!
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    groupStopped = true
    t.diagnostic(`Stopped first-party trusted child process group: ${pid}`)
  } finally {
    try {
      if (child?.pid && child.exitCode === null && child.signalCode === null) {
        try { process.kill(-child.pid, 'SIGTERM') } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error }
        const until = Date.now() + 1000
        while (Date.now() < until) {
          try { process.kill(-child.pid, 0) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') { groupStopped = true; break }; throw error }
          await new Promise(resolve => setTimeout(resolve, 10))
        }
        if (!groupStopped) {
          try { process.kill(-child.pid, 'SIGKILL') } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error }
          const killDeadline = Date.now() + 1000
          while (Date.now() < killDeadline) {
            try { process.kill(-child.pid, 0) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') { groupStopped = true; break }; throw error }
            await new Promise(resolve => setTimeout(resolve, 10))
          }
        }
      }
      const childPid = child?.pid
      if (childPid && groupStopped) assert.throws(() => process.kill(-childPid, 0), /ESRCH/)
      assert.equal(groupStopped, true, 'the first-party trusted child process group must stop before fixture cleanup')
    } finally {
      stop()
      rmSync(root, { recursive: true, force: true })
    }
  }
})

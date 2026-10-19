import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { installButtonHintPolicy } from '../plugins/shared/button-hints.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('only marked error images keep native titles while button hints stay suppressed and recover on policy changes', async () => {
  const dom = new JSDOM('<!doctype html><html><body><button id="action" title="Run action"><span id="ordinary" title="Ordinary detail">Run</span><span id="error" role="img" data-tockteam-error-tooltip title="Refresh failed">!</span></button><button id="marked-button" role="img" data-tockteam-error-tooltip title="Still a button">!</button></body></html>')
  const document = dom.window.document as Document
  const button = document.querySelector<HTMLButtonElement>('#action')!
  const ordinary = document.querySelector<HTMLElement>('#ordinary')!
  const error = document.querySelector<HTMLElement>('#error')!
  const markedButton = document.querySelector<HTMLButtonElement>('#marked-button')!
  const drainMutations = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)) }
  const stop = installButtonHintPolicy(document)
  try {
    assert.equal(button.getAttribute('title'), '')
    assert.equal(button.getAttribute('data-tockteam-button-title'), 'Run action')
    assert.equal(ordinary.getAttribute('title'), '')
    assert.equal(ordinary.getAttribute('data-tockteam-button-title'), 'Ordinary detail')
    assert.equal(error.getAttribute('title'), 'Refresh failed')
    assert.equal(error.getAttribute('data-tockteam-button-title'), null)
    assert.equal(markedButton.getAttribute('title'), '')
    assert.equal(markedButton.getAttribute('data-tockteam-button-title'), 'Still a button')

    error.removeAttribute('data-tockteam-error-tooltip')
    await drainMutations()
    assert.equal(error.getAttribute('title'), '')
    assert.equal(error.getAttribute('data-tockteam-button-title'), 'Refresh failed')

    error.setAttribute('data-tockteam-error-tooltip', '')
    await drainMutations()
    assert.equal(error.getAttribute('title'), 'Refresh failed')

    error.setAttribute('role', 'presentation')
    await drainMutations()
    assert.equal(error.getAttribute('title'), '')
    assert.equal(error.getAttribute('data-tockteam-button-title'), 'Refresh failed')

    error.setAttribute('role', 'img')
    await drainMutations()
    assert.equal(error.getAttribute('title'), 'Refresh failed')
  } finally {
    stop()
    dom.window.close()
  }

  assert.equal(button.getAttribute('title'), 'Run action')
  assert.equal(button.getAttribute('data-tockteam-button-title'), null)
  assert.equal(ordinary.getAttribute('title'), 'Ordinary detail')
  assert.equal(ordinary.getAttribute('data-tockteam-button-title'), null)
  assert.equal(error.getAttribute('title'), 'Refresh failed')
  assert.equal(error.getAttribute('data-tockteam-button-title'), null)
  assert.equal(markedButton.getAttribute('title'), 'Still a button')
  assert.equal(markedButton.getAttribute('data-tockteam-button-title'), null)
})

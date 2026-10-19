import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { getByRole } from '@testing-library/dom'
import { afterEach, describe, expect, it } from 'vitest'
import { installButtonHintPolicy } from '../../../../shared/button-hints.ts'

let dispose: (() => void) | undefined
const flush = async (): Promise<void> => { await Promise.resolve(); await Promise.resolve() }

afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
})

describe('button hover hints', () => {
  it('suppresses both pinned tooltip roles and the shared tooltip content slot', () => {
    const styles = readFileSync(resolve(process.cwd(), '../../../skins/src/client/tailwind.css'), 'utf8')
    const policy = styles.match(/@utility tockteam-no-button-hints\s*\{([\s\S]*?)\n\}/)?.[1]
    expect(policy).toContain("[role='tooltip']")
    expect(policy).toContain("[data-slot='tooltip-content']")
    expect(policy).toContain('display: none !important')
  })

  it('removes native hints without changing accessible names, actions, or title metadata', () => {
    document.body.innerHTML = '<button aria-label="Edit Note" title="Switch to Editing View"><svg aria-hidden="true"></svg></button><button title="Save the Note">Save</button><button title="Refresh"><svg aria-hidden="true"></svg></button><span id="named">Open Menu</span><button aria-labelledby="named" title="More Actions"></button><button role="tab" aria-selected="true" title="Drafts/Source.md">Source</button>'
    const edit = getByRole(document.body, 'button', { name: 'Edit Note' })
    const save = getByRole(document.body, 'button', { name: 'Save' })
    const refresh = getByRole(document.body, 'button', { name: 'Refresh' })
    const menu = getByRole(document.body, 'button', { name: 'Open Menu' })
    const tab = getByRole(document.body, 'tab', { name: 'Source' })
    let clicks = 0
    edit.addEventListener('click', () => { clicks++ })
    dispose = installButtonHintPolicy(document)
    expect(edit.getAttribute('title')).toBe('')
    expect(edit.getAttribute('data-tockteam-button-title')).toBe('Switch to Editing View')
    expect(getByRole(document.body, 'button', { name: 'Edit Note' })).toBe(edit)
    expect(getByRole(document.body, 'button', { name: 'Save' })).toBe(save)
    expect(getByRole(document.body, 'button', { name: 'Refresh' })).toBe(refresh)
    expect(getByRole(document.body, 'button', { name: 'Open Menu' })).toBe(menu)
    expect(tab.getAttribute('data-tockteam-button-title')).toBe('Drafts/Source.md')
    edit.focus()
    edit.click()
    expect(document.activeElement).toBe(edit)
    expect(clicks).toBe(1)
  })

  it('blocks inherited and nested hints on native and role buttons, including disabled controls', () => {
    document.body.innerHTML = '<div title="Parent Hint"><button aria-label="New Note"><span title="Nested Hint">New</span></button><div role="button" tabindex="0" aria-label="Open Vault" title="Vault Hint"></div><input type="submit" value="Apply" title="Apply Hint"><button aria-label="Unavailable" disabled title="Not Available"></button><span title="Full File Name">File</span></div>'
    dispose = installButtonHintPolicy(document)
    for (const control of Array.from(document.querySelectorAll('button, [role="button"], input[type="submit"]'))) {
      expect(control.getAttribute('title')).toBe('')
      expect(Array.from(control.querySelectorAll('[title]')).every(node => node.getAttribute('title') === '')).toBe(true)
    }
    expect(document.querySelector('body > div > span[title]')?.getAttribute('title')).toBe('Full File Name')
    expect(document.querySelector('button[disabled]')?.hasAttribute('disabled')).toBe(true)
  })

  it('preserves input button values and default Submit and Reset names', () => {
    document.body.innerHTML = '<input type="button" value="Apply" title="Apply the Change"><input type="submit" title="Send the Form"><input type="reset" title="Clear the Form"><input type="button" title="Refresh">'
    const controls = ['Apply', 'Submit', 'Reset', 'Refresh'].map(name => getByRole(document.body, 'button', { name }))
    dispose = installButtonHintPolicy(document)
    for (const [index, name] of ['Apply', 'Submit', 'Reset', 'Refresh'].entries()) {
      expect(getByRole(document.body, 'button', { name })).toBe(controls[index])
      expect(controls[index]?.getAttribute('title')).toBe('')
    }
  })

  it('handles newly mounted controls and changing titles without restoring stale values', async () => {
    dispose = installButtonHintPolicy(document)
    const button = document.createElement('button')
    button.setAttribute('aria-label', 'Sync')
    button.title = 'First Hint'
    document.body.append(button)
    await flush()
    expect(button.title).toBe('')
    button.title = 'Updated Hint'
    await flush()
    expect(button.title).toBe('')
    expect(button.getAttribute('data-tockteam-button-title')).toBe('Updated Hint')
    dispose()
    dispose = undefined
    expect(button.title).toBe('Updated Hint')
    expect(button.hasAttribute('data-tockteam-button-title')).toBe(false)
    button.title = 'After Unload'
    await flush()
    expect(button.title).toBe('After Unload')
  })

  it('releases removed controls and controls that are no longer buttons', async () => {
    document.body.innerHTML = '<span role="button" tabindex="0" title="Open">Open</span><button title="Refresh"></button>'
    const roleButton = document.querySelector('span')!
    const removed = document.querySelector('button')!
    dispose = installButtonHintPolicy(document)
    roleButton.setAttribute('role', 'link')
    removed.remove()
    await flush()
    expect(roleButton.getAttribute('title')).toBe('Open')
    expect(roleButton.hasAttribute('data-tockteam-button-title')).toBe(false)
    expect(removed.title).toBe('Refresh')
    expect(removed.hasAttribute('aria-label')).toBe(false)
  })

  it('restores its own attributes on unload and preserves unrelated later changes', async () => {
    document.body.innerHTML = '<button title="Refresh"><svg aria-hidden="true"></svg></button>'
    const button = document.querySelector('button')!
    dispose = installButtonHintPolicy(document)
    expect(button.getAttribute('aria-label')).toBe('Refresh')
    button.setAttribute('aria-label', 'User Label')
    button.setAttribute('data-tockteam-button-title', 'User Metadata')
    dispose()
    dispose = undefined
    expect(button.title).toBe('Refresh')
    expect(button.getAttribute('aria-label')).toBe('User Label')
    expect(button.getAttribute('data-tockteam-button-title')).toBe('User Metadata')
    expect(document.documentElement.classList.contains('tockteam-no-button-hints')).toBe(false)
    await flush()
    expect(button.title).toBe('Refresh')
  })
})

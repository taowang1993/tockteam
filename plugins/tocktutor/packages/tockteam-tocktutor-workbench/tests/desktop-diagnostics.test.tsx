import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TockTutorDiagnosticsCommand } from '../../../../../src/tocktutor-diagnostics-command.tsx'
import type { DesktopBridge } from '../../../../../src/contracts.ts'
import type { TockTutorPaletteCommand } from '../../../../../plugins/sidebar/src/client/tocktutor-route.ts'

const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
afterEach(() => { cleanup(); if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard); else Reflect.deleteProperty(navigator, 'clipboard'); window.history.replaceState(null, '', '/') })

function fixture(overrides: Partial<DesktopBridge> = {}, writeText = vi.fn().mockResolvedValue(undefined)) {
  window.history.replaceState(null, '', '/tocktutor/Lesson.md')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const bridge = { getInfo: vi.fn().mockResolvedValue({ version: '0.1.7', platform: 'darwin', preview: null, appDataPath: '/private/secret', dshHome: '/private/secret', profile: 'private-profile' }),
    getRuntimeSnapshot: vi.fn().mockResolvedValue({ status: 'ready', bundledPlugins: ['secret-plugin'], runtimeUrl: 'http://secret/?token=secret', logTail: ['secret'], profile: 'private-profile' }), ...overrides } as unknown as DesktopBridge
  let commands: readonly TockTutorPaletteCommand[] = []
  const cleanupCommands = vi.fn(), publishCommands = (_provider: string, value: readonly TockTutorPaletteCommand[]) => { commands = value; return cleanupCommands }
  const focusEditor = vi.fn()
  const mounted = render(<TockTutorDiagnosticsCommand bridge={bridge} publishCommands={publishCommands} focusEditor={focusEditor} readAppearance={() => ({ colorScheme: 'dark', skinId: null })} />)
  return { bridge, mounted, writeText, cleanupCommands, focusEditor, run: () => { const command = commands.find(command => command.label === 'Copy Diagnostics'); expect(command, 'Copy Diagnostics is published by its Desktop owner').toBeDefined(); command!.run!() } }
}

it('copies only allowlisted Desktop facts and shows success through the existing command contribution', async () => {
  const { run, writeText, mounted, cleanupCommands } = fixture()
  act(run)
  await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
  const text = writeText.mock.calls[0]![0] as string
  expect(JSON.parse(text).runtime).toEqual({ status: 'ready', bundledPluginCount: 1 })
  expect(text).not.toMatch(/secret|private-profile/u)
  expect((await screen.findByRole('status')).textContent).toContain('Diagnostics copied.')
  mounted.unmount()
  expect(cleanupCommands).toHaveBeenCalled()
})

it('reports clipboard rejection without dumping bridge errors or pretending the copy succeeded', async () => {
  const { run, writeText } = fixture({}, vi.fn().mockRejectedValue(new Error('secret-permission-detail')))
  act(run)
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toContain('could not be copied')
  expect(alert.textContent).not.toContain('secret-permission-detail')
  expect(screen.queryByText('Diagnostics copied.')).toBeNull()
  expect(writeText).toHaveBeenCalledTimes(1)
})

it('unavailable clipboard and failed metadata reads give safe failure feedback', async () => {
  const { run, bridge, writeText, mounted } = fixture()
  Reflect.deleteProperty(navigator, 'clipboard')
  act(run)
  expect((await screen.findByRole('alert')).textContent).toContain('could not be copied')
  expect(bridge.getInfo).not.toHaveBeenCalled()
  expect(writeText).not.toHaveBeenCalled()
  mounted.unmount()
  const next = fixture({ getInfo: vi.fn().mockRejectedValue(new Error('secret-private-path')) })
  act(next.run)
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).not.toContain('secret-private-path')
  expect(next.writeText).not.toHaveBeenCalled()
})

it('dismissal returns focus through the existing editor-owner callback', async () => {
  const { run, focusEditor } = fixture()
  act(run)
  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Diagnostics copied.'))
  fireEvent.click(screen.getByRole('button', { name: 'Done', exact: true }))
  await waitFor(() => expect(focusEditor).toHaveBeenCalledTimes(1))
})

it('a dismissed or unmounted diagnostic request cannot write a late result to the clipboard', async () => {
  let resolve!: (value: unknown) => void
  const { run, writeText, mounted } = fixture({ getInfo: () => new Promise(res => { resolve = res }) } as Partial<DesktopBridge>)
  act(run)
  fireEvent.click(await screen.findByRole('button', { name: 'Close', exact: true }))
  mounted.unmount()
  await act(async () => resolve({ version: '0.1.7', platform: 'darwin', preview: null }))
  expect(writeText).not.toHaveBeenCalled()
})

it('leaving TockTutor cancels a pending diagnostic copy', async () => {
  let resolve!: (value: unknown) => void
  const { run, writeText } = fixture({ getInfo: () => new Promise(res => { resolve = res }) } as Partial<DesktopBridge>)
  act(run)
  act(() => { window.history.replaceState(null, '', '/tockcoder'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await act(async () => resolve({ version: '0.1.7', platform: 'darwin', preview: null }))
  expect(writeText).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog', { name: 'Copy Diagnostics' })).toBeNull()
})

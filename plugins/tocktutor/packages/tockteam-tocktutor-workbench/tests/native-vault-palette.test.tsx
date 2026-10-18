import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TockTutorNativeActions, type DesktopActionRemote, type DesktopCallerBridge } from '../../tockbot-note-desktop/src/client-actions.tsx'
import type { TockTutorNativeNoteActions } from '../src/native-actions.ts'

afterEach(cleanup)

function fixture(saveCurrent = vi.fn(async () => true)) {
  let wake: ((event: null) => void) | undefined
  let actions: TockTutorNativeNoteActions | null = null
  const authorize = vi.fn(async (_operation: string, _vault?: unknown) => ({ authorization: 'owned-fixture-authorization' }))
  const bridge = {
    authorize,
    nextDispatch: () => new Promise<null>(resolve => { wake = resolve }),
    cancelDispatch: vi.fn(async () => { wake?.(null); wake = undefined }),
    completeDispatch: vi.fn(async () => {}),
  } as unknown as DesktopCallerBridge
  const activateVault = vi.fn(async (_authorization: string, _signal?: AbortSignal) => ({ ok: true as const, value: { status: 'cancelled' as const } }))
  const remote = { tocktutorDesktop: { activateVault } } as unknown as DesktopActionRemote
  const view = render(<TockTutorNativeActions activePath={null} bridge={bridge} handleDispatch={async () => 'handled'}
    publishNoteActions={value => { actions = value }} remote={remote} saveCurrent={saveCurrent} vault={null} />)
  return { get actions() { return actions }, authorize, activateVault, bridge, saveCurrent, view }
}

it('publishes the existing vault picker even with no open note or vault and saves before authorization', async () => {
  const owner = fixture()
  try {
    await waitFor(() => { expect(owner.actions?.vaultPicker?.disabled).toBe(false) })
    act(() => owner.actions!.vaultPicker!.open())
    await waitFor(() => { expect(owner.activateVault).toHaveBeenCalledOnce() })
    expect(owner.saveCurrent).toHaveBeenCalledOnce()
    expect(owner.authorize).toHaveBeenCalledWith('activate-vault', undefined)
    expect(owner.activateVault.mock.calls[0]?.[0]).toBe('owned-fixture-authorization')
    expect(owner.saveCurrent.mock.invocationCallOrder[0]).toBeLessThan(owner.authorize.mock.invocationCallOrder[0]!)
    expect(screen.getByRole('status').textContent).toBe('Action cancelled.')
    expect(owner.actions?.vaultPicker?.disabled).toBe(false)
  } finally { owner.view.unmount() }
})

it('does not authorize or open a native dialog when saving the current work fails', async () => {
  const owner = fixture(vi.fn(async () => false))
  try {
    await waitFor(() => { expect(owner.actions?.vaultPicker?.disabled).toBe(false) })
    act(() => owner.actions!.vaultPicker!.open())
    await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(/could not be saved/u) })
    expect(owner.authorize).not.toHaveBeenCalled()
    expect(owner.activateVault).not.toHaveBeenCalled()
    expect(owner.actions?.vaultPicker?.disabled).toBe(false)
  } finally { owner.view.unmount() }
})

it('does not duplicate a pending picker request or authorize after the owner is unmounted', async () => {
  let finish!: (saved: boolean) => void
  const save = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve }))
  const owner = fixture(save)
  try {
    await waitFor(() => { expect(owner.actions?.vaultPicker?.disabled).toBe(false) })
    const open = owner.actions!.vaultPicker!.open
    act(() => { open(); open() })
    expect(save).toHaveBeenCalledOnce()
    owner.view.unmount()
    await act(async () => { finish(true) })
    expect(owner.authorize).not.toHaveBeenCalled()
    expect(owner.activateVault).not.toHaveBeenCalled()
  } finally { owner.view.unmount() }
})

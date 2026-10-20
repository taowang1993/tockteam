import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createRef } from 'react'
import { Dialog, DialogOverlay, DialogPortal } from '@tockteam/ui/dialog'
import { Input } from '@tockteam/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@tockteam/ui/toggle-group'
import { Tooltip, TooltipProvider, TooltipTrigger } from '@tockteam/ui/tooltip'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('mounts shared UI refs through the browser source export without React warnings', () => {
  const inputRef = createRef<HTMLInputElement>()
  const overlayRef = createRef<HTMLDivElement>()
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})

  render(
    <>
      <Input ref={inputRef} aria-label="Search notes" />
      <Dialog open>
        <DialogPortal>
          <DialogOverlay ref={overlayRef} />
        </DialogPortal>
      </Dialog>
    </>,
  )

  expect(inputRef.current).toBeInstanceOf(HTMLInputElement)
  expect(overlayRef.current).toBeInstanceOf(HTMLDivElement)
  expect(errors.mock.calls.some(([message]) => String(message).includes('Function components cannot be given refs'))).toBe(false)
})

it('keeps the sidebar toggle item ref when composed as a tooltip trigger', () => {
  const itemRef = createRef<HTMLButtonElement>()
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})

  render(
    <TooltipProvider>
      <ToggleGroup type="single" defaultValue="outline">
        <Tooltip>
          <TooltipTrigger asChild>
            <ToggleGroupItem ref={itemRef} value="outline">Outline</ToggleGroupItem>
          </TooltipTrigger>
        </Tooltip>
      </ToggleGroup>
    </TooltipProvider>,
  )

  expect(itemRef.current).toBeInstanceOf(HTMLButtonElement)
  expect(errors.mock.calls.some(([message]) => String(message).includes('Function components cannot be given refs'))).toBe(false)
})

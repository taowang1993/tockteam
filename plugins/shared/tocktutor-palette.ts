import { useEffect } from 'react'
import type { TockTutorPaletteCommand, TockTutorPaletteOwnerProps } from '../sidebar/src/client/tocktutor-route.ts'

/** The existing DSH slot owns registration and removal; this adds no command registry. */
export function TockTutorPaletteContribution(props: TockTutorPaletteOwnerProps & { commands: readonly TockTutorPaletteCommand[]; provider: string }): null {
  useEffect(() => props.publishCommands(props.provider, props.commands), [props.publishCommands, props.provider, props.commands])
  return null
}

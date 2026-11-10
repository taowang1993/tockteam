import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

export const schedulerCommands = Object.freeze({
  retry: Object.freeze({ name: 'retry', title: 'Packaged Refresh Retry', mode: 'no-view', interval: '1m' }),
  preempt: Object.freeze({ name: 'preempt', title: 'Packaged Refresh Preemption', mode: 'no-view', interval: '1m' }),
  cancel: Object.freeze({ name: 'cancel', title: 'Packaged Refresh Cancellation', mode: 'no-view', interval: '1m' }),
  foreground: Object.freeze({ name: 'foreground', title: 'Packaged Foreground Command', mode: 'no-view' }),
})

export const schedulerMarkers = Object.freeze({
  failed: 'Scheduled Failure Observed',
  recovered: 'Scheduled Retry Recovered',
  preemptRunning: 'Scheduled Preemption Running',
  preemptFinished: 'Scheduled Preemption Finished',
  cancelRunning: 'Scheduled Cancellation Running',
  cancelFinished: 'Scheduled Cancellation Finished',
  foregroundFinished: 'Foreground Command Finished',
  privateError: 'PRIVATE_SCHEDULED_FIXTURE_FAILURE_DO_NOT_DISPLAY',
})

const extensionId = 'no-view-scheduler-proof'
const extensionTitle = 'Packaged No-View Scheduler'
const installationId = 'legacy'
const interval = 60_000
const expectedDigest = '12f4e8be83e1aaa31757edbd8722e9e333272ed51f73813fd78748597e98991a'

const commandSource = `const api = require('@raycast/api')
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
const mark = subtitle => api.updateCommandMetadata({ subtitle })
const assertInputs = (props, command, launchType) => {
  if (api.environment.commandName !== command || props.launchType !== launchType
    || props.fallbackText !== undefined || Object.keys(props.arguments).length !== 0) {
    throw Error('Unexpected fixture command inputs')
  }
}

exports.default = async props => {
  const command = api.environment.commandName
  if (command === 'retry') {
    assertInputs(props, 'retry', 'background')
    await wait(2000)
    if (api.getPreferenceValues().allowRecovery === true) {
      await mark(${JSON.stringify(schedulerMarkers.recovered)})
      return
    }
    await mark(${JSON.stringify(schedulerMarkers.failed)})
    throw Error(${JSON.stringify(schedulerMarkers.privateError)})
  }
  if (command === 'preempt') {
    assertInputs(props, 'preempt', 'background')
    await mark(${JSON.stringify(schedulerMarkers.preemptRunning)})
    await wait(18000)
    await mark(${JSON.stringify(schedulerMarkers.preemptFinished)})
    return
  }
  if (command === 'cancel') {
    assertInputs(props, 'cancel', 'background')
    await mark(${JSON.stringify(schedulerMarkers.cancelRunning)})
    await wait(18000)
    await mark(${JSON.stringify(schedulerMarkers.cancelFinished)})
    return
  }
  if (command === 'foreground') {
    assertInputs(props, 'foreground', 'userInitiated')
    await wait(2000)
    await mark(${JSON.stringify(schedulerMarkers.foregroundFinished)})
    return
  }
  throw Error('Unexpected fixture command')
}
`

export function prepareNoViewSchedulerProof(fixture, userData) {
  const commands = Object.values(schedulerCommands)
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify({
    name: extensionId,
    title: extensionTitle,
    author: 'Fixture Author',
    commands,
    preferences: [{ name: 'allowRecovery', type: 'checkbox', title: 'Allow Fixture Recovery',
      label: 'Allow Fixture Recovery', default: false }],
  }))
  for (const command of commands) write(command.name + '.js', commandSource)

  const launcher = join(userData, 'launcher')
  const install = new UserRaycastInstall(join(launcher, 'user-raycast-install'))
  const candidate = install.prepare(fixture, schedulerCommands.retry.name)
  assert.equal(candidate.digest, expectedDigest, 'First-party scheduler fixture digest changed')
  install.approve(expectedDigest)
  install.enable()
  assert.equal(install.launchInfo().command, schedulerCommands.retry.name)
  for (const command of commands) {
    if (!command.interval) continue
    const refresh = install.noViewRefresh(command.name, expectedDigest)
    assert.equal(refresh.interval, interval)
    assert.equal(refresh.record, undefined, 'The fixture must not have a refresh record before UI setup')
  }

  return { launcher, install, identity: { installationId, digest: expectedDigest,
    primary: schedulerCommands.retry.name, interval, sourceSeal: fingerprintMacBundle(fixture) } }
}

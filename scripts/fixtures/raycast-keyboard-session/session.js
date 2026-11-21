'use strict'

const React = require('react')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { Action, ActionPanel, Form, Toast, confirmAlert, environment, showToast } = require('@raycast/api')

const schema = 'tockteam-keyboard-voiceover-progress/v1'
const maxRecordBytes = 1024
const maxCount = 999999
const sessionId = randomUUID()
const supportPath = environment.supportPath
if (typeof supportPath !== 'string' || !path.isAbsolute(supportPath) || path.resolve(supportPath) !== supportPath) {
  throw new Error('Session progress needs a canonical support directory')
}

const sessionDirectory = path.join(supportPath, 'keyboard-voiceover-sessions')
try {
  fs.mkdirSync(sessionDirectory, { mode: 0o700 })
} catch (error) {
  if (error.code !== 'EEXIST') throw new Error('Session progress directory could not be created')
}
const directoryStat = fs.lstatSync(sessionDirectory, { bigint: true })
if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink() || (directoryStat.mode & 0o077n) !== 0n) {
  throw new Error('Session progress directory is not private')
}

const progressPath = path.join(sessionDirectory, `session-${sessionId}.json`)
const noFollow = fs.constants.O_NOFOLLOW
if (typeof noFollow !== 'number') throw new Error('Exclusive session progress files are unavailable')
const writeFlags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | noFollow
const counts = {
  searchChoices: 0,
  toastRequests: 0,
  toastCallsReturned: 0,
  toastPrimary: 0,
  toastSecondary: 0,
  confirmationRequests: 0,
  confirmationResponses: 0,
  confirmationConfirmed: 0,
  confirmationDismissed: 0,
  formDateChanges: 0,
  formDateSubmissions: 0,
  actionDateChanges: 0,
  dropdownSearches: 0,
  dropdownChanges: 0,
  tagChanges: 0,
}
const flags = {
  formDateKindKnown: false,
  formDateFullDay: false,
  actionDateKindKnown: false,
  actionDateFullDay: false,
  dropdownGreenSearchSeen: false,
  dropdownSelectionKnown: false,
  dropdownGreenSelected: false,
  tagSelectionKnown: false,
  tagHasRed: false,
  tagHasBlue: false,
}
let progress = { schema, sessionId, counts, flags }
let publishedIdentity

function assertPrivateDirectory() {
  let named
  try {
    named = fs.lstatSync(sessionDirectory, { bigint: true })
  } catch {
    throw new Error('Session progress directory is no longer available')
  }
  if (!named.isDirectory() || named.isSymbolicLink() || (named.mode & 0o077n) !== 0n
    || named.dev !== directoryStat.dev || named.ino !== directoryStat.ino) {
    throw new Error('Session progress directory identity changed')
  }
}

function assertPrivateFile(filePath, expected) {
  let named
  try { named = fs.lstatSync(filePath, { bigint: true }) }
  catch { throw new Error('Session progress file is no longer available') }
  const same = expected === undefined || named.dev === expected.dev && named.ino === expected.ino
  if (!same || !named.isFile() || named.isSymbolicLink() || named.nlink !== 1n
    || (named.mode & 0o077n) !== 0n) throw new Error('Session progress file identity changed')
  return { dev: named.dev, ino: named.ino }
}

function progressSnapshot(value) {
  return {
    schema,
    sessionId,
    counts: { ...value.counts },
    flags: { ...value.flags },
  }
}

function writeFully(descriptor, bytes) {
  let offset = 0
  while (offset < bytes.byteLength) {
    const written = fs.writeSync(descriptor, bytes, offset, bytes.byteLength - offset, offset)
    if (written < 1) throw new Error('Session progress could not be written')
    offset += written
  }
  fs.fsyncSync(descriptor)
}

function cleanupStaged(staged) {
  if (!staged) return
  try {
    const named = fs.lstatSync(staged.path, { bigint: true })
    if (named.isFile() && !named.isSymbolicLink() && named.nlink === 1n
      && named.dev === staged.identity.dev && named.ino === staged.identity.ino) fs.unlinkSync(staged.path)
  } catch { /* Preserve an entry whose identity cannot be established. */ }
  try { fs.closeSync(staged.descriptor) } catch { /* Preserve the publication failure. */ }
}

function stageSnapshot(value) {
  const bytes = Buffer.from(JSON.stringify(progressSnapshot(value)) + '\n')
  if (bytes.byteLength > maxRecordBytes) throw new Error('Session progress exceeded its fixed bound')
  const stagedPath = path.join(sessionDirectory, `.session-${sessionId}-${randomUUID()}.tmp`)
  let stagedDescriptor
  try {
    assertPrivateDirectory()
    stagedDescriptor = fs.openSync(stagedPath, writeFlags, 0o600)
    writeFully(stagedDescriptor, bytes)
    const opened = fs.fstatSync(stagedDescriptor, { bigint: true })
    const identity = { dev: opened.dev, ino: opened.ino }
    if (!opened.isFile() || opened.nlink !== 1n || (opened.mode & 0o077n) !== 0n) {
      throw new Error('Session progress staging file is not private')
    }
    assertPrivateFile(stagedPath, identity)
    return { path: stagedPath, descriptor: stagedDescriptor, identity }
  } catch {
    if (stagedDescriptor !== undefined) {
      try {
        const opened = fs.fstatSync(stagedDescriptor, { bigint: true })
        const named = fs.lstatSync(stagedPath, { bigint: true })
        if (opened.isFile() && opened.nlink === 1n && named.isFile() && !named.isSymbolicLink()
          && opened.dev === named.dev && opened.ino === named.ino) fs.unlinkSync(stagedPath)
      } catch { /* Preserve anything whose identity cannot be established. */ }
      try { fs.closeSync(stagedDescriptor) } catch { /* Preserve the original failure. */ }
    }
    throw new Error('Session progress could not be staged')
  }
}

function publishInitial(value) {
  const staged = stageSnapshot(value)
  try {
    assertPrivateDirectory()
    fs.linkSync(staged.path, progressPath)
    fs.unlinkSync(staged.path)
    publishedIdentity = assertPrivateFile(progressPath, staged.identity)
    fs.closeSync(staged.descriptor)
  } catch {
    cleanupStaged(staged)
    throw new Error('Session progress could not be created exclusively')
  }
}

function publishUpdate(value) {
  const staged = stageSnapshot(value)
  try {
    assertPrivateDirectory()
    assertPrivateFile(progressPath, publishedIdentity)
    fs.renameSync(staged.path, progressPath)
    publishedIdentity = assertPrivateFile(progressPath, staged.identity)
    fs.closeSync(staged.descriptor)
  } catch {
    cleanupStaged(staged)
    throw new Error('Session progress update could not be published')
  }
}

function nextProgress(change) {
  const previous = progress
  const next = {
    schema,
    sessionId,
    counts: { ...previous.counts },
    flags: { ...previous.flags },
  }
  change(next)
  for (const value of Object.values(next.counts)) {
    if (!Number.isSafeInteger(value) || value < 0 || value > maxCount) throw new Error('Invalid session progress counter')
  }
  progress = next
  try {
    publishUpdate(progress)
  } catch (error) {
    progress = previous
    throw error
  }
  return progressSnapshot(progress)
}

// A child module gets one exclusive record before React renders. Re-renders never write or increment progress.
publishInitial(progress)

exports.default = function KeyboardAndVoiceOverCheck() {
  const [visible, setVisible] = React.useState(() => progressSnapshot(progress))
  const [initialDate] = React.useState(() => new Date())
  const update = change => setVisible(nextProgress(change))
  const increment = key => update(value => { value.counts[key] = Math.min(maxCount, value.counts[key] + 1) })
  const recordDateKind = (kind, date) => update(value => {
    value.flags[`${kind}KindKnown`] = date != null
    value.flags[`${kind}FullDay`] = date == null ? false : Boolean(
      kind === 'formDate' ? Form.DatePicker.isFullDay(date) : Action.PickDate.isFullDay(date))
  })
  const showSessionToast = async () => {
    increment('toastRequests')
    await showToast({
      title: 'Session Toast',
      message: 'Choose either toast action.',
      style: Toast.Style.Animated,
      primaryAction: {
        title: 'Record Primary',
        onAction: () => increment('toastPrimary'),
      },
      secondaryAction: {
        title: 'Record Secondary',
        onAction: () => increment('toastSecondary'),
      },
    })
    increment('toastCallsReturned')
  }
  const showSessionConfirmation = async () => {
    increment('confirmationRequests')
    const confirmed = await confirmAlert({
      title: 'Session Confirmation',
      message: 'Choose an option to record a private result.',
      primaryAction: { title: 'Confirm Choice' },
      dismissAction: { title: 'Dismiss Choice' },
      rememberUserChoice: true,
    })
    update(value => {
      value.counts.confirmationResponses = Math.min(maxCount, value.counts.confirmationResponses + 1)
      const key = confirmed ? 'confirmationConfirmed' : 'confirmationDismissed'
      value.counts[key] = Math.min(maxCount, value.counts[key] + 1)
    })
  }
  const recordFormDate = date => {
    increment('formDateChanges')
    recordDateKind('formDate', date)
  }
  const recordActionDate = date => {
    increment('actionDateChanges')
    recordDateKind('actionDate', date)
  }
  const recordDropdownSearch = query => update(value => {
    value.counts.dropdownSearches = Math.min(maxCount, value.counts.dropdownSearches + 1)
    if (typeof query === 'string' && query.trim().toLowerCase() === 'green') value.flags.dropdownGreenSearchSeen = true
  })
  const recordDropdownChoice = choice => update(value => {
    value.counts.dropdownChanges = Math.min(maxCount, value.counts.dropdownChanges + 1)
    value.flags.dropdownSelectionKnown = true
    value.flags.dropdownGreenSelected = choice === 'green'
  })
  const recordTags = choices => update(value => {
    value.counts.tagChanges = Math.min(maxCount, value.counts.tagChanges + 1)
    value.flags.tagSelectionKnown = Array.isArray(choices)
    value.flags.tagHasRed = Array.isArray(choices) && choices.includes('red')
    value.flags.tagHasBlue = Array.isArray(choices) && choices.includes('blue')
  })
  const colorChoices = [
    ['blue', 'Blue'],
    ['green', 'Green'],
    ['red', 'Red'],
  ]
  const tagChoices = [
    ['red', 'Red'],
    ['blue', 'Blue'],
    ['green', 'Green'],
  ]
  const actions = [
    React.createElement(Action, { key: 'toast', title: 'Show Session Toast', onAction: showSessionToast }),
    React.createElement(Action, { key: 'confirm', title: 'Open Session Confirmation', onAction: showSessionConfirmation }),
    React.createElement(Action.PickDate, { key: 'pick-date', title: 'Pick Action Date', onChange: recordActionDate }),
    React.createElement(Action.SubmitForm, {
      key: 'submit',
      title: 'Submit Form Date',
      onSubmit: () => increment('formDateSubmissions'),
    }),
    React.createElement(Action, {
      key: 'search',
      title: 'Record Search Choice',
      onAction: () => increment('searchChoices'),
    }),
  ]
  const dateKind = (known, fullDay) => known ? fullDay ? 'All Day' : 'Date and Time' : 'Not Recorded'
  return React.createElement(Form, {
    actions: React.createElement(ActionPanel, null, ...actions),
  },
    React.createElement(Form.DatePicker, {
      id: 'sessionDate',
      title: 'Form Date',
      type: Form.DatePicker.Type.DateTime,
      defaultValue: initialDate,
      onChange: recordFormDate,
    }),
    React.createElement(Form.Dropdown, {
      id: 'sessionColor',
      title: 'Color',
      defaultValue: 'blue',
      filtering: { keepSectionOrder: true },
      onSearchTextChange: recordDropdownSearch,
      onChange: recordDropdownChoice,
    },
      React.createElement(Form.Dropdown.Section, { title: 'Colors' },
        ...colorChoices.map(([value, title]) => React.createElement(Form.Dropdown.Item, { key: value, value, title })))),
    React.createElement(Form.TagPicker, {
      id: 'sessionTags',
      title: 'Tags',
      defaultValue: ['red'],
      onChange: recordTags,
    },
      ...tagChoices.map(([value, title]) => React.createElement(Form.TagPicker.Item, { key: value, value, title }))),
    React.createElement(Form.Description, { title: 'Callback Results', text:
      `Toast API Returned ${visible.counts.toastCallsReturned} · Confirmation ${visible.counts.confirmationResponses} · Form Submitted ${visible.counts.formDateSubmissions} · Search ${visible.counts.searchChoices}` }),
    React.createElement(Form.Description, { title: 'Progress Session', text: visible.sessionId }),
    React.createElement(Form.Description, {
      title: 'Toast Callbacks',
      text: `Primary ${visible.counts.toastPrimary} · Secondary ${visible.counts.toastSecondary} · Requests ${visible.counts.toastRequests}`,
    }),
    React.createElement(Form.Description, {
      title: 'Confirmation Callbacks',
      text: `Requests ${visible.counts.confirmationRequests} · Responses ${visible.counts.confirmationResponses} · Confirmed ${visible.counts.confirmationConfirmed} · Dismissed ${visible.counts.confirmationDismissed}`,
    }),
    React.createElement(Form.Description, {
      title: 'Date Callbacks',
      text: `Form ${visible.counts.formDateChanges} (${dateKind(visible.flags.formDateKindKnown, visible.flags.formDateFullDay)}) · Action ${visible.counts.actionDateChanges} (${dateKind(visible.flags.actionDateKindKnown, visible.flags.actionDateFullDay)})`,
    }),
    React.createElement(Form.Description, {
      title: 'Search Results',
      text: `Search Choice ${visible.counts.searchChoices}`,
    }),
    React.createElement(Form.Description, {
      title: 'Dropdown Results',
      text: `Searches ${visible.counts.dropdownSearches} · Green Search ${visible.flags.dropdownGreenSearchSeen ? 'Yes' : 'No'} · Green Selected ${visible.flags.dropdownSelectionKnown ? visible.flags.dropdownGreenSelected ? 'Yes' : 'No' : 'Not Recorded'}`,
    }),
    React.createElement(Form.Description, {
      title: 'Tag Results',
      text: `Changes ${visible.counts.tagChanges} · Red ${visible.flags.tagSelectionKnown ? visible.flags.tagHasRed ? 'Present' : 'Removed' : 'Not Recorded'} · Blue ${visible.flags.tagSelectionKnown ? visible.flags.tagHasBlue ? 'Present' : 'Absent' : 'Not Recorded'}`,
    }),
  )
}

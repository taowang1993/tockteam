import { createHash } from 'node:crypto'
import { UserRaycastFiles, userRaycastFileMode } from '/Users/taowang/projects/tockteam/src/user-raycast-file-modes.ts'

const EXECUTABLE_DOMAIN = Buffer.from('tockteam-executable-files-v1\0', 'utf8')
const LARGE_COMMAND_BYTES = 16 * 1024 * 1024 - 65_536

export function frameFiles(files) {
  const executable = [...files.keys()].some(path => userRaycastFileMode(files, path) === 0o700)
  const spans = []
  if (executable) spans.push(EXECUTABLE_DOMAIN)

  const ordered = [...files].sort(([left], [right]) => left.localeCompare(right, 'en'))
  for (const [path, bytes] of ordered) {
    if (executable) spans.push(Buffer.from(userRaycastFileMode(files, path) === 0o700 ? 'x' : '-', 'utf8'))
    spans.push(Buffer.from(`${Buffer.byteLength(path)}:${path}:${bytes.length}:`, 'utf8'), bytes)
  }
  return spans
}

export function nodeDigest(spans) {
  const hash = createHash('sha256')
  for (const span of spans) hash.update(span)
  return hash.digest('hex')
}

function userFiles(entries) {
  const files = new UserRaycastFiles()
  for (const [path, bytes, executable = false] of entries) files.set(path, bytes, executable)
  return files
}

export function makeSmallCases() {
  const basicEntries = [
    ['z.txt', Buffer.from('z')],
    ['a.txt', Buffer.from('alpha')],
    ['nested/β.bin', Buffer.from([0, 255, 1, 128])],
  ]
  const reversedEntries = [...basicEntries].reverse()
  const cases = [
    { name: 'empty', files: userFiles([]) },
    { name: 'empty-file', files: userFiles([['empty', Buffer.alloc(0)]]) },
    { name: 'unicode-path-binary', files: userFiles([['目录/雪.bin', Buffer.from([0, 255, 128, 1])]]) },
    { name: 'non-executable-normal', files: userFiles([['command.js', Buffer.from('module.exports = 1')], ['package.json', Buffer.from('{}')]]) },
    { name: 'executable-mixed-modes', files: userFiles([['run.sh', Buffer.from('#!/bin/sh\n'), true], ['data.bin', Buffer.from([4, 5, 6])]]) },
    { name: 'insertion-order-forward', files: userFiles(basicEntries) },
    { name: 'insertion-order-reversed', files: userFiles(reversedEntries) },
    { name: '128-file-edge', files: userFiles(Array.from({ length: 128 }, (_, index) => [`edge/${String(index).padStart(3, '0')}.dat`, Buffer.from([index & 255, (index >> 1) & 255])])) },
  ]
  return cases.map(testCase => ({ ...testCase, spans: frameFiles(testCase.files) }))
}

export function makeDistinctWorkload() {
  const jobCount = 8
  const filesPerJob = 128
  const jobs = []
  let aggregateFileBytes = 0
  let aggregateSpanBytes = 0
  const perJob = []

  for (let index = 0; index < jobCount; index += 1) {
    const executable = index % 2 === 1
    const entries = [
      ['package.json', Buffer.from(`{"syntheticJob":${index}}`, 'utf8')],
      ['command.js', Buffer.alloc(LARGE_COMMAND_BYTES, index + 1), executable],
    ]
    for (let fileIndex = 0; fileIndex < filesPerJob - 2; fileIndex += 1) {
      const metadata = Buffer.from(`job=${index};file=${fileIndex}`, 'utf8')
      entries.push([`metadata/${String(fileIndex).padStart(3, '0')}.txt`, metadata])
    }
    const files = userFiles(entries)
    const spans = frameFiles(files)
    const fileBytes = [...files.values()].reduce((total, bytes) => total + bytes.length, 0)
    const spanBytes = spans.reduce((total, span) => total + span.length, 0)
    const payload = files.get('command.js')
    jobs.push({ index, files, spans, payload })
    aggregateFileBytes += fileBytes
    aggregateSpanBytes += spanBytes
    perJob.push({ index, fileCount: files.size, fileBytes, spanBytes, spanCount: spans.length })
  }

  return {
    jobs,
    summary: {
      jobCount,
      fileCountPerJob: filesPerJob,
      totalFileCount: jobCount * filesPerJob,
      aggregateFileBytes,
      aggregateSpanBytes,
      perJob,
      framingScope: 'digestFiles ordered bytes including executable domain, per-file markers, UTF-8 path framing, and original file bytes',
    },
  }
}

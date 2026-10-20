import { execFile as execFileCallback } from 'node:child_process'
import { promisify } from 'node:util'

const execFile = promisify(execFileCallback)
const censusArgs = ['-axo', 'pid=,ppid=,pgid=,lstart=,command=']

export function parseGraphReviewProcessSnapshot(output) {
  const rows = output.split(/\r?\n/u).flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    return match ? [{
      pid: Number(match[1]),
      ppid: Number(match[2]),
      pgid: Number(match[3]),
      startedAt: match[4],
      command: match[5],
    }] : []
  })
  if (rows.length === 0) throw new Error('Could not parse a Graph Review process snapshot')
  return rows
}

export async function readGraphReviewProcessSnapshot(execute = execFile) {
  const { stdout } = await execute('/bin/ps', censusArgs, { encoding: 'utf8', timeout: 5000 })
  return parseGraphReviewProcessSnapshot(stdout)
}

export function graphReviewProcessIdentity(row) {
  return `${row.pid}:${row.pgid}:${row.startedAt}`
}

export function selectObservedGraphReviewProcesses(observedRows, currentRows) {
  const observedIdentities = new Set(observedRows.map(graphReviewProcessIdentity))
  return currentRows.filter(row => observedIdentities.has(graphReviewProcessIdentity(row)))
}

export function signalObservedGraphReviewProcesses(observedRows, currentRows, signal) {
  const selected = selectObservedGraphReviewProcesses(observedRows, currentRows)
  for (const row of selected) signal(row.pid, 'SIGTERM')
  return selected
}

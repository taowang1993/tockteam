import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

function fail(message) {
  throw new Error(`Invalid installed-evidence baseline run: ${message}`)
}

export function validateInstalledBaselineRun(metadata, expectedWorkflowId) {
  if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) fail('metadata must be an object')
  const fields = Object.keys(metadata).sort()
  if (fields.join(',') !== 'conclusion,event,workflowDatabaseId') fail('metadata fields do not match the requested run identity fields')
  if (typeof metadata.conclusion !== 'string') fail('conclusion must be a string')
  if (typeof metadata.event !== 'string') fail('event must be a string')
  if (!Number.isSafeInteger(metadata.workflowDatabaseId) || metadata.workflowDatabaseId <= 0) fail('workflowDatabaseId must be a positive safe integer')

  const expectedId = typeof expectedWorkflowId === 'string' && /^\d+$/u.test(expectedWorkflowId)
    ? Number(expectedWorkflowId)
    : expectedWorkflowId
  if (!Number.isSafeInteger(expectedId) || expectedId <= 0) fail('expected workflow ID must be a positive safe integer')
  if (metadata.conclusion !== 'success') fail('workflow run did not succeed')
  if (metadata.event !== 'workflow_dispatch') fail('run was not started by workflow_dispatch')
  if (metadata.workflowDatabaseId !== expectedId) fail('run belongs to a different workflow')
  return true
}

export async function checkInstalledBaselineRun(metadataPath, expectedWorkflowId) {
  if (typeof metadataPath !== 'string' || metadataPath.length === 0) fail('metadata path is required')
  let metadata
  try {
    metadata = JSON.parse(await readFile(metadataPath, 'utf8'))
  } catch (error) {
    fail(`metadata could not be read or parsed (${String(error)})`)
  }
  return validateInstalledBaselineRun(metadata, expectedWorkflowId)
}

async function main(args) {
  if (args.length !== 2) fail('usage: check-installed-baseline-run.mjs <run-metadata.json> <workflow-id>')
  await checkInstalledBaselineRun(args[0], args[1])
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(`${String(error)}\n`)
    process.exitCode = 1
  })
}

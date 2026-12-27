import { isAbsolute } from 'node:path'

// The kernel splits a #! interpreter path at spaces, including the space in TockTeam Desktop.app.
// sh runs ':' and replaces itself with Node. JavaScript sees a string and a line comment.
export function nodeFixtureHeader(executable = process.execPath): string {
  if (!isAbsolute(executable) || /[\0\r\n\u2028\u2029]/u.test(executable)) throw new Error('Invalid Node fixture path')
  const quoted = executable.replaceAll("'", "'\\''")
  return `#!/bin/sh
':' //; exec '${quoted}' -- "$0" "$@"`
}

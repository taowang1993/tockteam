import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'

/** A content seal that survives copying while binding every path, mode, link and file byte. */
export function fingerprintMacBundle(app) {
  // Installer pending/backup directories contain the same bundle before promotion.
  assert.ok(isAbsolute(app) && resolve(app) === app, 'Require a canonical absolute bundle directory')
  const root = lstatSync(app)
  assert.ok(root.isDirectory() && !root.isSymbolicLink() && root.uid === process.getuid(), 'Require an owned app directory')
  assert.equal(realpathSync(app), app, 'App directory must not traverse links')
  const digest = createHash('sha256'), result = { files: 0, directories: 0, symlinks: 0, bytes: 0 }
  const visit = path => {
    const absolute = join(app, path), stat = lstatSync(absolute), mode = stat.mode & 0o777
    let entry
    if (stat.isSymbolicLink()) {
      const target = realpathSync(absolute), rel = relative(app, target)
      assert.ok(rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel), 'App link escapes the bundle')
      entry = [path, 'symlink', mode, readlinkSync(absolute)]; result.symlinks++
    } else if (stat.isDirectory()) {
      entry = [path, 'directory', mode]; result.directories++
    } else {
      assert.ok(stat.isFile(), 'App bundle contains a special file')
      const bytes = readFileSync(absolute)
      entry = [path, 'file', mode, bytes.length, createHash('sha256').update(bytes).digest('hex')]
      result.files++; result.bytes += bytes.length
    }
    digest.update(JSON.stringify(entry) + '\n')
    if (stat.isDirectory()) for (const name of readdirSync(absolute).sort()) visit(join(path, name))
  }
  visit('')
  return { schemaVersion: 1, sha256: digest.digest('hex'), ...result }
}

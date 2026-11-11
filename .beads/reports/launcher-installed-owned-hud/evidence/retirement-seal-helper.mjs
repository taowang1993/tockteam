import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'

export function sealRetiredProfile(root) {
  assert.equal(fs.realpathSync(root), root)
  const digest = createHash('sha256')
  let entries = 0
  function visit(relative) {
    const path = join(root, relative)
    const stat = fs.lstatSync(path, { bigint: true })
    assert.equal(stat.uid, BigInt(process.getuid()), path)
    const entry = [relative, Number(stat.mode) & 0o777]
    if (stat.isSymbolicLink()) {
      entry.push('link', fs.readlinkSync(path))
    } else if (stat.isDirectory()) {
      entry.push('directory')
    } else {
      assert.ok(stat.isFile(), path)
      entry.push('file', fingerprintMacBundleFile(path))
    }
    digest.update(JSON.stringify(entry) + '\n')
    entries++
    if (stat.isDirectory()) for (const name of fs.readdirSync(path).sort()) visit(join(relative, name))
    const after = fs.lstatSync(path, { bigint: true })
    assert.deepEqual([after.dev, after.ino, after.mode, after.size, after.mtimeNs, after.ctimeNs],
      [stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeNs, stat.ctimeNs], path)
  }
  visit('')
  return { entries, sha256: digest.digest('hex') }
}

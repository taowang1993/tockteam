import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash,hash} from 'node:crypto'
import {lstatSync,readFileSync,readlinkSync,realpathSync} from 'node:fs'
import {join} from 'node:path'

export const target = "29422c838435575bbc2dabfad1957a5f5e38bcc4"
export const source = "/private/var/tmp/tockteam-submenu-package.noindex-oNWQCSTQ/source"
export const node = "/private/var/tmp/tockteam-submenu-package.noindex-oNWQCSTQ/package/TockTeam Desktop.app/Contents/Resources/node-runtime/bin/node"
export const repository = "/Users/taowang/projects/tockteam"
export const packageReceipt = "/private/var/tmp/tockteam-submenu-package.noindex-oNWQCSTQ/package/signed-package.json"
export const sha = value => hash('sha256', value)
export function readPinned(path, digest) {
  assert.equal(realpathSync(path), path)
  assert.ok(lstatSync(path).isFile(), path)
  const bytes = readFileSync(path)
  assert.equal(sha(bytes), digest, path)
  return bytes
}
export function verifyArchive(scopes) {
  assert.equal(process.platform, 'darwin')
  assert.equal(process.arch, 'arm64')
  assert.equal(process.env.HOME, '/Users/taowang')
  assert.equal(realpathSync(process.execPath), node)
  readPinned(node, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
  const inventory = JSON.parse(readPinned("/private/var/tmp/tockteam-submenu-package.noindex-oNWQCSTQ/accepted-build.json", "7fc79fec09f770f5115d7e9dc8fc4cd903c03030ca0ce6485f317ba993df10a7"))
  assert.equal(inventory.candidate, target)
  assert.equal(inventory.sourceRoot, source)
  assert.equal(inventory.identicalOutputs, true)
  const list = execFileSync('/usr/bin/git',['ls-tree','-r','-z',target,'--',...scopes],
    {cwd:repository,encoding:'utf8',maxBuffer:8*1024*1024})
  const rows = list.split('\0').filter(Boolean)
  assert.ok(rows.length > 1)
  for (const row of rows) {
    const match = /^(\d+) blob ([a-f0-9]{40})\t(.+)$/u.exec(row)
    assert.ok(match, row)
    const [, mode, blob, relative] = match
    const path = join(source, relative)
    const entry = lstatSync(path)
    assert.ok(mode === '120000' ? entry.isSymbolicLink() : entry.isFile(), relative)
    const data = mode === '120000' ? readlinkSync(path,{encoding:'buffer'}) : readFileSync(path)
    const digest = createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
    assert.equal(digest, blob, relative)
  }
  return { count: rows.length, treeListingSha256: sha(list) }
}

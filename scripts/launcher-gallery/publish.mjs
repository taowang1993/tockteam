import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { lstat, mkdir, readFile, rename, rmdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { digest, gallery } from './build.mjs'

async function existing(path) {
  const stat = await lstat(path).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!stat) return
  assert.ok(stat.isFile(), 'Expected an ordinary file at ' + path)
  return digest(await readFile(path))
}

// Screenshots are immutable. Make the new page visible only after every reference resolves.
export async function publish({ output, html, files }, prior, destination = gallery) {
  const page = join(destination, 'tocklauncher.html')
  const pending = join(destination, '.gallery-' + randomBytes(8).toString('hex') + '.html')
  const created = new Map(), directories = []
  const unchanged = async () => assert.equal(await existing(page), prior, 'Gallery changed during capture')
  const write = async (path, bytes) => {
    await writeFile(path, bytes, { flag: 'wx' })
    created.set(path, digest(bytes))
  }
  await unchanged()
  assert.ok((await lstat(join(destination, 'screenshots'))).isDirectory())
  try {
    const missing = []
    for (const [path, hash] of files) {
      assert.match(path, /^screenshots\/(?:(?:current|mac)\/)?[a-z0-9-]+\.png$/u)
      const dest = join(destination, path)
      const found = await existing(dest)
      if (found) assert.equal(found, hash, 'Screenshot conflict at ' + path)
      else {
        assert.ok(path.startsWith('screenshots/mac/') || path.endsWith('-' + hash.slice(0,16) + '.png'), 'Missing archive ' + path)
        missing.push([path, hash])
      }
    }
    for (const dir of new Set(missing.map(([path]) => dirname(join(destination, path))))) {
      try {
        await mkdir(dir)
        directories.push(dir)
      } catch (error) {
        if (error.code !== 'EEXIST' || !(await lstat(dir)).isDirectory()) throw error
      }
    }
    for (const [path, hash] of missing) {
      const bytes = await readFile(join(output, path))
      assert.equal(digest(bytes), hash, 'Capture changed after review')
      await write(join(destination, path), bytes)
    }
    await write(pending, html)
    for (const [path, hash] of created) assert.equal(await existing(path), hash, 'Write verification failed')
    await unchanged()
    await rename(pending, page)
  } catch (error) {
    for (const [path, hash] of created) if (await existing(path) === hash) await unlink(path)
    for (const dir of directories) await rmdir(dir).catch(e => { if (e.code !== 'ENOTEMPTY') throw e })
    throw error
  }
}

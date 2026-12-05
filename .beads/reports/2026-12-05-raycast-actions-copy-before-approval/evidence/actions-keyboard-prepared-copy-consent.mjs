
import assert from 'node:assert/strict'
import { hash, randomBytes } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function reserveActionsKeyboardConsent(directory, { receiptSha256, configSha256, stageSha256, nonce = randomBytes(16).toString('hex') }) {
  const root=lstatSync(directory)
  assert.ok(root.isDirectory()&&!root.isSymbolicLink()&&root.uid===process.getuid()&&(root.mode&0o077)===0)
  assert.equal(realpathSync(directory),directory)
  for(const digest of [receiptSha256,configSha256,stageSha256])assert.match(digest,/^[\da-f]{64}$/u)
  assert.match(nonce,/^[\da-f]{32}$/u)
  const evidence={receiptSha256,configSha256,stageSha256,challengeSha256:hash('sha256',nonce)}
  const path=join(directory,'approval-'+receiptSha256+'.claimed.json')
  try{writeFileSync(path,JSON.stringify(evidence)+'\n',{mode:0o600,flag:'wx',flush:true})}
  catch(error){
    if(error.code==='EEXIST')throw Error('This receipt already admitted an Actions keyboard challenge')
    throw error
  }
  return {nonce,path,evidence}
}

export function verifyActionsKeyboardConsent(reserved, consent) {
  const saved=lstatSync(reserved.path)
  assert.ok(saved.isFile()&&!saved.isSymbolicLink()&&saved.uid===process.getuid()&&saved.nlink===1&&(saved.mode&0o777)===0o600)
  assert.equal(realpathSync(reserved.path),reserved.path)
  assert.deepEqual(JSON.parse(readFileSync(reserved.path,'utf8')),reserved.evidence)
  assert.deepEqual([consent?.approved,consent?.challengeSha256],[true,reserved.evidence.challengeSha256],
    'The accepted consent is for a different Actions keyboard challenge')
  return true
}

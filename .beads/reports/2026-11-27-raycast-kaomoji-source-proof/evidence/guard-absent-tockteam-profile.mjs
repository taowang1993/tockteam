import assert from 'node:assert/strict'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {homedir} from 'node:os'
import {join,resolve,sep} from 'node:path'

const userData = join(homedir(),'Library/Application Support/TockTeam')
assert.equal(typeof fs.lstatSync(userData,{throwIfNoEntry:false}),'undefined','Real TockTeam profile must be absent at startup')
const readdirSync=fs.readdirSync
fs.readdirSync=function(path,...options){
  if(typeof path==='string'){
    const directory=resolve(path)
    assert.ok(directory!==userData&&!directory.startsWith(userData+sep),'Real TockTeam data appeared during the private Kaomoji check')
  }
  return readdirSync.call(this,path,...options)
}
syncBuiltinESMExports()

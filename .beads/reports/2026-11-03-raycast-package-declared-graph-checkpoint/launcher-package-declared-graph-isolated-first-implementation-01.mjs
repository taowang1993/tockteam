import assert from 'node:assert/strict'

// Initial isolated-seed slice only. Dependency walking and a filesystem adapter
// are not implemented; no package or execution admission is granted here.
export function collectDeclaredSiblingGraph(ports, options) {
 assert.equal(options.roots.length,1,'Only one isolated seed is implemented')
 const path=options.roots[0]
 assert.ok(path.startsWith(options.rootPrefix+'/'),'Seed is outside the selected prefix')
 const node=ports.readNode(path)
 assert.equal(node.path,path)
 for(const kind of ['dependencies','optionalDependencies','peerDependencies'])assert.equal(Object.keys(node.declarations[kind]??{}).length,0,'Dependency traversal is not implemented')
 const sourceSeal=ports.finish()
 assert.equal(sourceSeal.complete,true,'Source postread is incomplete')
 return {nodes:[node],edges:[],sourceSeal,traversalComplete:true,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false}
}

// Plain saved-metadata fixture. No filesystem or process operations.
export function selectorFixture() {
 const rootId=ino=>['1',String(ino),'501','16877','96','1000000000','1000000000'];
 const manifestId=ino=>['1',String(ino),'501','33188','100','1000000000','1000000000'];
 return {
  dependencies:[['leaf','1.0.0'],['@scope/pkg','2.0.0']],
  seeds:[[0,'leaf','1.0.0','leaf@1.0.0','leaf@1.0.0'],[1,'@scope/pkg','2.0.0','@scope/pkg@2.0.0','@scope/pkg@2.0.0(peer@9.0.0)']],
  selectedRoots:[
   [12,'opaque-peer-context/node_modules/@scope/pkg','@scope/pkg','2.0.0',9,null,2,4,rootId(20),100,'b'.repeat(64),manifestId(21)],
   [7,'leaf@1.0.0/node_modules/leaf','leaf','1.0.0',3,16,1,6,rootId(10),100,'a'.repeat(64),manifestId(11)]
  ],
  seedRootMappings:[[1,'@scope/pkg@2.0.0(peer@9.0.0)',12,9],[0,'leaf@1.0.0',7,3]],
  unresolvedDeclarations:[{
   edgeIndex:279,parentBuilderIndex:110,parentUnionIndex:183,
   parent:'/saved/node_modules/.pnpm/tool@1.0.0/node_modules/tool',
   dependency:'@electron/windows-sign',declarations:[{kind:'optionalDependencies',specifier:'^1.1.2'}],
   alias:{path:'/saved/node_modules/.pnpm/tool@1.0.0/node_modules/@electron/windows-sign',absent:true}
  }]
 };
}

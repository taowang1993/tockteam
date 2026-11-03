// Pure path skeleton only. These descriptors are not authenticated source rows.
const prefix='node_modules/.pnpm/';
const order=(a,b)=>a.destination<b.destination?-1:a.destination>b.destination?1:0;
const provenance=rows=>rows.map(row=>[...row]);

export function createPrivateNodeModulesLayoutSkeleton({roots,aliases}) {
 const mounts=roots.map(row=>({index:row.index,name:row.name,version:row.version,destination:prefix+row.relativeRoot,provenance:provenance(row.provenance)})).sort(order);
 const byIndex=new Map(mounts.map(row=>[row.index,row]));
 const links=aliases.filter(row=>row.status==='present').map(row=>({id:row.id,destination:prefix+row.relativeAliasPath,literalTarget:row.literalTarget,targetDestination:byIndex.get(row.targetIndex).destination,provenance:provenance(row.provenance)})).sort(order);
 const unresolvedAliases=aliases.filter(row=>row.status==='missing').map(row=>({id:row.id,dependency:row.dependency,destination:prefix+row.relativeAliasPath,literalTarget:null,provenance:provenance(row.provenance)})).sort(order);
 const paths=new Set();
 for(const row of [...mounts,...links,...unresolvedAliases]) {
  const parts=row.destination.split('/');
  for(let n=1;n<=parts.length;n++)paths.add(parts.slice(0,n).join('/'));
 }
 return {schema:'private-node-modules-layout-skeleton/v1',mounts,links,unresolvedAliases,structuralPaths:[...paths].sort(),flags:{authenticatedInventory:false,sourceIdentitiesAssigned:false,copyEligible:false,actualPackageOwnerGo:false,wholeGoalComplete:false},counts:{roots:mounts.length,presentAliases:links.length,unresolvedAliases:unresolvedAliases.length,sharedRoots:roots.filter(row=>row.provenance.length>1).length,sharedAliases:aliases.filter(row=>row.provenance.length>1).length}};
}

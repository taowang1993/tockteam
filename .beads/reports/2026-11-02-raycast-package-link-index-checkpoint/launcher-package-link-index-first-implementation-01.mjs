export function createCompactLinkIndex() {
 let failed=false,failure
 const guarded=operation=>(...args)=>{
  if(failed)throw failure
  try{return operation(...args)}catch(error){failed=true;failure=error;throw error}
 }
 return Object.freeze({
  add:guarded(()=>{}),
  lookup:guarded(()=>{throw new Error('Link index is not sealed')}),
  seal:guarded(()=>{})
 })
}

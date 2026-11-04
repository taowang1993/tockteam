// Inert placeholder for the bounded textual candidate collector.
export function createPackagingHeaderCollector(){
 return {push(){},finish(){return{headers:[],omittedHeaderCandidatesDueToRowLimit:0,retainedHeaderUtf8BytesIncludingNames:0};}};
}

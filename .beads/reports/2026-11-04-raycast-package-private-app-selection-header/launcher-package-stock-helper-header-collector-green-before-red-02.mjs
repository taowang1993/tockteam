// Textual candidates only: this is not a JavaScript parser or export inventory.
// Inputs are bounded decoded UTF-8 strings; no source I/O or execution occurs.
const LIMITS=Object.freeze({maxSourceUtf8Bytes:69722,maxChunkUtf8Bytes:8195,maxLineUtf8Bytes:4096,maxHeaderUtf8Bytes:4096,maxHeaderRows:64,maxLongLineDetails:32,maxMetadataUtf8Bytes:49152});
const fail=message=>{throw new Error('Invalid header inventory: '+message);};
function candidate(prefix){
 let match=/^(export\s+)?(async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(prefix);
 if(match)return{kind:'function-prefix',name:match[3],snippet:match[0],prefixMayContinue:false};
 match=/^(export\s+)?(const|let|var|class)\s+([A-Za-z_$][\w$]*)/.exec(prefix);
 if(match)return{kind:match[2]+'-prefix',name:match[3],snippet:match[0],prefixMayContinue:false};
 if(/^import(?:\s|[{*'"])/.test(prefix)){const stop=prefix.indexOf(';');return{kind:'import-line-prefix',name:null,snippet:stop<0?prefix:prefix.slice(0,stop+1),prefixMayContinue:false};}
 if(/^export\s*\{/.test(prefix)){const stop=prefix.indexOf(';');return{kind:'export-list-line-prefix',name:null,snippet:stop<0?prefix:prefix.slice(0,stop+1),prefixMayContinue:false};}
 if(/^export\s+default\b/.test(prefix))return{kind:'default-export-prefix',name:'default',snippet:/^export\s+default/.exec(prefix)[0],prefixMayContinue:false};
 return null;
}
export function createPackagingHeaderCollector(){
 const headers=[],longLineDetails=[];let finished=false,decodedBytes=0,retainedBytes=0,rowOmitted=0,textOmitted=0,discardedLines=0,lineNumber=1,lineStart=0,lineBytes=0,linePrefix='',prefixBytes=0,lineTooLong=false,lastCharacter='',totalLines=0,longLineCount=0;
 function finishLine(endByte,lineEnding){
  totalLines++;
  if(lineTooLong||lineBytes>LIMITS.maxLineUtf8Bytes){longLineCount++;if(longLineDetails.length<LIMITS.maxLongLineDetails)longLineDetails.push({lineNumber,lineStartByte:lineStart,lineEndByteExclusive:endByte,utf8Bytes:lineBytes});}
  const prefix=linePrefix.endsWith('\r')?linePrefix.slice(0,-1):linePrefix,item=candidate(prefix);
  if(item){
   const added=Buffer.byteLength(item.snippet)+Buffer.byteLength(item.name??'');
   if(headers.length>=LIMITS.maxHeaderRows)rowOmitted++;
   else if(retainedBytes+added>LIMITS.maxHeaderUtf8Bytes)textOmitted++;
   else{headers.push({lineNumber,lineStartByte:lineStart,lineEndByteExclusive:endByte,lineEnding,headerStartByte:lineStart,headerEndByteExclusive:lineStart+Buffer.byteLength(item.snippet),...item,sourceLineTruncated:lineTooLong||lineBytes>LIMITS.maxLineUtf8Bytes,semanticTopLevelEstablished:false,syntaxCompletionEstablished:false});retainedBytes+=added;}
  }else discardedLines++;
  lineNumber++;lineStart=endByte;lineBytes=0;linePrefix='';prefixBytes=0;lineTooLong=false;lastCharacter='';
 }
 return Object.freeze({
  push(text){
   if(finished)fail('collector already finished');
   if(typeof text!=='string')fail('expected decoded text');
   const bytes=Buffer.byteLength(text);if(bytes>LIMITS.maxChunkUtf8Bytes||decodedBytes+bytes>LIMITS.maxSourceUtf8Bytes)fail('decoded byte bound exceeded');
   if(Buffer.from(text).toString('utf8')!==text)fail('unpaired surrogate is not decoded UTF-8');
   for(const character of text){
    const count=Buffer.byteLength(character);decodedBytes+=count;lineBytes+=count;
    if(character==='\n'){finishLine(decodedBytes,lastCharacter==='\r'?'CRLF':'LF');continue;}
    if(!lineTooLong&&prefixBytes+count<=LIMITS.maxLineUtf8Bytes){linePrefix+=character;prefixBytes+=count;}else lineTooLong=true;
    lastCharacter=character;
   }
  },
  finish(){
   if(finished)fail('collector already finished');finished=true;if(lineBytes>0)finishLine(decodedBytes,'EOF');
   const names=new Map(),groups=[];
   headers.forEach((row,index)=>{if(row.name!==null){const found=names.get(row.name)??[];found.push(index);names.set(row.name,found);}});
   for(const indices of names.values())if(indices.length>1)groups.push(indices);
   if(groups.length>32||groups.reduce((n,row)=>n+row.length,0)>64)fail('duplicate metadata bound exceeded');
   const result={schema:'packaging-header-candidates/v1',headers,decodedUtf8Bytes:decodedBytes,retainedHeaderUtf8BytesIncludingNames:retainedBytes,totalLines,longLineCount,longLineDetails,longLineDetailsTruncated:longLineCount>longLineDetails.length,omittedHeaderCandidatesDueToRowLimit:rowOmitted,omittedHeaderCandidatesDueToTextBudget:textOmitted,nonCandidateLinesDiscarded:discardedLines,duplicateNamedDeclarationGroups:groups,duplicateClaimCoversNamedDeclarationsOnly:true,importExportDuplicateCandidatesAssessed:false,candidateInventoryNotAst:true,allImportsOrExportsFound:false,contractCompletenessEstablished:false,functionBodiesPersisted:false,limits:LIMITS,noTotalHeapBoundClaim:true};
   if(Buffer.byteLength(JSON.stringify(result,null,2))>LIMITS.maxMetadataUtf8Bytes)fail('serialized metadata bound exceeded');
   return result;
  }
 });
}

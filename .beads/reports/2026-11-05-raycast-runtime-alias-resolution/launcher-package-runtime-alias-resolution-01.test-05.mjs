import test from "node:test";
import assert from "node:assert/strict";
import { createRuntimeAliasResolver } from "./launcher-package-runtime-alias-resolution-01.mjs";

const roots = ["", "dsh-runtime", "node-runtime"];

function makeResolver({ directories = roots, aliases = [], limits } = {}) {
  const resolver = createRuntimeAliasResolver({
    expected: { directories: directories.length, aliases: aliases.length },
    ...(limits === undefined ? {} : { limits }),
  });
  assert.ok(resolver !== null && typeof resolver === "object", "constructor must return a resolver object");
  for (const directory of directories) resolver.addDirectory(directory);
  for (const [path, target] of aliases) resolver.addAlias(path, target);
  resolver.seal();
  return resolver;
}

function checkedRecord(record) {
  assert.equal(Object.isFrozen(record),true);
  assert.deepEqual(Object.keys(record).sort(),['path','literalTarget','resolvedPath','kind','reason','expansions','steps','metadataCandidateOnly','copyEligible'].sort());
  assert.equal(record.metadataCandidateOnly,true);
  assert.equal(record.copyEligible,false);
  assert.ok(Buffer.byteLength(JSON.stringify(record)+'\n')<=4096);
  if(record.resolvedPath!==null)assert.ok(Buffer.byteLength(record.resolvedPath)<=335);
  return record;
}

function drain(resolver) {
  const records = [];
  for (;;) {
    const record = resolver.next();
    if (record === null) break;
    records.push(checkedRecord(record));
  }
  return { records, summary: resolver.finish() };
}

function expectUnresolved(record, reason) {
  assert.equal(record.kind, "unresolved");
  assert.equal(record.reason, reason);
  assert.equal(record.copyEligible, false);
}

test("resolves chained file candidates and directories into frozen detached records and summary", () => {
  const directories = [...roots, "node-runtime/lib"];
  const aliases = [
    ["dsh-runtime/entry", "lib/tool"],
    ["dsh-runtime/lib", "../node-runtime/lib"],
    ["node-runtime/home", "lib"],
  ];
  const resolver = makeResolver({ directories, aliases });
  const first = checkedRecord(resolver.next());
  assert.deepEqual(
    { path: first.path, literalTarget: first.literalTarget, resolvedPath: first.resolvedPath, kind: first.kind, reason: first.reason },
    { path: "dsh-runtime/entry", literalTarget: "lib/tool", resolvedPath: "node-runtime/lib/tool", kind: "file-candidate", reason: null },
  );
  assert.equal(first.metadataCandidateOnly, true);
  assert.equal(first.copyEligible, false);
  assert.deepEqual(Object.keys(first).sort(), ["path","literalTarget","resolvedPath","kind","reason","expansions","steps","metadataCandidateOnly","copyEligible"].sort());
  assert.ok(Buffer.byteLength(JSON.stringify(first)) <= 4096);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(checkedRecord(resolver.next()).resolvedPath, "node-runtime/lib");
  const last = checkedRecord(resolver.next());
  assert.equal(last.path, "node-runtime/home");
  assert.equal(last.kind, "directory");
  assert.equal(Object.isFrozen(last), true);
  assert.equal(resolver.next(), null);
  const summary = resolver.finish();
  assert.equal(Object.isFrozen(summary), true);
  assert.equal(summary.schema, "runtime-alias-resolution-summary/v1");
  assert.equal(summary.directories, directories.length);
  assert.equal(summary.aliases, aliases.length);
  assert.equal(summary.resolvedDirectories, 2);
  assert.equal(summary.fileCandidates, 1);
  assert.equal(summary.unresolved, 0);
  assert.equal(summary.emitted, aliases.length);
  assert.equal(summary.metadataCandidateOnly, true);
  assert.equal(summary.allAliasTargetMembershipVerified, false);
  assert.equal(summary.copyEligible, false);
});

test("applies POSIX symlink-before-dotdot and permits finite repeated alias use", () => {
  const directories = [...roots, "dsh-runtime/tool", "node-runtime/lib", "node-runtime/bin"];
  const aliases = [
    ["dsh-runtime/link", "../node-runtime/lib"],
    ["dsh-runtime/back", "link/../bin"],
    ["dsh-runtime/dot", "."],
    ["dsh-runtime/repeat", "dot/dot/tool"],
  ];
  const { records, summary } = drain(makeResolver({ directories, aliases }));
  assert.deepEqual(records.map(({ resolvedPath, kind, reason }) => ({ resolvedPath, kind, reason })), [
    { resolvedPath: "node-runtime/lib", kind: "directory", reason: null },
    { resolvedPath: "node-runtime/bin", kind: "directory", reason: null },
    { resolvedPath: "dsh-runtime", kind: "directory", reason: null },
    { resolvedPath: "dsh-runtime/tool", kind: "directory", reason: null },
  ]);
  assert.equal(summary.unresolved, 0);
  assert.equal(summary.maxExpansionsSeen >= 1, true);
});

test("reports bounded direct, mutual, and growing cycles while continuing after domain failures", () => {
  const aliases = [
    ["dsh-runtime/self", "self"],
    ["dsh-runtime/a", "b"],
    ["dsh-runtime/b", "a"],
    ["dsh-runtime/grow", "grow/x"],
    ["node-runtime/ok", "bin/tool"],
  ];
  const { records, summary } = drain(makeResolver({
    directories: [...roots, "node-runtime/bin"],
    aliases,
    limits: { maxExpansions: 4, maxSteps: 32, maxPendingBytes: 128 },
  }));
  expectUnresolved(records[0], "cycle");
  expectUnresolved(records[1], "cycle");
  expectUnresolved(records[2], "cycle");
  expectUnresolved(records[3], "resolution-limit");
  assert.equal(records[3].expansions <= 4, true);
  assert.equal(records[4].kind, "file-candidate");
  assert.equal(records[4].resolvedPath, "node-runtime/bin/tool");
  assert.equal(summary.unresolved, 4);
  assert.equal(summary.fileCandidates, 1);
  assert.equal(summary.emitted, aliases.length);
});

test("keeps resolution inside selected roots and rejects absolute, escaping, unselected, and structural targets", () => {
  const aliases = [
    ["dsh-runtime/absolute", "/node-runtime/bin"],
    ["dsh-runtime/escape", "../../outside"],
    ["dsh-runtime/unselected", "../other-root/bin"],
    ["dsh-runtime/root", ".."],
  ];
  const { records } = drain(makeResolver({ directories: roots, aliases }));
  expectUnresolved(records[0], "absolute-target");
  expectUnresolved(records[1], "root-escape");
  expectUnresolved(records[2], "unselected-root");
  expectUnresolved(records[3], "structural-root");
});

test("distinguishes unknown terminal candidates from missing parents and directory requirements", () => {
  const aliases = [
    ["dsh-runtime/file", "new-tool"],
    ["dsh-runtime/child", "missing/child"],
    ["dsh-runtime/slash", "new-tool/"],
    ["dsh-runtime/dot", "new-tool/."],
    ["dsh-runtime/known", "known-dir"],
  ];
  const { records } = drain(makeResolver({ directories: [...roots, "dsh-runtime/known-dir"], aliases }));
  assert.equal(records[0].resolvedPath, "dsh-runtime/new-tool");
  assert.equal(records[0].kind, "file-candidate");
  assert.equal(records[0].reason, null);
  expectUnresolved(records[1], "missing-parent");
  expectUnresolved(records[2], "requires-directory");
  expectUnresolved(records[3], "requires-directory");
  assert.equal(records[4].kind, "directory");
});

test("enforces canonical paths and UTF-8 byte boundaries without accepting malformed strings", () => {
  const atLimit = `dsh-runtime/${"a".repeat(323)}`;
  const accepted = drain(makeResolver({
    directories: [...roots, atLimit],
    aliases: [["node-runtime/max-target", "x".repeat(196)]],
  }));
  assert.equal(Buffer.byteLength(atLimit, "utf8"), 335);
  assert.equal(accepted.records[0].kind, "file-candidate");
  assert.equal(accepted.records[0].resolvedPath, `node-runtime/${"x".repeat(196)}`);

  const unicodePath = `dsh-runtime/${"火".repeat(107)}aa`;
  const unicodeTarget = `${"火".repeat(65)}a`;
  assert.equal(Buffer.byteLength(unicodePath), 335);
  assert.equal(Buffer.byteLength(unicodeTarget), 196);
  const unicode = drain(makeResolver({aliases:[[unicodePath,unicodeTarget]]}));
  assert.equal(unicode.records[0].path, unicodePath);
  assert.equal(unicode.records[0].resolvedPath, 'dsh-runtime/'+unicodeTarget);
  assert.equal(unicode.records[0].kind, 'file-candidate');
  assert.throws(()=>makeResolver({aliases:[[unicodePath+'a','tool']]}));
  assert.throws(()=>makeResolver({aliases:[['dsh-runtime/u',unicodeTarget+'a']]}));
  const slashLiteral = drain(makeResolver({aliases:[['dsh-runtime/a\\b','tool']]}));
  assert.equal(slashLiteral.records[0].path,'dsh-runtime/a\\b');
  assert.equal(slashLiteral.records[0].resolvedPath,'dsh-runtime/tool');
  assert.throws(()=>makeResolver({aliases:[['dsh-runtime/x','']]}));
  assert.throws(()=>makeResolver({directories:[...roots,'dsh-runtime/\ud800']}));
  const quoteDirectory='dsh-runtime/'+'"'.repeat(321);
  const quoteResult=drain(makeResolver({directories:[...roots,quoteDirectory],aliases:[[quoteDirectory+'/a','"']]})).records[0];
  assert.equal(quoteResult.kind,'file-candidate');
  assert.equal(Buffer.byteLength(quoteResult.resolvedPath),335);
  const quoteOver=drain(makeResolver({directories:[...roots,quoteDirectory],aliases:[[quoteDirectory+'/a','""']]})).records[0];
  expectUnresolved(quoteOver,'path-limit');assert.equal(quoteOver.resolvedPath,null);
  const intermediateOver=drain(makeResolver({directories:[...roots,quoteDirectory],aliases:[[quoteDirectory+'/a','xx/../x']]})).records[0];
  expectUnresolved(intermediateOver,'path-limit');assert.equal(intermediateOver.resolvedPath,null);
  const unicodeDirectory='dsh-runtime/'+'火'.repeat(106)+'a';
  const unicodeResolved=drain(makeResolver({directories:[...roots,unicodeDirectory],aliases:[[unicodeDirectory+'/a','火']]})).records[0];
  assert.equal(unicodeResolved.kind,'file-candidate');assert.equal(Buffer.byteLength(unicodeResolved.resolvedPath),335);
  const unicodeOver=drain(makeResolver({directories:[...roots,unicodeDirectory],aliases:[[unicodeDirectory+'/a','火a']]})).records[0];
  expectUnresolved(unicodeOver,'path-limit');assert.equal(unicodeOver.resolvedPath,null);
  const worst={path:'dsh-runtime/'+'"'.repeat(323),literalTarget:'"'.repeat(196),resolvedPath:'dsh-runtime/'+'"'.repeat(323),kind:'file-candidate',reason:'requires-directory',expansions:64,steps:4096,metadataCandidateOnly:true,copyEligible:false};
  assert.ok(Buffer.byteLength(JSON.stringify(worst)+'\n')<=2244);
  assert.ok(2244<4096);
  const overlong = `dsh-runtime/${"a".repeat(324)}`;
  assert.throws(() => makeResolver({ directories: [...roots, overlong] }));
  assert.throws(() => makeResolver({ aliases: [["dsh-runtime/bad", "x".repeat(197)]] }));
  assert.throws(() => makeResolver({ aliases: [["dsh-runtime/a//b", "x"]] }));
  assert.throws(() => makeResolver({ aliases: [["dsh-runtime/a/../b", "x"]] }));
  assert.throws(() => makeResolver({ aliases: [["dsh-runtime/bad", "\u0000"]] }));
  assert.throws(() => makeResolver({ aliases: [["dsh-runtime/bad", "\ud800"]] }));
});

test("rejects unsafe request records without callbacks and snapshots plain DATA inputs", () => {
  let callbacks = 0;
  const proxy = new Proxy({},{
    ownKeys(){callbacks++;throw Error('proxy trap')},
    getOwnPropertyDescriptor(){callbacks++;throw Error('proxy trap')},
    getPrototypeOf(){callbacks++;throw Error('proxy trap')},
    get(){callbacks++;throw Error('proxy trap')}
  });
  assert.throws(()=>createRuntimeAliasResolver(proxy)); assert.equal(callbacks,0);
  assert.throws(()=>createRuntimeAliasResolver({expected:proxy})); assert.equal(callbacks,0);
  assert.throws(()=>createRuntimeAliasResolver({expected:{directories:3,aliases:0},limits:proxy})); assert.equal(callbacks,0);
  for(const value of [
    {expected:{directories:3,aliases:0,extra:true}},
    {expected:{directories:3,aliases:0,[Symbol('extra')]:1}},
    {expected:{directories:3,aliases:0},extra:true},
    {expected:Object.create({directories:3,aliases:0})},
    {expected:{directories:3,aliases:0},limits:{extra:1}},
    {expected:[]},
    []
  ]) assert.throws(()=>createRuntimeAliasResolver(value));
  for(const place of ['request','expected','limits']){
    const request={expected:{directories:3,aliases:0},limits:{}};
    const parent=place==='request'?request:request[place];
    Object.defineProperty(parent,place==='request'?'extra':place==='expected'?'aliases':'maxSteps',{enumerable:true,get(){callbacks++;return 1}});
    assert.throws(()=>createRuntimeAliasResolver(request));assert.equal(callbacks,0);
  }
  const nullRequest=Object.assign(Object.create(null),{
    expected:Object.assign(Object.create(null),{directories:3,aliases:0}),
    limits:Object.create(null)
  });
  const empty=createRuntimeAliasResolver(nullRequest);assert.ok(empty&&typeof empty==='object');
  for(const path of roots)empty.addDirectory(path);empty.seal();assert.equal(empty.next(),null);
  assert.equal(empty.finish().emitted,0);
  assert.equal(Object.isFrozen(nullRequest),false);assert.equal(Object.isFrozen(nullRequest.expected),false);
  const expected={directories:3,aliases:1},limits={maxExpansions:8,maxSteps:40,maxPendingBytes:100,maxLexicalBytes:1000},request={expected,limits};
  const resolver=createRuntimeAliasResolver(request);assert.ok(resolver&&typeof resolver==='object');
  assert.equal(Object.isFrozen(request),false);assert.equal(Object.isFrozen(expected),false);assert.equal(Object.isFrozen(limits),false);
  expected.directories=99;expected.aliases=99;limits.maxSteps=1;limits.maxLexicalBytes=1;
  for(const path of roots)resolver.addDirectory(path);
  resolver.addAlias('dsh-runtime/tool','./other-tool');resolver.seal();
  assert.equal(checkedRecord(resolver.next()).kind,'file-candidate');assert.equal(resolver.next(),null);
  assert.equal(resolver.finish().emitted,1);assert.equal(expected.directories,99);assert.equal(limits.maxSteps,1);
  const frozen=Object.freeze({expected:Object.freeze({directories:3,aliases:0}),limits:Object.freeze({maxSteps:40})});
  const accepted=createRuntimeAliasResolver(frozen);assert.ok(accepted&&typeof accepted==='object');
  for(const path of roots)accepted.addDirectory(path);accepted.seal();assert.equal(accepted.next(),null);assert.equal(accepted.finish().emitted,0);
});

test("poisons on invalid counts, conflicts, parent order, budgets, limits, and lifecycle misuse", () => {
  const wrongCount=createRuntimeAliasResolver({expected:{directories:4,aliases:0}});
  assert.ok(wrongCount!==null&&typeof wrongCount==='object',"constructor must return a resolver object");
  for(const path of roots)wrongCount.addDirectory(path);
  assert.throws(()=>wrongCount.seal());assert.throws(()=>wrongCount.addDirectory('dsh-runtime/late'));
  const duplicate=createRuntimeAliasResolver({expected:{directories:3,aliases:0}});
  duplicate.addDirectory('');assert.throws(()=>duplicate.addDirectory(''));assert.throws(()=>duplicate.addDirectory('dsh-runtime'));
  const missingParent=createRuntimeAliasResolver({expected:{directories:3,aliases:0}});
  missingParent.addDirectory('');missingParent.addDirectory('dsh-runtime');
  assert.throws(()=>missingParent.addDirectory('node-runtime/child'));
  const conflict=createRuntimeAliasResolver({expected:{directories:4,aliases:1}});
  for(const path of [...roots,'dsh-runtime/tool'])conflict.addDirectory(path);
  assert.throws(()=>conflict.addAlias('dsh-runtime/tool','tool'));assert.throws(()=>conflict.seal());
  const dupAlias=createRuntimeAliasResolver({expected:{directories:3,aliases:2}});
  for(const path of roots)dupAlias.addDirectory(path);
  dupAlias.addAlias('dsh-runtime/a','file');assert.throws(()=>dupAlias.addAlias('dsh-runtime/a','other'));assert.throws(()=>dupAlias.next());
  assert.throws(()=>makeResolver({aliases:[['dsh-runtime/x','x']],limits:{maxLexicalBytes:1}}));
  const lexicalBytes=Buffer.byteLength('dsh-runtime')+Buffer.byteLength('node-runtime')+Buffer.byteLength('dsh-runtime/link')+Buffer.byteLength('file');
  const exact=drain(makeResolver({aliases:[['dsh-runtime/link','file']],limits:{maxLexicalBytes:lexicalBytes}}));
  assert.equal(exact.summary.lexicalBytes,lexicalBytes);assert.equal(exact.records[0].kind,'file-candidate');
  assert.throws(()=>makeResolver({aliases:[['dsh-runtime/link','file']],limits:{maxLexicalBytes:lexicalBytes-1}}));
  const stepBound=drain(makeResolver({directories:[...roots,'dsh-runtime/b'],aliases:[['dsh-runtime/a','b/c']],limits:{maxSteps:1}}));
  expectUnresolved(stepBound.records[0],'step-limit');
  const pendingBound=drain(makeResolver({aliases:[['dsh-runtime/a','b/'+'c'.repeat(64)]],limits:{maxPendingBytes:8}}));
  expectUnresolved(pendingBound.records[0],'pending-limit');
  const expansionBound=drain(makeResolver({aliases:[['dsh-runtime/a','b'],['dsh-runtime/b','file']],limits:{maxExpansions:1}}));
  expectUnresolved(expansionBound.records[0],'resolution-limit');assert.equal(expansionBound.records[1].kind,'file-candidate');
  for(const request of [
    {expected:{directories:2,aliases:0}},
    {expected:{directories:40740,aliases:0}},
    {expected:{directories:3,aliases:18832}},
    {expected:{directories:3,aliases:-0}},
    {expected:{directories:3,aliases:0},limits:{maxSteps:4097}},
    {expected:{directories:3,aliases:0},limits:{maxExpansions:0}}
  ])assert.throws(()=>createRuntimeAliasResolver(request));
  const early=createRuntimeAliasResolver({expected:{directories:3,aliases:0}});
  assert.throws(()=>early.next());assert.throws(()=>early.addDirectory(''));
  const beforeNull=makeResolver();assert.throws(()=>beforeNull.finish());assert.throws(()=>beforeNull.next());
  const lifecycle=makeResolver();assert.equal(lifecycle.next(),null);lifecycle.finish();
  assert.throws(()=>lifecycle.finish());assert.throws(()=>lifecycle.next());
  const arity=createRuntimeAliasResolver({expected:{directories:3,aliases:0}});
  assert.throws(()=>arity.addDirectory('',true));assert.throws(()=>arity.addDirectory(''));
});

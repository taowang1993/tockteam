import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party macOS toolchain resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>

const nativeSource = String.raw`#include "user-raycast-menu-reconcile.h"
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>
using namespace UserRaycastMenuReconcile;
struct Spec {
  std::string key, kind, title, callback, appearance;
  bool disabled;
  std::vector<Spec> children;
};
struct Item {
  size_t identity;
  std::string key, kind, title, callback, appearance;
  bool disabled;
  std::vector<std::shared_ptr<Item>> children;
};
using ItemRef = std::shared_ptr<Item>;
size_t nextIdentity = 1;
ItemRef makeItem(const Spec &spec) {
  auto item = std::make_shared<Item>(Item{nextIdentity++, spec.key, spec.kind, spec.title, spec.callback, spec.appearance, spec.disabled, {}});
  for (const auto &child : spec.children) item->children.push_back(makeItem(child));
  return item;
}
void revoke(const ItemRef &item) {
  item->callback.clear(); item->disabled = true;
  for (const auto &child : item->children) revoke(child);
}
struct Port {
  std::vector<ItemRef> previous;
  const std::vector<Spec> &next;
  std::vector<bool> used;
  std::vector<ItemRef> live;
  size_t fresh = 0, removed = 0, finishCount = 0;
  Port(std::vector<ItemRef> oldItems, const std::vector<Spec> &newItems)
    : previous(std::move(oldItems)), next(newItems), used(previous.size(), false) {}
  size_t previousCount() const { return previous.size(); }
  size_t nextCount() const { return next.size(); }
  bool same(size_t prior, size_t index) const { return !previous[prior]->key.empty() && previous[prior]->key == next[index].key; }
  void put(size_t index, size_t match) {
    const Spec &desired = next[index]; ItemRef item;
    if (match < previous.size()) { item = previous[match]; used[match] = true; }
    else { item = makeItem(desired); fresh++; }
    item->key = desired.key; item->kind = desired.kind; item->title = desired.title;
    item->callback = desired.callback; item->appearance = desired.appearance; item->disabled = desired.disabled;
    if (match < previous.size() && desired.kind == "submenu") {
      Port nested(item->children, desired.children); reconcile(nested); item->children = nested.live;
      fresh += nested.fresh; removed += nested.removed; finishCount += nested.finishCount;
    } else if (match < previous.size() && !item->children.empty()) {
      for (const auto &child : item->children) revoke(child);
      item->children.clear();
    }
    live.push_back(item);
  }
  void finish() {
    finishCount++;
    for (size_t index = 0; index < previous.size(); index++) if (!used[index]) { revoke(previous[index]); removed++; }
  }
};
std::vector<ItemRef> seed(const std::vector<Spec> &specs) {
  std::vector<ItemRef> result; for (const auto &spec : specs) result.push_back(makeItem(spec)); return result;
}
void expect(bool value, const std::string &message) { if (!value) throw std::runtime_error(message); }
Spec row(std::string key, std::string title, std::string callback, std::string appearance, bool disabled, std::string kind = "item", std::vector<Spec> children = {}) {
  return {std::move(key), std::move(kind), std::move(title), std::move(callback), std::move(appearance), disabled, std::move(children)};
}
std::vector<std::string> passed;
template<class F> void check(const char *name, F run) { run(); passed.emplace_back(name); }
int main() {
  try {
    check("insert-remove-reorder", [] {
      auto old = seed({row("action:a", "A", "call-a", "red", false), row("action:b", "B", "call-b", "blue", false), row("action:c", "C", "call-c", "green", false)});
      std::vector<Spec> next{row("action:c", "C", "call-c", "green", false), row("action:a", "A", "call-a", "red", false), row("action:d", "D", "call-d", "gold", false)};
      size_t a = old[0]->identity, b = old[1]->identity, c = old[2]->identity;
      Port port(old, next); reconcile(port);
      expect(port.live.size() == 3 && port.live[0]->identity == c && port.live[1]->identity == a, "stable action objects must follow reorder");
      expect(port.live[2]->identity != a && port.live[2]->identity != b && port.live[2]->identity != c, "inserted action must be fresh");
      expect(old[1]->callback.empty() && old[1]->disabled, "removed action callback must be cleared and disabled");
      expect(port.finishCount == 1, "finish must run exactly once");
    });
    check("no-op-and-all-fields-update", [] {
      auto old = seed({row("action:x", "Old", "old-callback", "light", false)}); size_t identity = old[0]->identity;
      std::vector<Spec> next{row("action:x", "New", "new-callback", "dark", true)};
      Port port(old, next); reconcile(port);
      expect(port.live[0]->identity == identity, "stable action key must reuse object identity");
      expect(port.live[0]->title == "New" && port.live[0]->callback == "new-callback" && port.live[0]->appearance == "dark" && port.live[0]->disabled, "all changed item fields must be copied");
      std::vector<Spec> unchanged{row("action:x", "New", "new-callback", "dark", true)};
      Port noop(port.live, unchanged); reconcile(noop);
      expect(noop.live[0]->identity == identity && noop.finishCount == 1, "no-op preserves identity and completes");
    });
    check("nested-submenu-recursion", [] {
      auto old = seed({row("submenu:0", "Menu", "", "", false, "submenu", {
        row("action:a", "A", "old-a", "red", false), row("action:b", "B", "old-b", "blue", false), row("action:gone", "Gone", "retired", "gray", false)})});
      const size_t menuId = old[0]->identity, a = old[0]->children[0]->identity, b = old[0]->children[1]->identity;
      auto removed = old[0]->children[2];
      std::vector<Spec> next{row("submenu:0", "Menu", "", "", false, "submenu", {
        row("action:b", "B2", "new-b", "gold", true), row("action:a", "A2", "new-a", "green", false), row("action:new", "New", "new-call", "violet", false)})};
      Port port(old, next); reconcile(port);
      expect(port.live[0]->identity == menuId && port.live[0]->children.size() == 3, "submenu and child array must reconcile in place");
      expect(port.live[0]->children[0]->identity == b && port.live[0]->children[1]->identity == a, "nested stable action identities follow reorder");
      expect(port.live[0]->children[0]->title == "B2" && port.live[0]->children[0]->disabled, "nested appearance fields refresh");
      expect(removed->callback.empty() && removed->disabled, "removed nested callback must be revoked");
      expect(port.finishCount == 2, "submenu and root each finish once");
    });
    check("empty-rows-empty", [] {
      std::vector<ItemRef> empty; std::vector<Spec> rows{row("action:run", "Run", "run", "", false)};
      Port first(empty, rows); reconcile(first); auto accepted = first.live[0];
      std::vector<Spec> none; Port last(first.live, none); reconcile(last);
      expect(accepted->callback.empty() && accepted->disabled && last.live.empty(), "empty projection retires callbacks and rows");
    });
    check("duplicate-key-one-use", [] {
      auto old = seed({row("action:dup", "First", "one", "", false), row("action:dup", "Second", "two", "", false)});
      const size_t first = old[0]->identity, second = old[1]->identity;
      std::vector<Spec> next{row("action:dup", "Next1", "n1", "", false), row("action:dup", "Next2", "n2", "", false), row("action:dup", "Next3", "n3", "", false)};
      Port port(old, next); reconcile(port);
      expect(port.live[0]->identity == first && port.live[1]->identity == second, "each duplicate prior key is consumed at most once");
      expect(port.live[2]->identity != first && port.live[2]->identity != second && port.fresh == 1, "extra duplicate receives a fresh object");
    });
    check("positional-non-action-keys", [] {
      auto old = seed({row("item:0", "Old label", "", "", true), row("separator:1", "", "", "", true, "separator")});
      const size_t item = old[0]->identity, separator = old[1]->identity;
      std::vector<Spec> next{row("item:0", "Updated label", "", "", true), row("separator:2", "", "", "", true, "separator")};
      Port port(old, next); reconcile(port);
      expect(port.live[0]->identity == item && port.live[0]->title == "Updated label", "non-action item identity remains positional");
      expect(port.live[1]->identity != separator && separator != 0, "a non-action row at a new position is fresh");
    });
    check("512-row-bound", [] {
      std::vector<Spec> before, after; before.reserve(512); after.reserve(512);
      for (size_t i = 0; i < 512; i++) before.push_back(row("action:" + std::to_string(i), "Before", "callback", "", false));
      auto old = seed(before); std::vector<size_t> identities; identities.reserve(512); for (const auto &item : old) identities.push_back(item->identity);
      for (size_t i = 0; i < 512; i++) { size_t key = (i + 173) % 512; after.push_back(row("action:" + std::to_string(key), "After", "cb", "", i % 2 == 0)); }
      Port port(old, after); reconcile(port);
      expect(port.live.size() == 512 && port.fresh == 0 && port.removed == 0, "all bounded rows are reused");
      for (size_t i = 0; i < 512; i++) expect(port.live[i]->identity == identities[(i + 173) % 512], "stable identities match the permuted keys");
    });
    std::cout << "{\"passed\":true,\"cases\":" << passed.size() << ",\"nativeEffects\":0,\"names\":[";
    for (size_t i = 0; i < passed.size(); i++) { if (i) std::cout << ','; std::cout << '\"' << passed[i] << '\"'; }
    std::cout << "]}\n";
  } catch (const std::exception &error) { std::cerr << error.what() << '\n'; return 1; }
  return 0;
}`

async function runOwned(child: ChildProcess, timeoutMs: number, outputLimit: number, recordChild: (child: ChildProcess) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, total = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (target: Buffer[]) => (chunk: Buffer) => {
      total += chunk.byteLength
      if (total > outputLimit) { reject(Error(`menu reconciliation fixture exceeded ${outputLimit} output bytes`)); return }
      target.push(chunk)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  void completed.catch(() => {})
  try {
    recordChild(child); assert.ok(child.pid)
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error(`menu reconciliation fixture timed out after ${timeoutMs}ms`)), timeoutMs) })
    return await Promise.race([completed, timeout])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true); assertStopped(child) }
}
function assertStopped(child: ChildProcess): void {
  assert.equal(hasOwnedChildRetired(child, { group: true }), true)
}

test('the shared menu reconciliation algorithm preserves stable fake item objects and retires removed callbacks', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-menu-reconcile-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerChildren: ChildProcess[] = [], fixtureChildren: ChildProcess[] = []
  const source = join(root, 'menu-reconcile.cc'), binary = join(root, 'menu-reconcile')
  let compiler: ChildProcess | undefined, fixture: ChildProcess | undefined
  let proofPassed = false
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    mkdirSync(join(root, 'modules'), { recursive: true }); writeFileSync(source, nativeSource)
    compiler = spawn(clangxx, ['-std=c++17', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk,
      `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const built = await runOwned(compiler, 60_000, 1024 * 1024, child => compilerChildren.push(child))
    assert.equal(compilerChildren.length, 1)
    assert.equal(built.code, 0, `stdlib-only menu reconciliation compile failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, ''); assert.ok(compiler); assertStopped(compiler)
    fixture = spawn(binary, [], { shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    const result = await runOwned(fixture, 10_000, 64 * 1024, child => fixtureChildren.push(child))
    assert.equal(fixtureChildren.length, 1)
    assert.equal(result.code, 0, `fake menu reconciliation assertions failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const report = JSON.parse(result.stdout) as { passed?: unknown; cases?: unknown; nativeEffects?: unknown; names?: unknown }
    assert.equal(report.passed, true); assert.equal(report.cases, 7); assert.equal(report.nativeEffects, 0)
    assert.deepEqual(report.names, ['insert-remove-reorder', 'no-op-and-all-fields-update', 'nested-submenu-recursion', 'empty-rows-empty', 'duplicate-key-one-use', 'positional-non-action-keys', '512-row-bound'])
    t.diagnostic(`inert shared reconciliation report=${JSON.stringify(report)}`); assert.ok(fixture); assertStopped(fixture)
    proofPassed = true
  } finally {
    const cleanupErrors: unknown[] = [], started = [fixture, compiler].filter((child): child is ChildProcess => child !== undefined)
    for (const child of started) try {
      if (!child.pid) throw Error('Started fixture has no process handle identity')
      if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true)
      assertStopped(child)
    } catch (error) { cleanupErrors.push(error) }
    const recorded = started.length === compilerChildren.length + fixtureChildren.length && started.every(child => compilerChildren.includes(child) || fixtureChildren.includes(child))
    if (!recorded) cleanupErrors.push(Error('Compiler or fixture process handle was not retained'))
    let removed = false
    try {
      const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
      if (!cleanupErrors.length && recorded && proofPassed) { rmSync(root, { recursive: true }); assert.equal(existsSync(root), false); removed = true }
    } catch (error) { cleanupErrors.push(error) }
    const compilerPids = compilerChildren.map(child => child.pid ?? 'unknown').join(',') || 'not-started'
    const fixturePids = fixtureChildren.map(child => child.pid ?? 'unknown').join(',') || 'not-started'
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) ${removed ? 'removed' : 'preserved after incomplete proof or cleanup'}; compiler handles [${compilerPids}] and fixture handles [${fixturePids}] ${cleanupErrors.length ? 'not confirmed retired' : 'publicly retired'}`)
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Menu reconciliation fixture cleanup failed')
  }
})

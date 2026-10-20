import assert from "node:assert/strict";
import { test } from "node:test";
import { DesktopMicrophoneChannel } from "../src/desktop-microphone-channel.ts";
import { DesktopMicrophoneOwner } from "../src/desktop-microphone-owner.ts";
import { DesktopMicrophoneProvider } from "../src/desktop-microphone-provider.ts";
import { DesktopPickerOwner } from "../src/desktop-picker-owner.ts";
import { DesktopPopOutChannel } from "../src/desktop-popout-channel.ts";
import { DesktopPopOutOwner } from "../src/desktop-popout-owner.ts";
import { DesktopPopOutProvider } from "../src/desktop-popout-provider.ts";
import { DesktopPrintExportChannel } from "../src/desktop-print-export-channel.ts";
import { DesktopPrintExportOwner } from "../src/desktop-print-export-owner.ts";
import { DesktopPrintExportProvider } from "../src/desktop-print-export-provider.ts";
import type { NativeOperationIdentity } from "../src/host-contract.ts";

const identity: NativeOperationIdentity = {
  operationId: "op",
  requestId: "r",
  sessionId: "s",
  vaultId: "v",
  vaultGeneration: 1,
  windowId: "main",
};
const current = () => ({ active: true as const, generation: 1, id: "v" });
function gate() {
  let start!: () => void;
  const started = new Promise<void>((r) => {
    start = r;
  });
  let release!: () => void;
  const blocked = new Promise<void>((r) => {
    release = r;
  });
  return { start, started, release, blocked };
}

test("arbitrary caller abort closes a response-gated pop-out", async () => {
  const g = gate();
  const windows = new Set<string>();
  const owner = new DesktopPopOutOwner({
    isAvailable: () => true,
    isCurrent: () => true,
    native: {
      close: (id) => {
        windows.delete(id);
      },
      focus: () => true,
      isOpen: (id) => windows.has(id),
      open: async () => {
        g.start();
        await g.blocked;
        windows.add("pop");
        return "pop";
      },
    },
  });
  const channel = new DesktopPopOutChannel(owner);
  const provider = new DesktopPopOutProvider(
    await channel.start(),
    fetch,
    current,
  );
  const controller = new AbortController();
  const opening = provider.open(
    { identity, relativePath: "note.md" as never },
    controller.signal,
  );
  await g.started;
  controller.abort();
  g.release();
  assert.equal((await opening).status, "cancelled");
  assert.deepEqual([...windows], []);
  await provider.dispose();
  await channel.stop();
});

test("arbitrary caller abort revokes a response-gated microphone grant", async () => {
  const g = gate();
  const owner = new DesktopMicrophoneOwner({
    isAvailable: () => true,
    isCurrent: () => true,
    requestAccess: async () => {
      g.start();
      await g.blocked;
      return true;
    },
  });
  const channel = new DesktopMicrophoneChannel(owner);
  const provider = new DesktopMicrophoneProvider(
    await channel.start(),
    fetch,
    current,
  );
  const controller = new AbortController();
  const asking = provider.request({ identity }, controller.signal);
  await g.started;
  controller.abort();
  g.release();
  assert.equal((await asking).status, "cancelled");
  assert.equal(owner.consumePermission(), false);
  await provider.dispose();
  await channel.stop();
});

test("admitted print returns its committed result despite caller abort", async () => {
  const g = gate();
  let effects = 0;
  const picker = new DesktopPickerOwner({
    isAvailable: () => true,
    showOpenDialog: async () => ({ canceled: true }),
    showSaveDialog: async () => ({ canceled: true }),
  });
  const owner = new DesktopPrintExportOwner({
    isAvailable: () => true,
    isCurrent: () => true,
    picker,
    native: {
      print: async () => {
        g.start();
        await g.blocked;
        effects++;
        return true;
      },
      renderPdf: async () => new Uint8Array(),
    },
  });
  const channel = new DesktopPrintExportChannel(owner);
  const provider = new DesktopPrintExportProvider(
    await channel.start(),
    fetch,
    current,
  );
  const controller = new AbortController();
  const printing = provider.render(
    { format: "print", html: "<p>x</p>", identity, title: "Print" },
    controller.signal,
  );
  await g.started;
  controller.abort();
  g.release();
  assert.equal((await printing).status, "printed");
  assert.equal(effects, 1);
  await provider.dispose();
  await channel.stop();
  await picker.dispose();
});

test("caller abort closes a response-gated pop-out after a vault transition", async () => {
  let generation = 1;
  const windows = new Set<string>();
  const owner = new DesktopPopOutOwner({
    isAvailable: () => true,
    isCurrent: (request) =>
      request.vaultId === "v" && request.vaultGeneration === generation,
    native: {
      close: (windowId) => {
        windows.delete(windowId);
      },
      focus: () => true,
      isOpen: (windowId) => windows.has(windowId),
      open: async () => {
        windows.add("pop");
        return "pop";
      },
    },
  });
  const channel = new DesktopPopOutChannel(owner);
  const environment = await channel.start();
  let announce!: () => void;
  const responseReady = new Promise<void>((resolve) => {
    announce = resolve;
  });
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  const provider = new DesktopPopOutProvider(
    environment,
    async (input, init) => {
      const response = await fetch(input, init);
      if (++calls === 1) {
        announce();
        await blocked;
      }
      return response;
    },
    () => ({ active: true, generation, id: "v" }),
  );
  const controller = new AbortController();
  const opening = provider.open(
    { identity, relativePath: "note.md" as never },
    controller.signal,
  );
  await responseReady;
  generation = 2;
  controller.abort();
  release();
  assert.equal((await opening).status, "cancelled");
  assert.deepEqual([...windows], []);
  await provider.dispose();
  await channel.stop();
});

test("caller abort after a vault becomes unavailable rolls back only that open's pop-out", async () => {
  const g = gate();
  const windows = new Set<string>();
  const closed: string[] = [];
  let generation = 1;
  let vaultAvailable = true;
  let announce!: () => void;
  const responseReady = new Promise<void>((resolve) => {
    announce = resolve;
  });
  let releaseResponse!: () => void;
  const responseBlocked = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  const owner = new DesktopPopOutOwner({
    isAvailable: () => true,
    isCurrent: (request) => request.vaultId === "v" && request.vaultGeneration === generation,
    native: {
      close: (windowId) => {
        closed.push(windowId);
        windows.delete(windowId);
      },
      focus: () => true,
      isOpen: (windowId) => windows.has(windowId),
      open: async (relativePath) => {
        if (relativePath === "pending.md") {
          g.start();
          await g.blocked;
        }
        windows.add(relativePath);
        return relativePath;
      },
    },
  });
  const channel = new DesktopPopOutChannel(owner);
  const environment = await channel.start();
  const provider = new DesktopPopOutProvider(
    environment,
    async (input, init) => {
      const response = await fetch(input, init);
      const body = JSON.parse(String(init?.body)) as {
        method?: string;
        request?: { relativePath?: string };
      };
      if (body.method === "open" && body.request?.relativePath === "pending.md") {
        announce();
        await responseBlocked;
      }
      return response;
    },
    () => vaultAvailable ? { active: true, generation, id: "v" } : undefined,
  );
  const open = (operationId: string, relativePath: string, signal = new AbortController().signal) =>
    provider.open({
      identity: { ...identity, operationId, requestId: `request-${operationId}` },
      relativePath: relativePath as never,
    }, signal);
  try {
    assert.equal((await open("keep-a", "keep-a.md")).status, "opened");
    assert.equal((await open("keep-b", "keep-b.md")).status, "opened");
    const controller = new AbortController();
    const opening = open("pending", "pending.md", controller.signal);
    await g.started;
    g.release();
    await responseReady;
    generation = 2;
    vaultAvailable = false;
    controller.abort();
    releaseResponse();

    assert.equal((await opening).status, "cancelled");
    assert.deepEqual([...windows].sort(), ["keep-a.md", "keep-b.md"]);
    assert.deepEqual(closed, ["pending.md"]);
  } finally {
    g.release();
    releaseResponse();
    await provider.dispose();
    await channel.stop();
  }
});

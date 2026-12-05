/**
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { connect, DaemonClient, harnessVars, type Home } from "@isocan/api";
import { newCanvasId } from "@isocan/core";
import { type Daemon } from "@isocan/server";
import { startDaemon, stopDaemons } from "@isocan/server/daemon";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.ts";

/**
 * **The MCP surface, driven the way a host drives it** (#220, phase 2).
 *
 * Not by calling the handlers: through a real MCP `Client` over the SDK's
 * in-memory transport, so what is asserted is what a manager actually
 * receives — the tool list it can see, the JSON in a content block, and an
 * `isError` result rather than a thrown exception. A test that called the
 * handlers directly would pass with a server no host could speak to.
 *
 * The daemon is real for the same reason. `@isocan/api` is the whole of what
 * these tools do, and a mocked home would assert that this file's own mock
 * agrees with itself.
 */

let home: string;
let work: string;
let daemon: Daemon;
let port: number;
let base: string;
let cwdBefore: string;
const saved: Record<string, string | undefined> = {};

/** The connection the tools get, prepared once per test the way a script's
 * identity is: an actor claimed under a stated session key. */
let connected: Home;

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-mcp-"));
  work = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-mcp-work-"));
  daemon = await startDaemon({ port: 0, home });
  const address = daemon.app.server.address();
  port = typeof address === "object" && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
  saved.ISOCAN_HOME = process.env.ISOCAN_HOME;
  process.env.ISOCAN_HOME = home;
  for (const v of harnessVars) {
    saved[v] = process.env[v];
    delete process.env[v];
  }
  saved.ISOCAN_DIRECT = process.env.ISOCAN_DIRECT;
  delete process.env.ISOCAN_DIRECT;
  cwdBefore = process.cwd();
  process.chdir(work);

  const client = new DaemonClient(base, home);
  await client.claimActor({ type: "actor.claim", sessionKey: "home:t-1", name: "Ada" });
  connected = await connect({ port, identity: { session: "t-1", harness: "home" } });
});

afterEach(async () => {
  process.chdir(cwdBefore);
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await daemon.close().catch(() => {});
  await stopDaemons(port, home).catch(() => {});
  await fs.rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  await fs.rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

/** A host, connected to the server over the in-memory pair. */
async function host(deps?: { home?: () => Promise<Home> }): Promise<Client> {
  const server = createServer({ home: deps?.home ?? (async () => connected) });
  const client = new Client({ name: "test-host", version: "0" });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return client;
}

/** What a tool answered, as the value it encoded — the text block is the one
 * every host can render, so it is the one held here. */
function payload(result: unknown): Record<string, unknown> {
  const blocks = (result as { content: { type: string; text: string }[] }).content;
  return JSON.parse(blocks[0]!.text) as Record<string, unknown>;
}

/** The text of a refusal, for the two tests that read one. */
function errorText(result: unknown): string {
  return (result as { content: { text: string }[] }).content[0]!.text;
}

/** A canvas with something on it, made through the same API the tools read.
 * The scratch cwd carries no marker, so the canvas is born explicitly and is
 * then the only one — which makes it the default reach, exactly as it would
 * be for a server started in a project directory. */
async function aCanvasWith(title: string, note: string): Promise<string> {
  const canvasId = newCanvasId();
  await connected.ctx.client.sendOp(null, connected.actor, {
    type: "project.create",
    canvasId,
    title: "Work",
  });
  const canvas = await connected.canvas(canvasId);
  await canvas.add({ title, content: note, mime: "text/markdown" });
  return canvas.id;
}

describe("what a host can see", () => {
  it("lists every tool with a description a model can act on", async () => {
    const client = await host();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "claim_agent",
      "create_item",
      "edit_item",
      "list_canvases",
      "post_comment",
      "read_activity",
      "read_canvas",
      "read_context",
      "read_context_content",
      "read_context_summary",
      "read_item",
      "read_personal_context",
      "read_threads",
      "reply_comment",
      "wait_for_feedback",
      "who",
    ]);
    // A tool with no description is a tool a model will not call, or will
    // call wrongly. Cheap to assert, and the thing most likely to rot.
    for (const tool of tools) {
      expect(tool.description, `${tool.name} has no description`).toBeTruthy();
      expect(tool.description!.length).toBeGreaterThan(30);
    }
  });

  it("keeps session selection per call and exposes no arbitrary operation tool", async () => {
    const { tools } = await host().then((c) => c.listTools());
    for (const tool of tools) expect(tool.inputSchema.properties).toHaveProperty("session");
    expect(tools.map((tool) => tool.name)).not.toContain("send_op");
  });

  it("requires a session and concrete personal link before opening a home", async () => {
    let connections = 0;
    const client = await host({ home: async () => { connections++; return connected; } });
    try {
      const tool = (await client.listTools()).tools.find((one) => one.name === "read_personal_context")!;
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.inputSchema.required).toEqual(["session", "item"]);
      expect(tool.inputSchema.properties?.limit).toMatchObject({ type: "integer", minimum: 1, maximum: 64 });
      for (const args of [
        { item: "itm_link" }, { session: "t-1" },
        { session: " ", item: "itm_link" }, { session: "t-1", item: " " },
        ...[0, 65, 1.5].map((limit) => ({ session: "t-1", item: "itm_link", limit })),
      ]) {
        const result = await client.callTool({ name: "read_personal_context", arguments: args });
        expect(result.isError, JSON.stringify(result)).toBe(true);
      }
      expect(connections).toBe(0);
    } finally { await client.close(); }
  });
});

describe("reading a canvas", () => {
  it("lists the canvases this home holds, and who you are on them", async () => {
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const answer = payload(await client.callTool({ name: "list_canvases", arguments: {} }));
    expect(answer.you).toBe("Ada");
    const canvases = answer.canvases as { id: string; title: string }[];
    expect(canvases.length).toBeGreaterThan(0);
    expect(canvases[0]!.id).toMatch(/^prj_/);
  });

  it("reads the items on the directory's canvas with no argument at all", async () => {
    // The case worth making free: a server started in a project directory
    // answers about that project's canvas, resolved the way every CLI command
    // resolves it.
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const answer = payload(await client.callTool({ name: "read_canvas", arguments: {} }));
    const items = answer.items as { title: string; kind: string }[];
    expect(items.map((i) => i.title)).toContain("Roadmap");
    expect(items[0]!.kind).toBeTruthy();
  });

  it("reads one item's own content", async () => {
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const listed = payload(await client.callTool({ name: "read_canvas", arguments: {} }));
    const id = (listed.items as { id: string }[])[0]!.id;
    const item = payload(await client.callTool({ name: "read_item", arguments: { item: id } }));
    expect(item.id).toBe(id);
    expect(item.title).toBe("Roadmap");
  });

  it("reaches another canvas by id", async () => {
    const first = await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const answer = payload(
      await client.callTool({ name: "read_canvas", arguments: { canvas: first } }),
    );
    expect((answer.canvas as { id: string }).id).toBe(first);
  });

  it("answers who is here, so an agent knows what an @mention resolves to", async () => {
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const answer = payload(await client.callTool({ name: "who", arguments: {} }));
    expect(JSON.stringify(answer.who)).toContain("Ada");
  });

  it("answers what has been going on", async () => {
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const answer = payload(await client.callTool({ name: "read_activity", arguments: {} }));
    expect(Array.isArray(answer.activity)).toBe(true);
  });

  it("answers the threads, empty ones included", async () => {
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const answer = payload(await client.callTool({ name: "read_threads", arguments: {} }));
    expect(Array.isArray(answer.threads)).toBe(true);
  });
});

describe("when it cannot answer", () => {
  it("returns the refusal as a readable result, never as a thrown exception", async () => {
    // A tool that throws hands the model a stack trace; a tool that returns
    // `isError` with a sentence hands it something to act on. This is the
    // whole reason `answering()` exists.
    await aCanvasWith("Roadmap", "the plan");
    const client = await host();
    const result = await client.callTool({ name: "read_item", arguments: { item: "itm_nope" } });
    expect(result.isError).toBe(true);
    expect(errorText(result)).toBeTruthy();
  });

  it("says so when the home cannot be reached, rather than dying at startup", async () => {
    // The connection is made per call on purpose: a daemon that is not up
    // yet, or a machine with no name yet, must be a refusal the caller can
    // fix and retry — not a server that is up and permanently broken.
    const client = await host({
      home: () => Promise.reject(new Error("no identity configured here")),
    });
    const result = await client.callTool({ name: "read_canvas", arguments: {} });
    expect(result.isError).toBe(true);
    expect(errorText(result)).toContain("no identity configured");
  });
});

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

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { waitForResolvedFeedback, type CanvasHandle, type ExplicitIdentity, type Home } from "@isocan/api";
import { buildContextGraph, renderContextGraph, type Actor } from "@isocan/core";
import { validateArgKeys } from "@isocan/core/careful";
import { BUILT_IN_TOOLS, moduleToolName, type McpModule, type McpToolHost } from "./tools.ts";
import { summarizeThreadsForMcp, type ThreadLike } from "./receipts.ts";

/**
 * **The canvas, as tools an agent can call** (#220, phase 2).
 *
 * The fourth surface, and the first one isocan does not own the client of.
 * The daemon holds the state; the web app, the CLI and `@isocan/api` are
 * equal clients over one operation vocabulary, and this is that vocabulary
 * offered to an agent running somewhere isocan never installed itself —
 * a coding agent in an agent manager, an IDE panel, anything that speaks MCP.
 *
 * **Why this exists at all, given the CLI already does everything.** The CLI
 * requires an agent to be running on a machine where isocan is on the PATH
 * and the skill is in context. That is the harness case and it is solved. An
 * agent in Antigravity looking at a canvas in the next tab has
 * neither, and today cannot read the canvas at all. Two designs asked for
 * this surface before the agent-manager question did — the context project's
 * stage 3 (*"point Hindsight at the canvas and let it index the record it
 * does not own"*) and the memory design's phase 4 — which is the argument for
 * building it: a surface two unrelated projects ask for independently is not
 * a feature, it is a missing edge of the isomorphism.
 *
 * **Identity is per call.** Omitting a session keeps the API's ambient
 * identity. A collaborating agent deliberately claims a stable session key
 * and supplies it on subsequent calls. Resources use ambient identity; they
 * never borrow the most recently used tool session. No process-global actor
 * or environment switch exists here.
 *
 * **Errors are answers, not exceptions.** A tool that throws gives the calling
 * model a stack trace; a tool that returns `isError` with a sentence gives it
 * something to act on. `@isocan/api` already types its refusals — an
 * unreachable daemon is an `ApiError` with a code rather than a bare
 * `TypeError` — so the sentence is available and this file's job is to pass
 * it through rather than to invent one.
 */

/** How a home is reached, injected so a test can hand over a live one without
 * this file knowing how a connection is made. Called per tool invocation
 * rather than held: a daemon that restarts under a long-lived MCP server must
 * not leave every tool broken until somebody notices. */
export interface ServerDeps {
  /** A feedback call's signal must reach the connection's setup HTTP too. */
  home: (identity?: ExplicitIdentity, signal?: AbortSignal) => Promise<Home>;
  /** Explicit claim uses the same durable registry as CLI identity --session. */
  claim?: (identity: ExplicitIdentity, name: string) => Promise<Actor>;
  /** Reported on `initialize`, so a host can say which build it is talking
   * to. */
  version?: string;
  /**
   * **The modules loaded where this server runs**, each with the tools its
   * `cli.ts` declares (`docs/projects/modules/mcp.md`). `isocan mcp` hands
   * over the CLI's own registry — build-time and runtime modules alike — so
   * the tool list is the verb list, by construction rather than by a second
   * list kept in step. Absent, the sixteen built-ins are the whole surface.
   */
  modules?: readonly McpModule[];
}

/** The MCP-shaped answer for a value: JSON in a text block, which is what
 * every host can render and every model can read. `structuredContent` rides
 * along for hosts that prefer it — the same fact twice is the protocol's own
 * arrangement, not a duplication of ours. */
function ok(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
    structuredContent: value as Record<string, unknown>,
  };
}

/** A refusal the caller can act on. `isError` is what tells the model this is
 * a result to read rather than a value to use. */
function refused(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

/** Every tool's body runs inside this: one place that turns a typed refusal
 * into a readable one, so no handler carries its own try/catch and none can
 * forget to. */
async function answering(body: () => Promise<unknown>) {
  try {
    return ok(await body());
  } catch (err) {
    return refused(err);
  }
}

/**
 * The canvas a tool means.
 *
 * Absent is not an error and not "all of them": it is **this directory's
 * canvas**, resolved exactly the way every CLI command resolves it — the
 * marker walk, the home default, the only-one rule. An MCP server launched in
 * a project directory therefore answers about that project's canvas with no
 * argument at all, which is the case worth making free.
 */
const canvasArg = {
  session: z.string().trim().min(1).max(256).optional().describe("An explicitly claimed caller session key. Omit to use the machine's ambient identity. Never inferred from clientInfo."),
  canvas: z
    .string()
    .optional()
    .describe(
      "Canvas id or a unique title prefix. Omit for the canvas bound to the directory the server was started in.",
    ),
};

/** The same admitted canvas JSON through tools and resources. */
async function canvasRead(handle: CanvasHandle, group?: string, recursive?: boolean) {
  const items = await handle.items({ in: group, recursive });
  return {
    canvas: { id: handle.record.id, title: handle.record.title },
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      kind: item.kind,
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
      containerId: item.containerId ?? null,
      ...(item.groupLayout ? { groupLayout: item.groupLayout } : {}),
    })),
  };
}

/**
 * Build the server, without attaching it to anything.
 *
 * Separate from `serveStdio` so the tools can be driven by a real MCP client
 * over an in-memory transport — no subprocess, no pipes — which is what
 * `test/tools.test.ts` does. A server that could only be reached by spawning
 * it would be tested through a keyhole, and the tool list, the JSON shape and
 * the refusals are exactly the things worth asserting directly.
 */
/** Concise 1-line MCP initialize instructions so hosts materialize `instructions.md` without Turn-1 ENOENT (OS1 `9ab79c4e`). */
export const ISOCAN_MCP_INSTRUCTIONS =
  "Isocan canvas server: call claim_agent first to obtain a session key and pass it on edits; run `isocan --agent-help` for canvas conventions.";

export function createServer(deps: ServerDeps): McpServer {
  const server = new McpServer(
    {
      name: "isocan",
      version: deps.version ?? "0.1.0",
    },
    {
      instructions: ISOCAN_MCP_INSTRUCTIONS,
    },
  );

  const identityOf = (session?: string): ExplicitIdentity | undefined => session === undefined ? undefined : { session, harness: "mcp" };
  const homeOf = async (session?: string, intent: "read" | "edit" = "read", signal?: AbortSignal) => {
    const home = await deps.home(identityOf(session), signal);
    signal?.throwIfAborted();
    return home.withSourcePolicy(session === undefined ? { mode: "exclude" } : { mode: "direct", actorId: home.actor.id, intent }, signal);
  };
  const canvasOf = async (ref?: string, session?: string, intent: "read" | "edit" = "read", signal?: AbortSignal) => (await homeOf(session, intent, signal)).canvas(ref);

  server.registerTool(
    "list_canvases",
    {
      title: "List canvases",
      description:
        "The canvases discoverable to this caller, with id and title. Start here when you do not know which canvas the work is on.",
      inputSchema: { session: canvasArg.session },
    },
    async ({ session }, extra) =>
      answering(async () => {
        const home = await homeOf(session, "read", extra.signal);
        // `ctx` is the API's own public handle to the client; a listing is
        // the one read `Home` does not wrap, and reaching through it beats
        // widening the API surface for a single caller.
        const canvases = await home.ctx.client.listCanvases();
        return {
          you: home.actor.name,
          canvases: canvases.map((c) => ({ id: c.id, title: c.title })),
        };
      }),
  );

  server.registerTool(
    "read_canvas",
    {
      title: "Read a canvas",
      description:
        "What is on a canvas: every item with its id, title, kind and position. Pass graph: true for the full context graph (with edges, clusters, stations, leases, Follow-Me view, and suggestedFreeRegions).",
      inputSchema: {
        ...canvasArg,
        in: z.string().optional().describe("Read direct members of this canvas group (or legacy sheet)."),
        recursive: z.boolean().optional().describe("Include nested descendants of the named group."),
        graph: z.boolean().optional().describe("Return the structured context graph and rendered text (Open Stitch Phase 2A)."),
        nav: z.boolean().optional().describe("With graph: true, emit the compact navigation index mode."),
      },
    },
    async ({ canvas, session, in: group, recursive, graph, nav }, extra) =>
      answering(async () => {
        const handle = await canvasOf(canvas, session, "read", extra.signal);
        if (graph) {
          const snapshot = await handle.ctx.client.snapshot(handle.id, extra.signal);
          const [sessions, leaseRes] = await Promise.all([
            handle.ctx.client.listSessions(handle.id).catch(() => []),
            handle.ctx.client.leases(handle.id).catch(() => ({ leases: [] })),
          ]);
          const built = buildContextGraph(snapshot, {
            presence: sessions,
            leases: leaseRes.leases,
            mode: nav ? "nav" : "full",
          });
          return { ...built, rendered: renderContextGraph(built) };
        }
        return canvasRead(handle, group, recursive);
      }),
  );

  server.registerTool("read_context", {
    title: "Read complete context",
    description: "The complete context manifest: hierarchy, original selected roots, included/excluded/unavailable counts and exact source/visual versions. Supply thread and comment to read a frozen request; otherwise read current roots or ambient pins. This never sends a message.",
    annotations: { readOnlyHint: true },
    inputSchema: { ...canvasArg, roots: z.array(z.string()).optional(), in: z.string().optional(), includeExcluded: z.boolean().optional(), thread: z.string().optional(), comment: z.string().optional() },
  }, async ({ canvas, session, roots, in: group, includeExcluded, thread, comment }, extra) => answering(async () => {
    const handle = await canvasOf(canvas, session, "read", extra.signal);
    if (thread !== undefined || comment !== undefined) {
      if (!thread || !comment) throw new Error("frozen context needs both thread and comment");
      if (roots !== undefined || group !== undefined || includeExcluded !== undefined) throw new Error("a saved request already fixes its roots and exclusion policy");
      return handle.contextOfComment(thread, comment);
    }
    return handle.context({ rootIds: roots, in: group, includeExcluded });
  }));

  server.registerTool("read_context_content", {
    title: "Read saved context content",
    description: "Read one exact version from a saved message's context, even after its live item changes or is deleted. Returns a bounded byte page with progress, exclusion/unavailability reasons, and UTF-8 or lossless base64. Follow nextOffset until null; source and visual are separate faces. Access refusal is an error, never reported as missing content.",
    annotations: { readOnlyHint: true },
    inputSchema: { ...canvasArg, thread: z.string(), comment: z.string(), item: z.string(), face: z.enum(["source", "visual"]).optional(), offset: z.number().int().min(0).optional(), limit: z.number().int().min(1).max(262144).optional() },
  }, async ({ canvas, session, thread, comment, item, face, offset, limit }, extra) => answering(async () => {
    return (await canvasOf(canvas, session, "read", extra.signal)).contextItem(thread, comment, item, { face, offset, limit });
  }));

  server.registerTool(
    "read_item",
    {
      title: "Read an item",
      description:
        "One item's own content — the text of a note, the source of a document. Ids come from read_canvas.",
      inputSchema: { ...canvasArg, item: z.string().describe("The item id (itm_…).") },
    },
    async ({ canvas, session, item }, extra) =>
      answering(async () => {
        const handle = await canvasOf(canvas, session, "read", extra.signal);
        return handle.item(item);
      }),
  );

  server.registerTool(
    "read_threads",
    {
      title: "Read the conversation",
      description:
        "The comment threads on a canvas — what people and agents have said, and what is still unanswered. Pass `summary: true` for a bounded, scrubbed, fenced chronological turn digest.",
      inputSchema: {
        ...canvasArg,
        summary: z.boolean().optional().describe("When true, return a scrubbed, fenced chronological turn summary capped at 15 KiB instead of raw threads."),
        limit: z.number().int().min(1).max(200).optional().describe("With `summary: true`: maximum recent turns to include (default 80)."),
      },
    },
    async ({ canvas, session, summary, limit }, extra) =>
      answering(async () => {
        const handle = await canvasOf(canvas, session, "read", extra.signal);
        const threads = await handle.threads();
        if (summary) {
          return summarizeThreadsForMcp(threads as readonly ThreadLike[], { limit });
        }
        return { threads };
      }),
  );

  server.registerTool(
    "read_activity",
    {
      title: "What has been going on",
      description:
        "Recent activity on a canvas, newest first — who did what. Read this before starting work, to find out what happened while you were not here.",
      inputSchema: {
        ...canvasArg,
        limit: z.number().int().min(1).max(100).optional().describe("How many entries (default 10)."),
      },
    },
    async ({ canvas, session, limit }, extra) =>
      answering(async () => {
        const handle = await canvasOf(canvas, session, "read", extra.signal);
        return { activity: await handle.activity(limit ?? 10) };
      }),
  );

  server.registerTool(
    "who",
    {
      title: "Who is on this canvas",
      description:
        "The people and agents this canvas knows, and how to address them. Names here are what an @mention resolves against.",
      inputSchema: canvasArg,
    },
    async ({ canvas, session }, extra) =>
      answering(async () => {
        const handle = await canvasOf(canvas, session, "read", extra.signal);
        return { who: await handle.who() };
      }),
  );

  const summary = async (handle: CanvasHandle, personal = false) => ({ layers: await handle.contextSummary(
    deps.version ? { guideVersion: deps.version } : {},
    { personal: personal ? { actorId: handle.ctx.actor.id } : "exclude" },
  ) });
  server.registerTool("read_context_summary", {
    title: "Read layered context",
    description: "The live Context view: local and inherited sources, plus authorized personal summaries for an explicit session. Ambient calls omit personal memory. Includes pins, exclusions, overrides, staleness and unavailable-source reasons; distinct from frozen requests, and marks nothing seen.",
    annotations: { readOnlyHint: true }, inputSchema: canvasArg,
  }, async ({ canvas, session }, extra) => answering(async () => summary(await canvasOf(canvas, session, "read", extra.signal), session !== undefined)));

  server.registerTool("read_personal_context", {
    title: "Read current personal context",
    description: "Read the current design and pinned pieces from one personal link on the destination canvas, with owner and source provenance. Requires an explicitly claimed session authorized as the owner or a delegated agent; consent is rechecked on every call. Text is bounded to 65,536 bytes per piece with explicit truncation. Follow nextCursor for more pieces. Includes no Chat or history and does not change frozen requests.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      canvas: canvasArg.canvas,
      session: canvasArg.session.unwrap().describe("Your explicitly claimed MCP session key. Required; ambient identity is never used."),
      item: z.string().trim().min(1).describe("The concrete personal link item id on the destination canvas, not an item inside the private source."),
      cursor: z.string().optional().describe("The nextCursor returned by the previous page of this current contribution set."),
      limit: z.number().int().min(1).max(64).optional().describe("Maximum pieces per page (1–64, default 16); this is not a byte limit."),
    },
  }, async ({ canvas, session, item, cursor, limit }, extra) => answering(async () => {
    const handle = await canvasOf(canvas, session, "read", extra.signal);
    extra.signal.throwIfAborted();
    return handle.ctx.client.readPersonal(handle.id, {
      actorId: handle.ctx.actor.id, itemId: item, mode: "content",
      ...(cursor === undefined ? {} : { cursor }), ...(limit === undefined ? {} : { limit }),
    }, extra.signal);
  }));

  server.registerTool("claim_agent", {
    title: "Claim an agent session",
    description: "Deliberately claim a name under a stable caller-supplied session key. Use that key on later calls; restarting MCP preserves the claim. A missing claim never falls back to the person's identity.",
    inputSchema: { session: canvasArg.session.unwrap(), name: z.string().trim().min(1).max(100) },
  }, async ({ session, name }) => answering(async () => {
    if (!deps.claim) throw new Error("This MCP connection does not support session claims.");
    return { session, actor: await deps.claim(identityOf(session)!, name) };
  }));
  const content = z.string().max(1_048_576).describe("Text/source content for this item, at most 1,048,576 characters.");
  const contextArgs = { roots: z.array(z.string()).optional(), in: z.string().optional(), includeExcluded: z.boolean().optional() };
  server.registerTool("create_item", {
    title: "Create an item",
    description: "Create an attributed item from text or source content. Supply your claimed session to act as that agent; optional group insertion remains one atomic canvas act.",
    inputSchema: { ...canvasArg, content, mime: z.string().min(1).default("text/markdown"), title: z.string().optional(), in: z.string().optional() },
  }, async ({ canvas, session, content, mime, title, in: group }, extra) => answering(async () => (await canvasOf(canvas, session, "edit", extra.signal)).add({ content, mime, ...(title === undefined ? {} : { title }), ...(group === undefined ? {} : { in: group }) })));
  server.registerTool("edit_item", {
    title: "Edit an item",
    description: "Create a new attributed version of an existing item from text/source content. Prior versions remain available; supply your deliberate session key to write as that agent.",
    inputSchema: { ...canvasArg, item: z.string(), content, mime: z.string().optional() },
  }, async ({ canvas, session, item, content, mime }, extra) => answering(async () => (await canvasOf(canvas, session, "edit", extra.signal)).edit(item, { content, ...(mime === undefined ? {} : { mime }) })));
  server.registerTool("post_comment", {
    title: "Post a comment",
    description: "Post an attributed comment on an item, or in the canvas Chat when item is omitted. Mentions use the shared CLI address rules; roots can freeze exact context for the request.",
    inputSchema: { ...canvasArg, ...contextArgs, item: z.string().optional(), message: z.string().min(1).max(65536) },
  }, async ({ canvas, session, item, message, roots, in: group, includeExcluded }, extra) => answering(async () => {
    const handle = await canvasOf(canvas, session, "edit", extra.signal);
    const options = { rootIds: roots, in: group, includeExcluded };
    return item ? handle.comment(item, message, options) : handle.notify(message, options);
  }));
  server.registerTool("reply_comment", {
    title: "Reply in a thread",
    description: "Reply as the selected caller identity in an existing thread. Mentions and thread participation determine who receives feedback, using the same rules as CLI comments.",
    inputSchema: { ...canvasArg, ...contextArgs, thread: z.string(), message: z.string().min(1).max(65536) },
  }, async ({ canvas, session, thread, message, roots, in: group, includeExcluded }, extra) => answering(async () => (await canvasOf(canvas, session, "edit", extra.signal)).reply(thread, message, { rootIds: roots, in: group, includeExcluded })));
  server.registerTool("wait_for_feedback", {
    title: "Wait for addressed feedback",
    description: "Wait up to 60 seconds for mentions, Chat messages or participating-thread replies addressed to this identity. Return and resume the cursor, including irrelevant traffic; timeout/cancellation ends the poll. Marks nothing seen and advertises no presence.",
    annotations: { readOnlyHint: true },
    inputSchema: { ...canvasArg, cursor: z.number().int().nonnegative().optional(), timeoutMs: z.number().int().min(1).max(60000).default(30000) },
  }, async ({ canvas, session, cursor, timeoutMs }, extra) => answering(() => waitForResolvedFeedback(async (signal) => {
    const home = await homeOf(session, "read", signal);
    signal.throwIfAborted();
    const handle = await home.canvas(canvas);
    signal.throwIfAborted();
    return { client: handle.ctx.client, canvasId: handle.id, actor: handle.ctx.actor };
  }, { ...(cursor === undefined ? {} : { since: cursor }), timeoutMs, signal: extra.signal })));

  /**
   * **Module tools, after the built-ins** (`docs/projects/modules/mcp.md`).
   *
   * Each is registered under `<module>_<verb>` with the built-ins' `session`
   * and `canvas` arguments spliced in front of its own, and its body runs
   * inside the same `answering` — so a refusal reads the same, the identity
   * rule is the same, and the source policy is the same, because the handle
   * it is given came through the same `canvasOf`. A collision — with a
   * built-in, with another module, or with the two reserved arguments — is
   * refused when the server is built, not discovered by a model mid-call.
   */
  const taken = new Set<string>(BUILT_IN_TOOLS);
  for (const module of deps.modules ?? []) {
    for (const tool of module.tools) {
      const name = moduleToolName(module, tool);
      if (taken.has(name)) throw new Error(`module ${module.name} declares an MCP tool ${name}, and that name is already taken`);
      for (const reserved of ["session", "canvas"] as const) {
        if (reserved in tool.inputSchema) throw new Error(`module tool ${name} redeclares "${reserved}", which every tool gets from the server`);
      }
      taken.add(name);
      const intent = tool.readOnly ? "read" : "edit";
      server.registerTool(
        name,
        {
          ...(tool.title === undefined ? {} : { title: tool.title }),
          description: tool.description,
          ...(tool.readOnly ? { annotations: { readOnlyHint: true } } : {}),
          inputSchema: { ...canvasArg, ...tool.inputSchema },
        },
        async (args: Record<string, unknown>, extra) =>
          answering(async () => {
            const keyCheck = validateArgKeys(args);
            if (!keyCheck.ok) {
              throw new Error(`rejected MCP arguments for ${name}: ${keyCheck.reason ?? "invalid argument keys"}`);
            }
            const { session, canvas, ...own } = args as { session?: string; canvas?: string } & Record<string, unknown>;
            const host: McpToolHost = {
              canvas: () => canvasOf(canvas, session, intent, extra.signal),
              home: () => homeOf(session, intent, extra.signal),
              session,
              signal: extra.signal,
            };
            return tool.run(own, host);
          }),
      );
    }
  }

  for (const kind of ["canvas", "context"] as const) {
    const uriFor = (id: string) => `isocan://canvas/${encodeURIComponent(id)}${kind === "context" ? "/context" : ""}`;
    server.registerResource(kind, new ResourceTemplate(`isocan://canvas/{id}${kind === "context" ? "/context" : ""}`, {
      list: async (extra) => ({ resources: (await (await homeOf(undefined, "read", extra.signal)).ctx.client.listCanvases()).map((canvas) => ({ uri: uriFor(canvas.id), name: `${canvas.title} — ${kind}`, mimeType: "application/json" })) }),
    }), { mimeType: "application/json", description: `Current ${kind} JSON using ambient identity and ordinary canvas admission; explicit agent sessions are selected per tool call.` }, async (uri, { id }, extra) => {
      if (typeof id !== "string") throw new Error("a single canvas id is required");
      const handle = await canvasOf(id, undefined, "read", extra.signal);
      const value = kind === "context" ? await summary(handle) : await canvasRead(handle);
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(value, null, 2) }] };
    });
  }
  return server;
}

/**
 * Connect an in-memory MCP client to `createServer` and return the advertised
 * `tools/list` catalog and initialize `instructions` without touching any home.
 */
export async function inspectMcpCatalog(modules: readonly McpModule[] = []): Promise<{
  readonly tools: Awaited<ReturnType<Client["listTools"]>>["tools"];
  readonly instructions: string | undefined;
}> {
  const server = createServer({
    home: async () => {
      throw new Error("tools/list must not touch the home");
    },
    modules,
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "isocan-catalog-inspect", version: "0.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    const { tools } = await client.listTools();
    return { tools, instructions: client.getInstructions() };
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

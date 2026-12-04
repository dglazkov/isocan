import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import {
  adoptIdentity,
  fileBadgeStore,
  gatewayBaseFor,
  homeAuthFor,
  packageBin,
  packageRoot,
  paths_exports,
  plausibleSha,
  readConfigFile,
  upgradeVerdict,
  writeIdentityActor,
  writeIdentityName
} from "./chunk-DYTDYHBT.mjs";
import {
  readCanvasDesignAudit,
  repairDesignScreen
} from "./chunk-HHGJX3GQ.mjs";
import {
  questionnaireFailureStatus,
  readInheritedCanvases,
  readLayeredContext
} from "./chunk-VZHKN2DP.mjs";
import {
  DaemonRoutes,
  platformFetch
} from "./chunk-DLXHD6PW.mjs";
import {
  ApiError,
  BADGE_ENDED,
  GROUP_DEFAULT_SIZE,
  PLACEMENT_GAP,
  agentOwnerMessage,
  atLeast,
  captureGroupExpectations,
  elapsedLabel,
  groupArrangeAction,
  groupChildren,
  groupContentBox,
  groupCopyAction,
  groupCopySource,
  groupDescendants,
  groupFitAction,
  groupGridAction,
  groupRemoveAction,
  groupResizeBox,
  groupSelectionRoots,
  groupStackAction,
  groupWrapAction,
  harnessOf,
  isAgentHarness,
  isGroupItem,
  isLoopbackBase,
  normalizeHomeUrl,
  resolveGroupOperation,
  runWithRetryMark,
  visualFaceOf
} from "./chunk-VDG6B63E.mjs";
import {
  newItemId,
  newOpId,
  newVersionId
} from "./chunk-5NDVMWWX.mjs";

// packages/api/src/canvas-groups.ts
import { createHash } from "node:crypto";

// packages/api/src/copy-bytes.ts
function copyFaces(items) {
  const faces = /* @__PURE__ */ new Map();
  for (const item of items) {
    const version = item.versions.find((entry) => entry.id === item.currentVersionId);
    if (!version) continue;
    faces.set(version.blobHash, version);
    const visual = visualFaceOf(version);
    faces.set(visual.blobHash, visual);
    if (version.faces) {
      for (const named of Object.values(version.faces)) {
        if (!named) continue;
        faces.set(named.blobHash, {
          blobHash: named.blobHash,
          mimeType: named.mimeType,
          filename: named.filename ?? version.filename
        });
      }
    }
  }
  return [...faces.values()];
}
async function transferCopyFaces(io, faces, options) {
  for (const face of faces) {
    options.signal?.throwIfAborted();
    const bytes = await io.downloadBlob(face.blobHash, options.signal);
    options.signal?.throwIfAborted();
    if (await io.digest(bytes, options.signal) !== face.blobHash) throw new Error(`copy could not verify saved bytes ${face.blobHash}`);
    options.signal?.throwIfAborted();
    if (!options.upload) continue;
    const uploaded = await io.uploadBlob(bytes, face.mimeType, face.filename, options.signal);
    if (uploaded.blobHash !== face.blobHash) throw new Error("copied blob upload hash disagreed with its bytes");
  }
}

// packages/api/src/canvas-group-access.ts
var LEGACY_CANVAS_GUIDANCE = "canvas groups are not enabled on this legacy canvas; preview conversion with `isocan canvas group migrate --dry-run`, then apply it with `isocan canvas group migrate`. Existing areas remain readable with `isocan area ls`.";
var NEEDS_EDIT_GUIDANCE = "editing this canvas requires edit access; groups can still be listed and inspected";
function assertGroupDestination(state, edit) {
  if (state.project.groupMode !== "groups") throw new Error(LEGACY_CANVAS_GUIDANCE);
  if (edit && state.capability && !atLeast(state.capability, "edit")) throw new Error(NEEDS_EDIT_GUIDANCE);
  return state;
}

// packages/api/src/canvas-groups.ts
function nodeCopyBytes(client, sourceCanvasId, destinationCanvasId) {
  return {
    downloadBlob: (hash, signal) => client.downloadBlob(sourceCanvasId, hash, signal),
    uploadBlob: (bytes, mimeType, filename, signal) => client.uploadBlob(destinationCanvasId, bytes, mimeType, filename, signal),
    digest: async (bytes) => createHash("sha256").update(bytes).digest("hex")
  };
}
function box(item) {
  return item ? { x: item.x, y: item.y, width: item.width, height: item.height } : null;
}
function resolveCanvasGroupRef(canvas, ref, groupOnly = false) {
  const all = Object.values(canvas.items).filter((item) => !groupOnly || isGroupItem(item));
  const exact = all.find((item) => item.id === ref);
  if (exact) return exact;
  const needle = ref.trim().toLowerCase();
  const matches = needle ? all.filter((item) => item.id.toLowerCase().startsWith(needle) || item.title.toLowerCase().startsWith(needle)) : [];
  if (matches.length === 1) return matches[0];
  const noun = groupOnly ? "canvas group" : "item";
  if (matches.length === 0) throw new Error(`no ${noun} called ${JSON.stringify(ref)} \u2014 isocan canvas group ls lists groups`);
  throw new Error(`ambiguous ${noun} ${JSON.stringify(ref)}; use an ID:
${matches.map((item) => `  ${item.id}  ${item.title}`).join("\n")}`);
}
function view(canvas, item, recursive) {
  const direct = groupChildren(canvas, item.id);
  const descendants = groupDescendants(canvas, item.id);
  return { id: item.id, title: item.title, description: item.description, parentId: item.containerId ?? null, directMemberIds: direct.map((child) => child.id), directCount: direct.length, descendantCount: descendants.length, outerBox: box(item), contentBox: groupContentBox(item), layout: item.groupLayout ?? {}, stacked: item.groupLayout?.display === "stack", members: (recursive ? descendants : direct).map((child) => ({ id: child.id, title: child.title, parentId: child.containerId ?? null, kind: child.properties.kind ?? null })) };
}
var CanvasGroups = class {
  constructor(client, canvasId, identity) {
    this.client = client;
    this.canvasId = canvasId;
    this.identity = identity;
  }
  client;
  canvasId;
  identity;
  /** Read the writer's plan; applying names its exact revision and never runs
   * geometric membership against a cached client snapshot. */
  async migrate(options = {}) {
    if (options.expectedRevision !== void 0 && (!Number.isSafeInteger(options.expectedRevision) || options.expectedRevision < 0)) throw new Error("migration revision must be a non-negative integer");
    const preview = await this.client.groupMigrationPreview(this.canvasId);
    if (preview.status === "already-groups") return { ...preview, dryRun: !!options.dryRun };
    if (options.expectedRevision !== void 0 && options.expectedRevision !== preview.revision) throw new Error(`migration preview changed: expected revision ${options.expectedRevision}, now ${preview.revision}; run canvas group migrate --dry-run again`);
    if (options.dryRun) return { ...preview, dryRun: true };
    const actor = typeof this.identity === "function" ? this.identity() : this.identity;
    const response = await this.client.changeGroup(this.canvasId, actor, { kind: "migrate", expectedRevision: preview.revision }, options.opId ?? newOpId(), "legacy");
    return { ...preview, dryRun: false, seq: response.seq, envelope: response.envelope };
  }
  async read(edit = false) {
    const state = await this.client.snapshot(this.canvasId);
    return assertGroupDestination(state, edit);
  }
  /** Listing reads explicit group identities, including valid empty groups. */
  async list() {
    const state = await this.read();
    return Object.values(state.canvas.items).filter(isGroupItem).sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id)).map((item) => view(state.canvas, item, false));
  }
  /** Recursive inspection expands descendants without changing anybody's selection. */
  async show(ref, recursive = false) {
    const state = await this.read();
    return view(state.canvas, resolveCanvasGroupRef(state.canvas, ref, true), recursive);
  }
  /** An empty named frame is one creation; its card bytes are uploaded only after validation. */
  async new(title, options = {}) {
    return this.create(title, [], options);
  }
  /** Wrapping preserves positions and lets the shared writer assign the lowest common parent. */
  async wrap(refs, title, options = {}) {
    if (!refs.length) throw new Error("wrap needs at least one item");
    return this.create(title, refs, options);
  }
  async create(title, refs, options) {
    const state = await this.read(true);
    if (!title.trim()) throw new Error("a canvas group needs a title");
    const content = Buffer.from(options.note?.trim() ? options.note : "\n", "utf8");
    const all = Object.values(state.canvas.items);
    const at = options.at ?? { x: all.length ? Math.max(...all.map((item) => item.x + item.width)) + PLACEMENT_GAP : 0, y: all.length ? Math.min(...all.map((item) => item.y)) : 0 };
    const creation = { id: newItemId(), title: title.trim(), description: options.note ?? "", version: { id: newVersionId(), blobHash: createHash("sha256").update(content).digest("hex"), mimeType: "text/markdown", filename: "group.md", size: content.length }, box: { ...at, ...GROUP_DEFAULT_SIZE, ...options.size }, layout: { briefHeight: options.note?.trim() ? 120 : 0 }, ...options.properties ? { properties: options.properties } : {} };
    const ids = refs.map((ref) => resolveCanvasGroupRef(state.canvas, ref).id);
    const action = ids.length ? groupWrapAction(state.canvas, creation, ids) : { kind: "create", group: creation };
    return this.perform(state, action, !!options.dryRun, content);
  }
  /** Add and move-between-groups are one reparent intent, optionally placing the new members. */
  async add(group, refs, options = {}) {
    const state = await this.read(true);
    const parent = resolveCanvasGroupRef(state.canvas, group, true);
    return this.perform(state, { kind: "reparent", containerId: parent.id, itemIds: refs.map((ref) => resolveCanvasGroupRef(state.canvas, ref).id), place: !!options.place, ...options.cell ? { cell: options.cell } : {}, ...options.groupPlacement ? { groupPlacement: options.groupPlacement } : {} }, !!options.dryRun);
  }
  /** Move one root and its placement unit, with the dependency capture made before the write. */
  async move(ref, destination, options = {}) {
    const state = await this.read(true);
    const item = resolveCanvasGroupRef(state.canvas, ref);
    const by = "by" in destination ? destination.by : { x: destination.at.x - item.x, y: destination.at.y - item.y };
    return this.perform(state, { kind: "transform", itemIds: [item.id], by, expected: captureGroupExpectations(state, [item.id]) }, !!options.dryRun);
  }
  /** Several roots to absolute positions in one act: one plan, one undo, and no
   * sibling's move can make another's expectations stale. */
  async moveMany(targets, options = {}) {
    const state = await this.read(true);
    const moves = targets.map(({ ref, at }) => ({ itemId: resolveCanvasGroupRef(state.canvas, ref).id, ...at }));
    return this.perform(state, { kind: "transform", moves, expected: captureGroupExpectations(state, moves.map((move) => move.itemId)) }, !!options.dryRun);
  }
  /** Scale the group's native frames and attached marks, keeping the named corner fixed. */
  async resize(ref, size, options = {}) {
    const state = await this.read(true);
    const item = resolveCanvasGroupRef(state.canvas, ref);
    return this.perform(state, { kind: "transform", itemId: item.id, box: groupResizeBox(item, size, options.anchor), ...options.anchor ? { anchor: options.anchor } : {}, expected: captureGroupExpectations(state, [item.id]) }, !!options.dryRun);
  }
  /** Frame edits never scale children. Fitting several groups still produces one record. */
  async frame(refs, options = {}) {
    const state = await this.read(true);
    const items = (typeof refs === "string" ? [refs] : refs).map((ref) => resolveCanvasGroupRef(state.canvas, ref, true));
    if (!items.length) throw new Error("frame needs at least one group");
    if (options.fit && (options.at || options.size)) throw new Error("fit and an explicit frame are separate choices");
    if (options.fit) return this.perform(state, { kind: "frame", itemIds: items.map((item) => item.id), fit: true }, !!options.dryRun);
    if (items.length !== 1 || !options.at && !options.size) throw new Error("an explicit frame needs one group and --at or --size");
    return this.perform(state, { kind: "frame", itemId: items[0].id, box: { ...box(items[0]), ...options.at, ...options.size }, expected: captureGroupExpectations(state, [items[0].id]) }, !!options.dryRun);
  }
  async layout(ref, layout, options = {}) {
    const state = await this.read(true);
    const item = resolveCanvasGroupRef(state.canvas, ref, true);
    return this.perform(state, { kind: "layout", itemId: item.id, layout: { ...item.groupLayout, ...layout }, ...options.tidy ? { tidy: true } : {} }, !!options.dryRun);
  }
  /** Stack a group into a pile, or spread it back: the browser's act (`groupStackAction`), one undo, no member moved. */
  async stack(ref, stacked, options = {}) {
    const state = await this.read(true);
    const item = resolveCanvasGroupRef(state.canvas, ref, true);
    return this.perform(state, groupStackAction(item, stacked), !!options.dryRun);
  }
  /** Grid counts and optional names use the same saved layout, and the same act, as the browser (`groupGridAction`). */
  async grid(ref, counts, options = {}) {
    const state = await this.read(true);
    const item = resolveCanvasGroupRef(state.canvas, ref, true);
    return this.perform(state, groupGridAction(item, counts, options), !!options.dryRun);
  }
  async arrange(refs, arrangement, options = {}) {
    const state = await this.read(true);
    const ids = refs.map((ref) => resolveCanvasGroupRef(state.canvas, ref).id);
    return this.perform(state, groupArrangeAction(state, ids, arrangement), !!options.dryRun);
  }
  /** Sized content updates reserve headers and transform geometry in the same accepted record. */
  async update(ref, update, options = {}) {
    const state = await this.read(true);
    const item = resolveCanvasGroupRef(state.canvas, ref);
    return this.perform(state, { kind: "content", operation: { type: "item.update", itemId: item.id, ...update } }, !!options.dryRun);
  }
  /** Native leaf fitting and frame-only group fitting share one bounded writer act. */
  async fit(targets, options = {}) {
    const state = await this.read(true);
    return this.perform(state, groupFitAction(state, targets.map((target) => ({ ...target, itemId: resolveCanvasGroupRef(state.canvas, target.itemId).id }))), !!options.dryRun);
  }
  /** Remove promotes each root one level; mixed-parent selections still use one undoable act. */
  async remove(refs, options = {}) {
    const state = await this.read(true);
    return this.perform(
      state,
      groupRemoveAction(
        state.canvas,
        refs.map((ref) => resolveCanvasGroupRef(state.canvas, ref).id),
        !!options.toRoot,
        !!options.placeOutside
      ),
      !!options.dryRun
    );
  }
  /** Dissolve frames while preserving their children; frame-attached marks follow the frame to trash. */
  async ungroup(refs, options = {}) {
    const state = await this.read(true);
    return this.perform(state, { kind: "ungroup", itemIds: refs.map((ref) => resolveCanvasGroupRef(state.canvas, ref, true).id) }, !!options.dryRun);
  }
  /** Freeze the selected source graph, upload every face, then submit one creation. */
  async copyFrom(sourceCanvasId, refs, options = {}) {
    const sourceState = await this.client.snapshot(sourceCanvasId);
    const source = groupCopySource(sourceCanvasId, sourceState.canvas, refs.map((ref) => resolveCanvasGroupRef(sourceState.canvas, ref).id));
    if (!source.items.length) throw new Error("copy needs at least one item");
    const state = await this.read(true);
    const parent = options.in !== void 0 ? resolveCanvasGroupRef(state.canvas, options.in, true).id : null;
    const action = groupCopyAction(source, this.canvasId, { newItemId, newVersionId, containerId: parent, ...options.at ? { at: options.at } : {}, ...options.cell ? { cell: options.cell } : {} });
    if (options.properties) {
      for (const item of action.items) if (action.rootIds.includes(item.id)) item.properties = { ...item.properties, ...options.properties };
    }
    await this.perform(state, action, true);
    if (!options.dryRun) await transferCopyFaces(nodeCopyBytes(this.client, sourceCanvasId, this.canvasId), copyFaces(source.items), { upload: sourceCanvasId !== this.canvasId });
    return this.perform(state, action, !!options.dryRun);
  }
  async perform(state, action, dryRun, content) {
    const actor = typeof this.identity === "function" ? this.identity() : this.identity;
    const opId = newOpId();
    const stamp = { actor, ts: (/* @__PURE__ */ new Date()).toISOString(), opId };
    const resolved2 = resolveGroupOperation(state, { type: "group.change", action }, stamp);
    if (resolved2.action.kind !== "apply") throw new Error("group request did not resolve");
    let change = resolved2.action.change;
    let response;
    if (!dryRun) {
      if (action.kind === "create" && content) {
        const uploaded = await this.client.uploadBlob(this.canvasId, content, action.group.version.mimeType, action.group.version.filename);
        if (uploaded.blobHash !== action.group.version.blobHash) throw new Error("group card upload hash disagreed with its bytes");
      }
      response = await this.client.changeGroup(this.canvasId, actor, action, opId, state.project.groupMode ?? "legacy");
      const written = response.envelope.op;
      if (written.type !== "group.change" || written.action.kind !== "apply") throw new Error("writer did not return the resolved group change");
      change = written.action.change;
    }
    const facts = new Map(change.expected.map((row) => [row.itemId, row.facts]));
    const relation = { ...state.canvas, items: { ...state.canvas.items } };
    for (const row of change.expected) if (row.location === "live" && row.facts) {
      const before = row.facts;
      relation.items[row.itemId] = { ...state.canvas.items[row.itemId], id: row.itemId, ...before, properties: { ...before.kind ? { kind: before.kind } : {}, ...before.annotates ? { annotates: before.annotates } : {} } };
    }
    const inputIds = "itemIds" in action ? action.itemIds ?? [] : "itemId" in action ? [action.itemId] : "moves" in action ? action.moves.map((move) => move.itemId) : "targets" in action ? action.targets.map((target) => target.itemId) : action.kind === "content" ? [action.operation.itemId] : [];
    const changes = change.writes.map((write) => {
      const id = write.kind === "create" ? write.item.id : write.itemId;
      const before = facts.get(id);
      const next = write.kind === "create" ? write.item : write.kind === "trash" ? void 0 : { ...before, ...write.kind === "patch" || write.kind === "patchTrash" ? write.fields : { containerId: write.containerId } };
      const coordinates = (value) => value ? { x: value.x, y: value.y, width: value.width, height: value.height } : null;
      return { itemId: id, parentBefore: before?.containerId ?? null, parentAfter: next?.containerId ?? null, boxBefore: coordinates(before), boxAfter: coordinates(next), state: next && write.kind !== "patchTrash" ? "live" : "trash" };
    });
    return { dryRun, intent: action.kind, ...action.kind === "create" ? { itemId: action.group.id } : {}, affectedRoots: action.kind === "copy" ? action.rootIds : groupSelectionRoots(relation, inputIds), changes, constraints: { valid: true, adjustedFrameIds: changes.filter((row) => facts.get(row.itemId)?.kind === "group" && JSON.stringify(row.boxBefore) !== JSON.stringify(row.boxAfter)).map((row) => row.itemId) }, ...response ? { seq: response.seq } : {} };
  }
};

// packages/api/src/client.ts
import { promises as fs3, realpathSync } from "node:fs";
import { spawn } from "node:child_process";
import { existsSync, openSync } from "node:fs";
import path3 from "node:path";

// packages/api/src/auth-helper.ts
import { execFile } from "node:child_process";
import { createHash as createHash2 } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
var DEFAULT_TTL_SECONDS = 300;
var HELPER_TIMEOUT_MS = 1e4;
var HEADER_TOKEN_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
var CONTROL_CHAR_RE = /[\r\n\0]/;
var memoryCache = /* @__PURE__ */ new Map();
var inFlight = /* @__PURE__ */ new Map();
function authCacheKey(canonicalUrl, command) {
  return createHash2("sha256").update(JSON.stringify({ url: canonicalUrl, command })).digest("hex");
}
function parseAuthHelperOutput(stdout) {
  if (stdout.includes("\0")) {
    throw new Error("authHeaderCommand output contains control characters");
  }
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error("authHeaderCommand returned empty output");
  }
  if (trimmed.startsWith("{")) {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error("authHeaderCommand returned malformed JSON");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("authHeaderCommand JSON must be an object");
    }
    const obj = parsed;
    if (!obj.headers || typeof obj.headers !== "object" || Array.isArray(obj.headers)) {
      throw new Error("authHeaderCommand JSON must include a 'headers' object");
    }
    const headers2 = {};
    for (const [rawName, rawValue] of Object.entries(obj.headers)) {
      if (typeof rawValue !== "string") {
        throw new Error(`authHeaderCommand header "${rawName}" must be a string`);
      }
      if (CONTROL_CHAR_RE.test(rawName) || CONTROL_CHAR_RE.test(rawValue)) {
        throw new Error("authHeaderCommand header contains control characters");
      }
      const name = rawName.trim();
      const value = rawValue.trim();
      if (!name || !HEADER_TOKEN_RE.test(name) || !value) {
        throw new Error(`authHeaderCommand returned an invalid header "${rawName}"`);
      }
      headers2[name] = value;
    }
    if (Object.keys(headers2).length === 0) {
      throw new Error("authHeaderCommand returned no headers");
    }
    if (obj.expiresAt !== void 0) {
      if (typeof obj.expiresAt !== "string") {
        throw new Error("authHeaderCommand 'expiresAt' must be an ISO timestamp string");
      }
      const expiresAtMs = Date.parse(obj.expiresAt);
      if (!Number.isFinite(expiresAtMs)) {
        throw new Error("authHeaderCommand 'expiresAt' is not a valid ISO timestamp");
      }
      return { headers: headers2, expiresAtMs };
    }
    return { headers: headers2 };
  }
  const headers = {};
  const lines = stdout.replace(/\r?\n$/, "").split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    if (CONTROL_CHAR_RE.test(line)) {
      throw new Error("authHeaderCommand header contains control characters");
    }
    const colon = line.indexOf(":");
    if (colon <= 0) {
      throw new Error("authHeaderCommand output must be 'Header-Name: value' or JSON");
    }
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (!name || !HEADER_TOKEN_RE.test(name) || !value) {
      throw new Error("authHeaderCommand returned an invalid header line");
    }
    headers[name] = value;
  }
  if (Object.keys(headers).length === 0) {
    throw new Error("authHeaderCommand returned no headers");
  }
  return { headers };
}
function execHelper(command, canonicalUrl, env) {
  const [bin, ...args] = command;
  if (!bin) throw new Error("authHeaderCommand cannot be empty");
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      {
        shell: false,
        timeout: HELPER_TIMEOUT_MS,
        maxBuffer: 1024 * 1024,
        env: { ...env, ISOCAN_TARGET_URL: canonicalUrl }
      },
      (err, stdout, stderr) => {
        if (err) {
          const detail = stderr?.trim() || err.message;
          reject(
            new Error(
              `authHeaderCommand "${bin}" failed for ${canonicalUrl}: ${detail}`
            )
          );
          return;
        }
        resolve(stdout);
      }
    );
  });
}
function validCachedHeaders(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== "string") return null;
    if (CONTROL_CHAR_RE.test(k) || CONTROL_CHAR_RE.test(v)) return null;
    const name = k.trim();
    const value = v.trim();
    if (!name || !HEADER_TOKEN_RE.test(name) || !value) return null;
    out[name] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}
async function readDiskCache(home, fileKey, now) {
  const file = path.join(paths_exports.authCacheDir(home), `${fileKey}.json`);
  try {
    const raw = JSON.parse(await fs.readFile(file, "utf8"));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw;
    if (typeof record.expiresAtMs !== "number" || !Number.isFinite(record.expiresAtMs)) return null;
    if (record.expiresAtMs <= now) return null;
    const headers = validCachedHeaders(record.headers);
    if (!headers) return null;
    return { headers, expiresAtMs: record.expiresAtMs };
  } catch {
    return null;
  }
}
async function writeDiskCache(home, fileKey, entry) {
  const dir = paths_exports.authCacheDir(home);
  await fs.mkdir(dir, { recursive: true, mode: 448 });
  await fs.chmod(dir, 448).catch(() => {
  });
  const file = path.join(dir, `${fileKey}.json`);
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await fs.writeFile(tmp, `${JSON.stringify(entry)}
`, { mode: 384 });
  await fs.chmod(tmp, 384);
  await fs.rename(tmp, file);
}
async function resolveAuthHeaders(base, home, config, options = {}) {
  const command = config.authHeaderCommand;
  if (!command || command.length === 0) return {};
  const canonical = normalizeHomeUrl(base);
  const fileKey = authCacheKey(canonical, command);
  const memKey = `${path.resolve(home)}:${fileKey}`;
  const env = options.env ?? process.env;
  if (options.refresh) {
    memoryCache.delete(memKey);
    inFlight.delete(memKey);
    await fs.rm(path.join(paths_exports.authCacheDir(home), `${fileKey}.json`), { force: true }).catch(() => {
    });
  } else {
    const now = Date.now();
    const mem = memoryCache.get(memKey);
    if (mem && mem.expiresAtMs > now) {
      return { ...mem.headers };
    }
    const disk = await readDiskCache(home, fileKey, now);
    if (disk) {
      memoryCache.set(memKey, disk);
      return { ...disk.headers };
    }
    const existing = inFlight.get(memKey);
    if (existing) return { ...await existing };
  }
  const run = (async () => {
    const stdout = await execHelper(command, canonical, env);
    const parsed = parseAuthHelperOutput(stdout);
    const now = Date.now();
    const ttlMs = (config.ttlSeconds ?? DEFAULT_TTL_SECONDS) * 1e3;
    const ttlExpiresMs = now + ttlMs;
    const expiresAtMs = parsed.expiresAtMs !== void 0 ? Math.min(ttlExpiresMs, parsed.expiresAtMs) : ttlExpiresMs;
    if (expiresAtMs > now) {
      const entry = { headers: parsed.headers, expiresAtMs };
      memoryCache.set(memKey, entry);
      await writeDiskCache(home, fileKey, entry).catch(() => {
      });
    }
    return { ...parsed.headers };
  })();
  inFlight.set(memKey, run);
  try {
    return { ...await run };
  } finally {
    if (inFlight.get(memKey) === run) {
      inFlight.delete(memKey);
    }
  }
}
function mergeRequestHeaders(existing, helperHeaders) {
  const out = {};
  if (existing) {
    if (existing instanceof Headers) {
      existing.forEach((value, key) => {
        out[key] = value;
      });
    } else if (Array.isArray(existing)) {
      for (const [key, value] of existing) {
        if (key !== void 0 && value !== void 0) out[key] = value;
      }
    } else {
      Object.assign(out, existing);
    }
  }
  for (const [key, value] of Object.entries(helperHeaders)) {
    for (const existingKey of Object.keys(out)) {
      if (existingKey.toLowerCase() === key.toLowerCase()) delete out[existingKey];
    }
    out[key] = value;
  }
  return out;
}
var isExpiredStatus = (status) => status === 401 || status === 302 || status === 303 || status === 307;
function authHeaderFetch(base, home, config, innerFetch, env = process.env) {
  if (!config.authHeaderCommand || config.authHeaderCommand.length === 0) {
    return innerFetch;
  }
  return async (input, init) => {
    const firstHeaders = await resolveAuthHeaders(base, home, config, { env });
    const firstInit = {
      ...init,
      redirect: "manual",
      headers: mergeRequestHeaders(init?.headers, firstHeaders)
    };
    const res = await innerFetch(input, firstInit);
    if (!isExpiredStatus(res.status)) return res;
    await res.body?.cancel().catch(() => {
    });
    const refreshedHeaders = await resolveAuthHeaders(base, home, config, {
      env,
      refresh: true
    });
    const replayInit = {
      ...init,
      redirect: "manual",
      headers: mergeRequestHeaders(init?.headers, refreshedHeaders)
    };
    return innerFetch(input, replayInit);
  };
}

// packages/api/src/identity.ts
import { promises as fs2 } from "node:fs";
import os from "node:os";
import path2 from "node:path";
import readline from "node:readline/promises";

// packages/api/src/harness.ts
var OWN_VAR = "ISOCAN_SESSION_ID";
var OWN_HARNESS_VAR = "ISOCAN_HARNESS";
var BUILTIN = [
  ["claude-code", "CLAUDE_CODE_SESSION_ID"],
  ["codex", "CODEX_THREAD_ID"],
  ["pi", "PI_SESSION_ID"],
  ["antigravity", "ANTIGRAVITY_CONVERSATION_ID"]
];
var builtinHarnesses = BUILTIN.map(([harness]) => harness);
var harnessVars = [OWN_VAR, OWN_HARNESS_VAR, ...BUILTIN.map(([, envVar]) => envVar)];
var VALID_VAR = /^[A-Za-z_][A-Za-z0-9_]*$/;
async function declaredVars(home) {
  const raw = await readConfigFile(home);
  return Object.entries(raw.harnessVars ?? {}).filter(
    ([harness, envVar]) => typeof envVar === "string" && VALID_VAR.test(envVar) && harness.length > 0
  );
}
async function varsFor(home, env) {
  const own = [[env[OWN_HARNESS_VAR]?.trim() || "isocan", OWN_VAR]];
  const seen = /* @__PURE__ */ new Set();
  return [...own, ...await declaredVars(home), ...BUILTIN].filter(([, envVar]) => {
    if (seen.has(envVar)) return false;
    seen.add(envVar);
    return true;
  });
}
async function harnessSessions(home, env = process.env) {
  const vars = await varsFor(home, env);
  return vars.flatMap(([harness, envVar]) => {
    const id = env[envVar]?.trim();
    return id ? [{ harness, id, key: `${harness}:${id}`, deliberate: envVar === OWN_VAR }] : [];
  });
}
async function harnessVarsFor(home, env = process.env) {
  return (await varsFor(home, env)).map(([, envVar]) => envVar);
}

// packages/api/src/identity.ts
var HOME_CLAIM_KEY = "home:person";
var BADGE_UPSTREAM_VAR = "ISOCAN_BADGE_UPSTREAM";
var ACTOR_ID_VAR = "ISOCAN_ACTOR_ID";
var ACTOR_NAME_VAR = "ISOCAN_ACTOR_NAME";
var UPSTREAM_CLAIM_KEY = "upstream:badge";
function isBadgeUpstream(env = process.env) {
  const raw = env[BADGE_UPSTREAM_VAR]?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}
function resolveUpstreamIdentity(env = process.env) {
  if (!isBadgeUpstream(env)) return null;
  const id = env[ACTOR_ID_VAR]?.trim();
  const name = env[ACTOR_NAME_VAR]?.trim();
  if (!id || !name) {
    throw new Error(
      `${BADGE_UPSTREAM_VAR}=1 says an upstream proxy holds your badge, so ${ACTOR_ID_VAR} and ${ACTOR_NAME_VAR} are both required to say who it vouches for`
    );
  }
  return {
    actor: { id, name },
    source: "upstream",
    file: `${BADGE_UPSTREAM_VAR}=1`,
    key: UPSTREAM_CLAIM_KEY
  };
}
async function readFrom(file) {
  try {
    const raw = JSON.parse(await fs2.readFile(file, "utf8"));
    return raw.id && raw.name ? { id: raw.id, name: raw.name } : null;
  } catch {
    return null;
  }
}
async function readIdentity(home) {
  return readFrom(paths_exports.identityFile(home));
}
async function findSessionIdentity(client, home) {
  const present = await harnessSessions(home);
  if (present.length === 0) return null;
  await client.ensureDaemon();
  const bindings = await legacyTolerant(client.actorBindings(present.map((s) => s.key)));
  if (!bindings) return null;
  const newest = [...bindings].sort((a, b) => b.boundAt.localeCompare(a.boundAt))[0];
  if (!newest) return null;
  const harness = present.find((s) => s.key === newest.key)?.harness ?? "unknown";
  client.useSessionKey(!isBadgeUpstream() && harness.toLowerCase() !== "agent" ? newest.key : null);
  return { actor: newest.actor, harness, key: newest.key };
}
async function claimSessionIdentity(client, home, options = {}) {
  const present = options.identity ? [{ key: `${options.identity.harness ?? "isocan"}:${options.identity.session}`, harness: options.identity.harness ?? "isocan", deliberate: true }] : await harnessSessions(home);
  if (present.length === 0) {
    const looked = await harnessVarsFor(home);
    throw new Error(
      `no harness session in the environment \u2014 \`--session\` names the agent running this command, and nothing here says which one that is (looked for ${looked.join(", ")}). Export ISOCAN_SESSION_ID yourself, or add your harness's variable to config.json as \`{"harnessVars": {"<name>": "<VAR>"}}\`.`
    );
  }
  await client.ensureDaemon();
  client.useSessionKey(null);
  const bindings = await legacyTolerant(client.actorBindings(present.map((s) => s.key)));
  if (!bindings) {
    throw new Error(
      "the running daemon predates actor.claim and cannot name anyone \u2014 `isocan restart` brings up this build's, then try again"
    );
  }
  const bound = new Set(bindings.map((b) => b.key));
  const session = present.find((s) => s.deliberate) ?? present.find((s) => !bound.has(s.key)) ?? present[0];
  const isHouseRoleClaim = typeof options.as === "string" && !options.as.startsWith("usr_") && options.as.trim().replace(/^@+/, "").toLowerCase() === "house";
  const op = {
    type: "actor.claim",
    sessionKey: session.key,
    ...isHouseRoleClaim ? { name: options.name ?? "house" } : {
      ...options.name !== void 0 ? { name: options.name } : {},
      ...options.as !== void 0 ? { as: options.as } : {}
    },
    ...options.fresh ? { fresh: true } : {},
    ...options.canvasId !== void 0 ? { canvasId: options.canvasId } : {}
  };
  const { envelope } = await client.claimActor(op);
  if (!isBadgeUpstream() && options.as === void 0 && session.harness.toLowerCase() !== "agent") {
    client.useSessionKey(session.key);
  }
  return { actor: envelope.actor, harness: session.harness };
}
async function legacyTolerant(request) {
  try {
    const result = await request;
    return Array.isArray(result) ? result : null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}
async function noIdentityHere(client, home) {
  const blank = `no identity configured \u2014 run \`isocan identity --name "Your Name" --session\` first, or set ${BADGE_UPSTREAM_VAR}=1 with ${ACTOR_ID_VAR} and ${ACTOR_NAME_VAR} when an upstream proxy holds your badge`;
  let orphaned;
  try {
    const present = await harnessSessions(home);
    if (present.length === 0) return blank;
    orphaned = await client.orphanedActors(present.map((session) => session.key)) ?? [];
  } catch {
    return blank;
  }
  const mine = orphaned[0];
  if (!mine) return blank;
  const badgeId = await client.badgeId();
  return `no identity here \u2014 this machine's badge (${badgeId ?? "none"}) holds no claims, but this home has an actor on another badge: ${mine.actor.name} (${mine.actor.id}), named ${elapsedLabel(mine.boundAt, (/* @__PURE__ */ new Date()).toISOString())} ago. That is this conversation's own session key, so if it is you, come back with \`isocan identity --session --as ${mine.actor.id}\` \u2014 \`--name\` would make you somebody new and leave your history behind.`;
}
async function realPathOrResolved(p) {
  try {
    return await fs2.realpath(p);
  } catch {
    const resolved2 = path2.resolve(p);
    const parent = path2.dirname(resolved2);
    if (parent !== resolved2) {
      try {
        return path2.join(await fs2.realpath(parent), path2.basename(resolved2));
      } catch {
        return resolved2;
      }
    }
    return resolved2;
  }
}
async function retireStrandedIdentities(cwd, home) {
  if (isBadgeUpstream()) return;
  const isocanHome = await realPathOrResolved(home);
  const userHome = await realPathOrResolved(os.homedir());
  let dir = await realPathOrResolved(cwd);
  for (; ; ) {
    const dirIsocan = await realPathOrResolved(path2.join(dir, ".isocan"));
    if (dir !== userHome && dirIsocan !== isocanHome) {
      const file = path2.join(dir, ".isocan", "identity.json");
      const stranded = await readFrom(file);
      if (stranded) {
        try {
          await fs2.rename(file, `${file}.retired`);
          console.error(
            `note: ${file} held a directory identity \u2014 "${stranded.name}" (${stranded.id}). A directory cannot tell one agent from another, so it no longer speaks for anyone; the file was renamed aside to keep the record. To be that actor again on purpose: isocan identity --as ${stranded.id} --name "${stranded.name}"`
          );
        } catch {
        }
      }
    }
    const parent = path2.dirname(dir);
    if (parent === dir || dir === userHome) return;
    dir = parent;
  }
}
async function resolveIdentity(client, home) {
  const upstream = resolveUpstreamIdentity();
  if (upstream) {
    client.useSessionKey(null);
    client.reclaimWith(() => reclaimIdentity(client, upstream));
    return upstream;
  }
  const session = await findSessionIdentity(client, home);
  let resolved2 = session ? {
    actor: session.actor,
    source: "session",
    file: paths_exports.actorsFile(home),
    harness: session.harness,
    key: session.key
  } : await readIdentity(home).then(
    (actor) => actor ? {
      actor,
      source: "home",
      file: paths_exports.identityFile(home),
      key: HOME_CLAIM_KEY
    } : null
  );
  if (!session) client.useSessionKey(null);
  if (!resolved2 && (await harnessSessions(home)).length === 0) {
    const bindings = await legacyTolerant(client.actorBindings([HOME_CLAIM_KEY])).catch((err) => {
      if (err instanceof ApiError && err.code === BADGE_ENDED && err.reason === "operator") {
        throw err;
      }
      return null;
    });
    const homeBound = bindings?.[0];
    if (homeBound) {
      resolved2 = {
        actor: homeBound.actor,
        source: "home",
        file: paths_exports.actorsFile(home),
        key: HOME_CLAIM_KEY
      };
    }
  }
  if (resolved2) client.reclaimWith(() => reclaimIdentity(client, resolved2));
  return resolved2;
}
async function resolveExplicitIdentity(client, home, identity) {
  const harness = identity.harness ?? "isocan";
  const key = `${harness}:${identity.session}`;
  client.useSessionKey(!isBadgeUpstream() && harness.toLowerCase() !== "agent" ? key : null);
  await client.ensureDaemon();
  const bindings = await legacyTolerant(client.actorBindings([key]));
  const bound = bindings?.[0];
  if (!bound) return null;
  const resolved2 = {
    actor: bound.actor,
    source: "session",
    file: paths_exports.actorsFile(home),
    harness,
    key
  };
  client.reclaimWith(() => reclaimIdentity(client, resolved2));
  return resolved2;
}
async function reclaimIdentity(client, identity) {
  await client.claimActor({
    type: "actor.claim",
    sessionKey: identity.key,
    as: identity.actor.id,
    name: identity.actor.name
  });
}
async function adoptIdentity2(home, actor) {
  return adoptIdentity(home, actor);
}
async function becomeHomePerson(client, home, actorId) {
  await client.ensureDaemon();
  client.useSessionKey(null);
  const { envelope } = await client.claimActor({
    type: "actor.claim",
    sessionKey: HOME_CLAIM_KEY,
    as: actorId
  });
  const previous = await writeIdentityActor(home, envelope.actor);
  return { actor: envelope.actor, previous };
}
async function writeIdentity(home, name, fresh = false) {
  return writeIdentityName(home, name, fresh);
}
async function requireIdentity(client, home) {
  const existing = await resolveIdentity(client, home);
  if (existing) return existing.actor;
  if (!process.stdin.isTTY) {
    throw new Error(await noIdentityHere(client, home));
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  const name = (await rl.question("Welcome to isocan! What should we call you? ")).trim();
  rl.close();
  if (!name) throw new Error("a name is required");
  const actor = await writeIdentity(home, name);
  console.error(`Hi ${actor.name} \u2014 identity saved to ${paths_exports.identityFile(home)}`);
  return actor;
}
async function resolveOwnerActor(client, home, current, noun = "canvas") {
  if (isBadgeUpstream()) return current;
  await client.ensureDaemon();
  const [kinds, bindings] = await Promise.all([
    client.actorKinds().catch(() => null),
    legacyTolerant(client.actorBindings()).catch(() => null)
  ]);
  const isAgent = kinds ? kinds[current.id] === "agent" : bindings?.some((b) => b.actor.id === current.id && isAgentHarness(harnessOf(b.key))) ?? false;
  if (!isAgent) return current;
  const homePerson = bindings?.find((b) => b.key === HOME_CLAIM_KEY && kinds?.[b.actor.id] !== "agent");
  if (homePerson) return homePerson.actor;
  const anyPerson = bindings?.find((b) => {
    const harness = harnessOf(b.key);
    return !isAgentHarness(harness) && harness?.toLowerCase() !== "replica" && kinds?.[b.actor.id] !== "agent";
  });
  if (anyPerson) return anyPerson.actor;
  const localPerson = await readIdentity(home);
  if (localPerson) {
    await reclaimIdentity(client, { actor: localPerson, key: HOME_CLAIM_KEY });
    return localPerson;
  }
  throw new Error(agentOwnerMessage(noun, current.name));
}

// packages/api/src/client.ts
var undiciPromise = null;
function loadUndici() {
  if (!undiciPromise) {
    undiciPromise = import("./undici-EIM3YZ5T.mjs").then((raw) => {
      const mod = typeof raw.Agent === "function" ? raw : raw.default ?? raw;
      if (process.env.https_proxy?.trim() || process.env.HTTPS_PROXY?.trim() || process.env.http_proxy?.trim() || process.env.HTTP_PROXY?.trim()) {
        mod.setGlobalDispatcher(new mod.EnvHttpProxyAgent({ proxyTunnel: false }));
      }
      return mod;
    });
  }
  return undiciPromise;
}
var upstreamBadgeStore = {
  upstream: true,
  async read() {
    return null;
  },
  async keep() {
  }
};
async function defaultSessionKey(home) {
  const present = await harnessSessions(home);
  const primary = present.find((s) => s.deliberate) ?? present[0];
  if (!primary || primary.harness.toLowerCase() === "agent") return null;
  return primary.key;
}
function proxyForBase(base, env = process.env) {
  let url;
  try {
    url = new URL(base);
  } catch {
    return null;
  }
  const raw = url.protocol === "https:" ? env.https_proxy ?? env.HTTPS_PROXY ?? env.http_proxy ?? env.HTTP_PROXY : env.http_proxy ?? env.HTTP_PROXY ?? env.https_proxy ?? env.HTTPS_PROXY;
  const proxy = raw?.trim();
  if (!proxy) return null;
  const noProxy = (env.no_proxy ?? env.NO_PROXY ?? "").trim();
  if (noProxy === "*") return null;
  if (noProxy) {
    const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    const port2 = Number.parseInt(url.port, 10) || (url.protocol === "https:" ? 443 : 80);
    for (const part of noProxy.split(/[,\s]+/)) {
      if (!part) continue;
      const m = /^(.+):(\d+)$/.exec(part);
      const entryHost = (m ? m[1] : part).replace(/^\*?\./, "").replace(/^\[|\]$/g, "").toLowerCase();
      const entryPort = m ? Number.parseInt(m[2], 10) : 0;
      if (entryPort && entryPort !== port2) continue;
      if (host === entryHost || host.endsWith(`.${entryHost}`)) return null;
    }
  }
  return proxy;
}
function originatingProxyDispatcher(mod, proxyUrl) {
  return new mod.Pool(proxyUrl).compose((dispatch) => (opts, handler) => {
    const { host } = new URL(String(opts.origin));
    const headers = opts.headers && typeof opts.headers === "object" && !Array.isArray(opts.headers) ? { ...opts.headers, host } : { host };
    return dispatch({ ...opts, headers }, handler);
  });
}
function proxyFetch(base, proxyUrl, proxyTunnel) {
  if (proxyTunnel === false && (!isLoopbackBase(proxyUrl) || !proxyUrl.toLowerCase().startsWith("http://"))) {
    return async () => {
      throw new Error(
        `refusing proxyTunnel: false for non-loopback httpProxy ${proxyUrl} (for ${base})`
      );
    };
  }
  let dispatcher = null;
  return async (input, init) => {
    try {
      const mod = await loadUndici();
      dispatcher ??= proxyTunnel === false ? originatingProxyDispatcher(mod, proxyUrl) : new mod.EnvHttpProxyAgent({
        httpProxy: proxyUrl,
        httpsProxy: proxyUrl,
        noProxy: "",
        proxyTunnel: false
      });
      return await mod.fetch(input, {
        ...init,
        dispatcher
      });
    } catch (err) {
      if (err instanceof Error) {
        const cause = err.cause;
        const detail = cause?.code ?? cause?.message ?? err.message;
        err.message = `could not reach proxy ${proxyUrl} (for ${base}): ${detail}`;
      }
      throw err;
    }
  };
}
function gatewayFetch(base, gatewayUrl) {
  return (input, init) => {
    const matchesBase = typeof input === "string" && (input === base || input.startsWith(`${base}/`) || input.startsWith(`${base}?`));
    const rewritten = matchesBase ? `${gatewayUrl}${input.slice(base.length)}` : input;
    return platformFetch(rewritten, init);
  };
}
var CONNECT_BUDGET_MS = 3e3;
var CONNECT_ATTEMPT_MS = 1200;
var connectBounded = null;
function neverLeftThisMachine(err) {
  const cause = err.cause;
  return cause?.code === "UND_ERR_CONNECT_TIMEOUT" || cause?.syscall === "connect" && (cause.code === "ETIMEDOUT" || cause.code === "ECONNRESET") || cause?.syscall === "write" && cause.code === "EPIPE";
}
function boundedFetch(base) {
  return async (input, init) => {
    init?.signal?.throwIfAborted();
    const mod = await loadUndici();
    connectBounded ??= new mod.Agent({ connect: { timeout: CONNECT_ATTEMPT_MS } });
    const started = Date.now();
    for (let attempt = 0; ; attempt++) {
      init?.signal?.throwIfAborted();
      try {
        const retriesLeft = Date.now() - started < CONNECT_BUDGET_MS ? 1 : 0;
        return await runWithRetryMark(
          { attempt, retriesLeft, signal: init?.signal },
          () => mod.fetch(input, {
            ...init,
            dispatcher: connectBounded
          })
        );
      } catch (err) {
        const spent = Date.now() - started;
        if (!neverLeftThisMachine(err) || spent >= CONNECT_BUDGET_MS) {
          if (neverLeftThisMachine(err)) {
            const cause = err.cause;
            err.message = `could not reach the daemon at ${base} \u2014 ` + (cause?.code === "EPIPE" ? "the connection was reset before the request was written " : "the connection was never made ") + `(${cause?.code ?? "?"}, ${attempt + 1} attempt${attempt === 0 ? "" : "s"} in ${(spent / 1e3).toFixed(1)}s). Nothing was sent, so nothing landed twice; "isocan status" says whether a daemon is there.`;
          }
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
      }
    }
  };
}
var DaemonClient = class extends DaemonRoutes {
  /** The client home directory: where this machine's badge, daemon log and
   * managed builds live. The route surface takes the badge store alone. */
  home;
  /** True when this client speaks directly to a remote home with no local
   * daemon in front of it (`direct` mode). In that arrangement the remote
   * home's `/api/healthz` carries no `upgrade` field of its own, so
   * `probeHealth` computes the verdict against this CLI's build stamp. */
  direct = false;
  constructor(base, home, lifetime, sourceContext) {
    const homeAuth = homeAuthFor(base, home);
    super(
      base,
      isBadgeUpstream() || homeAuth !== null ? upstreamBadgeStore : fileBadgeStore(home, base),
      lifetime,
      sourceContext
    );
    this.home = home;
    if (!isBadgeUpstream()) {
      this.useSessionKey(() => defaultSessionKey(this.home));
    }
    const gateway = gatewayBaseFor(this.base, this.home);
    if (gateway) {
      const via = gatewayFetch(this.base, gateway);
      this.fetcher = via;
      this.probeFetcher = via;
    } else {
      const proxy = homeAuth?.httpProxy ?? proxyForBase(this.base);
      if (proxy) {
        const via = proxyFetch(this.base, proxy, homeAuth?.httpProxy ? homeAuth.proxyTunnel : void 0);
        this.fetcher = via;
        this.probeFetcher = via;
      } else if (isLoopbackBase(this.base)) {
        this.fetcher = boundedFetch(this.base);
      }
    }
    if (homeAuth?.authHeaderCommand) {
      this.fetcher = authHeaderFetch(this.base, this.home, homeAuth, this.fetcher);
      this.probeFetcher = authHeaderFetch(this.base, this.home, homeAuth, this.probeFetcher);
    }
  }
  async probeHealth(timeoutMs = 5e3) {
    const res = await super.probeHealth(timeoutMs);
    if (res.ok && this.direct && !res.health.upgrade) {
      const verdict = upgradeVerdict({
        url: this.base,
        commit: plausibleSha(typeof res.health.commit === "string" ? res.health.commit : void 0),
        builtAt: typeof res.health.builtAt === "string" ? res.health.builtAt : null
      });
      if (verdict) return { ok: true, health: { ...res.health, upgrade: verdict } };
    }
    return res;
  }
  /**
   * **A blob, as the bytes Node code reads.** The route
   * surface answers a `Uint8Array`, because `isocan/rc` hands that surface to
   * hosts that have no `Buffer`; the CLI and the modules read what this
   * returns with `.toString("utf8")`, so the Node half wraps the same memory
   * — a view, not a copy.
   */
  async downloadBlob(canvasId, blobHash, signal) {
    const bytes = await super.downloadBlob(canvasId, blobHash, signal);
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  /**
   * **Which copy a daemon started from here should run** (auto-upgrade phase
   * 4). Normally this one — the process asking for a daemon is the obvious
   * candidate to provide it. On a MANAGED install it is `current` instead,
   * and that difference is one of the phase's three idle points: starting a
   * daemon is a fresh process either way, so it is a free moment to land on
   * whatever build the machine has since flipped to. It is also what makes a
   * parked agent's reconnect land on the new build, because `isocan wait`
   * calls `ensureDaemon` when its daemon goes away.
   *
   * Gated on this copy being managed, and that gate is the whole of the care
   * here. A CHECKOUT must keep starting the daemon it built, whatever
   * `~/.isocan/current` happens to point at — a developer whose daemon quietly
   * came up on a release build instead of their own working tree would spend
   * an afternoon on it. Same for a global install nobody has adopted.
   *
   * The bin named is the CLI's, from this package's sibling — the daemon is
   * `isocan serve`, and the packages travel together (iso-api phase 1 moved
   * this file one workspace over; the relative reach to the bin is the same in
   * a checkout and in an install, which is the workspace-loader's own
   * argument).
   */
  daemonBin() {
    const root = packageRoot();
    const own = packageBin(root);
    if (shaOfRoot(this.home, root) === null) return own;
    const installed = path3.join(paths_exports.currentLink(this.home), "node_modules/isocan");
    const current = packageBin(installed);
    return existsSync(current) ? current : own;
  }
  /** Start the daemon detached if it isn't answering, then wait for healthz. */
  async ensureDaemon() {
    this.lifetime?.throwIfAborted();
    if (await this.health()) return;
    this.lifetime?.throwIfAborted();
    const cliBin = this.daemonBin();
    await fs3.mkdir(this.home, { recursive: true });
    this.lifetime?.throwIfAborted();
    const log = openSync(paths_exports.daemonLogFile(this.home), "a");
    const port2 = new URL(this.base).port;
    spawn(process.execPath, [cliBin, "serve", "--foreground"], {
      detached: true,
      stdio: ["ignore", log, log],
      env: { ...process.env, ISOCAN_PORT: port2, ISOCAN_HOME: this.home }
    }).unref();
    const deadline = Date.now() + 2e4;
    while (Date.now() < deadline) {
      this.lifetime?.throwIfAborted();
      if (await this.health(1e3)) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`daemon did not come up on ${this.base} \u2014 see ${paths_exports.daemonLogFile(this.home)}`);
  }
};
function resolved(target) {
  try {
    return realpathSync(path3.resolve(target));
  } catch {
    return path3.resolve(target);
  }
}
function shaOfRoot(home, root) {
  const relative = path3.relative(resolved(paths_exports.buildsDir(home)), resolved(root));
  if (relative.startsWith("..") || path3.isAbsolute(relative)) return null;
  const sha = relative.split(path3.sep)[0];
  return sha && sha.length > 0 ? sha : null;
}

// packages/api/src/context-summary.ts
async function contextHome(ctx, canvasId) {
  if (ctx.sourceContext?.expectedHome) return ctx.sourceContext.expectedHome;
  const homes = await ctx.client.homes();
  if (!(canvasId in homes.canvases)) throw new Error("The canvas's authoritative home is unknown; linked Context was not read.");
  return homes.canvases[canvasId] ?? ctx.client.base;
}
function automaticSourceClient(ctx, expectedHome, signal) {
  const client = new DaemonClient(ctx.client.base, ctx.home, signal, {
    policy: { mode: "exclude" },
    expectedHome,
    ...signal ? { signal } : {}
  });
  ctx.reclaimOn?.(client);
  return client;
}
function port(ctx) {
  return {
    classifySource: (request, signal) => ctx.client.classifySource(request, signal),
    sourceSnapshot: (source, signal) => automaticSourceClient(ctx, source.expectedHome, signal).snapshot(source.canvasId, signal),
    sourceRecap: (source, signal) => automaticSourceClient(ctx, source.expectedHome, signal).recapHead(source.canvasId, signal),
    readPersonal: (id, request, signal) => ctx.client.readPersonal(id, request, signal),
    designText: async (id, hash, signal) => (await ctx.client.downloadBlob(id, hash, signal)).toString("utf8")
  };
}
async function linkedCanvasesOf(ctx, canvasId, snapshot) {
  return readInheritedCanvases(port(ctx), snapshot.canvas, await contextHome(ctx, canvasId), ctx.sourceContext?.signal);
}
async function readContextSummary(ctx, canvasId, extras = {}, options = {}) {
  const signal = options.signal ?? ctx.sourceContext?.signal;
  const snapshot = await ctx.client.snapshot(canvasId, signal);
  signal?.throwIfAborted();
  return readLayeredContext(port(ctx), {
    canvasId,
    home: await contextHome(ctx, canvasId),
    canvas: snapshot.canvas,
    extras,
    personal: options.personal ?? "exclude",
    ...signal ? { signal } : {}
  });
}
function contextPinPort(ctx) {
  return {
    classifySource: (request, signal) => ctx.client.classifySource(request, signal),
    sourceSnapshot: (source, signal) => automaticSourceClient(ctx, source.expectedHome, signal).snapshot(source.canvasId, signal),
    snapshot: (canvasId, signal) => ctx.client.snapshot(canvasId, signal),
    copyBytes: (source, destinationCanvasId) => ({
      ...nodeCopyBytes(ctx.client, source.canvasId, destinationCanvasId),
      downloadBlob: (hash, signal) => automaticSourceClient(ctx, source.expectedHome, signal).downloadBlob(source.canvasId, hash, signal)
    }),
    submit: (canvasId, actor, action, opId, originGroupMode) => ctx.client.changeGroup(canvasId, actor, action, opId, originGroupMode)
  };
}

// packages/api/src/design-audit.ts
function designAuditPort(ctx) {
  return {
    classifySource: (source, signal) => ctx.client.classifySource(source, signal),
    sourceSnapshot: (source, signal) => automaticSourceClient(ctx, source.expectedHome, signal).snapshot(source.canvasId, signal),
    blobText: async (id, hash, signal) => (await ctx.client.downloadBlob(id, hash, signal)).toString("utf8"),
    sourceBlobText: async (source, hash, signal) => (await automaticSourceClient(ctx, source.expectedHome, signal).downloadBlob(source.canvasId, hash, signal)).toString("utf8")
  };
}
async function readDesignAudit(ctx, canvasId, options = {}, captured) {
  const signal = options.signal ?? ctx.sourceContext?.signal;
  const snapshot = captured ?? await ctx.client.snapshot(canvasId, signal);
  signal?.throwIfAborted();
  return readCanvasDesignAudit(designAuditPort(ctx), {
    ...options,
    ...signal ? { signal } : {},
    canvasId,
    canvas: snapshot.canvas,
    home: await contextHome(ctx, canvasId)
  });
}
async function repairDesignItem(ctx, request) {
  const { designReviewPort: designReviewPort2 } = await import("./design-review-node-CRD4CMYI.mjs");
  return repairDesignScreen(designReviewPort2(ctx), request);
}

// packages/api/src/design-request.ts
function designRequestPort(ctx) {
  return {
    ...designAuditPort(ctx),
    // Read-only discovery must remain available before an agent has named itself.
    get actorId() {
      try {
        return ctx.actor.id;
      } catch {
        return void 0;
      }
    },
    snapshot: (id, signal) => ctx.client.snapshot(id, signal),
    home: (id) => contextHome(ctx, id),
    requests: (id, signal) => ctx.client.designRequests(id, signal),
    decisions: (id, signal) => ctx.client.designDecisions(id, signal),
    decisionActors: (id) => ctx.client.questionnaireActors(id),
    blobBytes: (id, hash, signal) => ctx.client.downloadBlob(id, hash, signal),
    sourceBlobBytes: (source, hash, signal) => automaticSourceClient(ctx, source.expectedHome, signal).downloadBlob(source.canvasId, hash, signal),
    send: async (id, op, options) => {
      try {
        options.signal?.throwIfAborted();
        return { status: "accepted", receipt: await ctx.client.designRecord(id, ctx.actor, op, options.opId) };
      } catch (error) {
        return { status: questionnaireFailureStatus(error), reason: error instanceof Error ? error.message : String(error) };
      }
    }
  };
}

// packages/api/src/design-review-node.ts
var bySeq = (...lists) => [...new Map(lists.flat().map((row) => [row.seq, row])).values()].sort((a, b) => a.seq - b.seq);
var gapless = (log) => log.length > 0 && log.every((row, index) => row.seq === index + 1);
async function completeHistory(ctx, id, signal) {
  const [live, archived] = await Promise.all([ctx.client.getLog(id, 0), ctx.client.getArchivedLog(id)]);
  const local = bySeq(archived, live);
  if (gapless(local)) return local;
  const home = (await ctx.client.homes()).canvases[id];
  if (typeof home !== "string") return local;
  const remote = automaticSourceClient(ctx, home, signal);
  const [homeLive, homeArchived] = await Promise.all([remote.getLog(id, 0), remote.getArchivedLog(id)]);
  return bySeq(local, homeArchived, homeLive);
}
function designReviewPort(ctx) {
  const send = async (canvasId, operation, options) => {
    try {
      options.signal?.throwIfAborted();
      return { status: "accepted", receipt: await ctx.client.sendOp(canvasId, ctx.actor, operation, void 0, void 0, void 0, options.originGroupMode, void 0, options.opId) };
    } catch (error) {
      return { status: questionnaireFailureStatus(error), reason: error instanceof Error ? error.message : String(error), ...error && typeof error === "object" && "code" in error && typeof error.code === "string" ? { code: error.code } : {} };
    }
  };
  return {
    ...designRequestPort(ctx),
    history: (id, signal) => completeHistory(ctx, id, signal),
    repairs: (id, signal) => ctx.client.designRepairs(id, signal),
    sessions: (id) => ctx.client.listSessions(id),
    answering: (id) => ctx.client.rcAnswering(id),
    uploadReview: (id, text, filename, signal) => ctx.client.uploadBlob(id, Buffer.from(text), "application/json", filename, signal),
    upload: (id, text, filename, signal) => ctx.client.uploadBlob(id, Buffer.from(text), "text/html", filename, signal),
    sendReview: send,
    sendRepair: send
  };
}

export {
  builtinHarnesses,
  harnessVars,
  harnessSessions,
  harnessVarsFor,
  HOME_CLAIM_KEY,
  isBadgeUpstream,
  readIdentity,
  findSessionIdentity,
  claimSessionIdentity,
  noIdentityHere,
  retireStrandedIdentities,
  resolveIdentity,
  resolveExplicitIdentity,
  reclaimIdentity,
  adoptIdentity2 as adoptIdentity,
  becomeHomePerson,
  writeIdentity,
  requireIdentity,
  resolveOwnerActor,
  DaemonClient,
  resolved,
  shaOfRoot,
  copyFaces,
  transferCopyFaces,
  assertGroupDestination,
  nodeCopyBytes,
  resolveCanvasGroupRef,
  CanvasGroups,
  contextHome,
  automaticSourceClient,
  linkedCanvasesOf,
  readContextSummary,
  contextPinPort,
  designRequestPort,
  designReviewPort,
  designAuditPort,
  readDesignAudit,
  repairDesignItem
};

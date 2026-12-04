import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import {
  adoptIdentity,
  fileBadgeStore,
  gatewayBaseFor,
  homeAuthFor,
  paths_exports,
  plausibleSha,
  readConfigFile,
  upgradeVerdict,
  writeIdentityActor,
  writeIdentityName
} from "./chunk-GS4MSMUX.mjs";
import {
  packageBin,
  packageRoot
} from "./chunk-2ZAY35XO.mjs";
import {
  readCanvasDesignAudit,
  repairDesignScreen
} from "./chunk-B7ZXBFWS.mjs";
import {
  designRepairsRoute
} from "./chunk-PKQBK4R5.mjs";
import {
  designRequestsRoute
} from "./chunk-U4ZPMZI4.mjs";
import {
  questionnaireFailureStatus
} from "./chunk-4K23OQG4.mjs";
import {
  designDecisionsRoute
} from "./chunk-CU5T2U6F.mjs";
import {
  readInheritedCanvases,
  readLayeredContext
} from "./chunk-FJYYI7J5.mjs";
import {
  ACTOR_KINDS_ROUTE,
  ApiError,
  BADGES_ROUTE,
  BADGE_ENDED,
  CLIENT_FEATURES_HEADER,
  CURRENT_CLIENT_FEATURES,
  FILENAME_HEADER,
  GROUPS_ROUTE,
  GROUP_DEFAULT_SIZE,
  HOMES_ROUTE,
  HOME_FORGET_ROUTE,
  HOME_GC_ROUTE,
  HOME_JOIN_ROUTE,
  JUDGMENT_ROUTE,
  NEWS_ROUTE,
  OPERATOR_LOG_ROUTE,
  OPERATOR_PROOF_HEADER,
  PASS_REDEEM_ROUTE,
  PLACEMENT_GAP,
  PRESENCE_WHERE_ROUTE,
  PUBLIC_CANVASES_ROUTE,
  SERVING_ROUTE,
  SESSION_HEADER,
  SOURCE_ACCESS_ROUTE,
  SOURCE_POLICY_HEADER,
  SPACES_ROUTE,
  TAKEDOWNS_CANVAS_PARAM,
  TAKEDOWNS_ROUTE,
  agentOwnerMessage,
  askTheDoor,
  atLeast,
  badgeRoute,
  bearerHeader,
  canvasContextRoute,
  captureGroupExpectations,
  commentContextRoute,
  elapsedLabel,
  encodeFilename,
  grantRevokeRoute,
  grantsRoute,
  groupActingRoute,
  groupArrangeAction,
  groupChildren,
  groupContentBox,
  groupCopyAction,
  groupCopySource,
  groupDescendants,
  groupFitAction,
  groupGridAction,
  groupMemberRoute,
  groupRemoveAction,
  groupResizeBox,
  groupRoute,
  groupSelectionRoots,
  groupStackAction,
  groupWrapAction,
  harnessOf,
  healthPath,
  inboxRoute,
  isAgentHarness,
  isGroupItem,
  isLoopbackBase,
  jobAbandonRoute,
  jobRetryRoute,
  jobRoute,
  jobsRoute,
  leasesRoute,
  narrowed,
  newItemId,
  newOpId,
  newVersionId,
  normalizeHomeUrl,
  paintAckRoute,
  panelActorRoute,
  parseSessionHeader,
  parseSourcePolicyHeader,
  passRoute,
  passesRoute,
  personalCanvasRoute,
  personalDelegatesRoute,
  personalRoute,
  publicListingRoute,
  questionnaireActorsRoute,
  rcAnsweringRoute,
  recapHeadRoute,
  resolveGroupOperation,
  runWithRetryMark,
  seenMarksRoute,
  seenRoute,
  sourceClassificationRoute,
  sourcePolicyHeader,
  spaceActingRoute,
  spaceCanvasRoute,
  spaceGrantRevokeRoute,
  spaceGrantsRoute,
  spaceLinkRoute,
  spaceRoute,
  visualFaceOf
} from "./chunk-U5L42644.mjs";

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

// packages/api/src/routes.ts
var imagePath = "/api/m/mood/image";
var swatchesPath = "/api/m/mood/swatches";
var userKeysPath = "/api/me/keys";
var summariesPath = (canvasId) => `/api/projects/${encodeURIComponent(canvasId)}/summaries`;
var OPERATIONS_ROUTE = "/api/ops";
var platformFetch = (input, init) => fetch(input, init);
var DaemonRoutes = class {
  constructor(base, badgeStore, lifetime, sourceContext) {
    this.base = base;
    this.badgeStore = badgeStore;
    this.lifetime = lifetime;
    if (sourceContext) this.sourceContext = Object.freeze({
      ...parseSourcePolicyHeader(sourcePolicyHeader(sourceContext)),
      ...sourceContext.signal ? { signal: sourceContext.signal } : {}
    });
  }
  base;
  badgeStore;
  lifetime;
  /** Loaded once per instance, from the badge store it was handed. */
  badge;
  /**
   * How to make the home vouch for whoever this command speaks as: claim the
   * actor under the session key it belongs to. Registered by
   * `resolveIdentity` — knowing who you are is knowing how to prove it.
   *
   * Two refusals need it, and they are the two landmines mechanism 5 laid:
   *
   * - **401.** The door mints a badge whose claims are EMPTY, and the request
   *   about to be replayed asserts an actor. Re-claim, then replay.
   * - **`not-your-actor`.** The home identity in `~/.isocan/identity.json` is
   *   a local file that nothing ever claimed — so the first time a machine
   *   speaks for its person, the home has never heard the claim. Making it on
   *   demand is what turns "refused, for every solo human at once" into one
   *   extra round trip, once per badge, that nobody sees.
   */
  reclaim = null;
  reclaiming = false;
  /** The last observed mode is captured into each request body before retries.
   * Callers holding an older placement preview pass its mode explicitly. */
  observedGroupModes = /* @__PURE__ */ new Map();
  sourceContext;
  requestSignal(signal) {
    const signals = [this.lifetime, this.sourceContext?.signal, signal].filter((value) => !!value);
    return signals.length > 1 ? AbortSignal.any(signals) : signals[0];
  }
  policyHeaders() {
    return this.sourceContext ? { [SOURCE_POLICY_HEADER]: sourcePolicyHeader(this.sourceContext) } : {};
  }
  /**
   * **The fetch this surface makes its requests with**, so that the half of
   * the client which is allowed to know about Node can bound them.
   *
   * It is a field rather than an import for the reason the whole class exists
   * (`boundary.test.ts`): a connect deadline is `undici`, `undici` is Node,
   * and the moment this file imports it the browser build of the transport
   * kernel stops being possible. So the mechanism lives in `client.ts` —
   * `DaemonClient` replaces this with a connect-bounded, bounded-retry fetch
   * when the base is loopback — and what is written here is only that the
   * requests go through something replaceable.
   *
   * The default is the platform's own fetch, which is what every surface
   * without a Node half keeps: one attempt, no deadline, exactly today.
   */
  fetcher = platformFetch;
  /** Transport fetcher used for unretried probes (`healthz`); matches `platformFetch` on loopback
   * so probes never trigger retry budgets, while routing through configured proxies/gateways. */
  probeFetcher = platformFetch;
  /**
   * Optional session key provider (`<harness>:<sessionId>`) for stateless
   * per-session agent attribution (`X-Isocan-Session`). Populated by
   * `DaemonClient` from the ambient harness session when not overridden by
   * `isBadgeUpstream`, `--as`, or an enrolled `agent:` identity.
   */
  sessionKey;
  /** Configure or suppress the `X-Isocan-Session` header sent on HTTP requests. */
  useSessionKey(provider) {
    this.sessionKey = typeof provider === "function" ? provider : () => provider;
  }
  async sessionHeaders() {
    const raw = await this.sessionKey?.();
    const valid = parseSessionHeader(raw);
    return valid ? { [SESSION_HEADER]: valid } : {};
  }
  /**
   * Every request carries the badge, and a refused one heals itself and comes
   * straight back. This is what makes neither the door nor the membership
   * check a breaking change: a CLI that has never seen a badge, whose home was
   * wiped, or whose person the home has never been told about, recovers in one
   * extra round trip with nobody told anything.
   *
   * Exactly one recovery per request, and never a loop: a 401 goes to the
   * door (which re-claims on the way back), and a `not-your-actor` claims.
   */
  async request(method, url, body, signal, extra) {
    signal = this.requestSignal(signal);
    signal?.throwIfAborted();
    const isClaimOp = body !== null && typeof body === "object" && body.op?.type === "actor.claim";
    const send = async () => {
      const headers = {
        ...await this.authHeader(),
        ...isClaimOp ? {} : await this.sessionHeaders(),
        [CLIENT_FEATURES_HEADER]: CURRENT_CLIENT_FEATURES,
        ...extra,
        ...this.policyHeaders()
      };
      signal?.throwIfAborted();
      if (body !== void 0) headers["Content-Type"] = "application/json";
      return this.fetcher(`${this.base}${url}`, {
        method,
        ...signal !== void 0 ? { signal } : {},
        ...Object.keys(headers).length > 0 ? { headers } : {},
        ...body !== void 0 ? { body: JSON.stringify(body) } : {}
      });
    };
    let res = await send();
    let json = await res.json().catch(() => null);
    signal?.throwIfAborted();
    if (res.status === 401 && json?.code === BADGE_ENDED && json?.reason === "operator") {
      throw new ApiError(401, json.error, BADGE_ENDED, "operator");
    }
    const recovered = res.status === 401 && json?.code === "identity-required" ? await this.reclaimIdentity() : res.status === 401 ? await this.reBadge(signal) : json?.code === "not-your-actor" && await this.reclaimIdentity();
    if (recovered) {
      signal?.throwIfAborted();
      res = await send();
      json = await res.json().catch(() => null);
    }
    signal?.throwIfAborted();
    if (!res.ok) {
      throw new ApiError(res.status, json?.error ?? `HTTP ${res.status}`, json?.code, json?.reason);
    }
    return json;
  }
  /** `Authorization: Bearer <badgeId>.<secret>`, when we hold one. */
  async authHeader() {
    const badge = await this.storedBadge();
    return badge ? bearerHeader(badge) : {};
  }
  async storedBadge() {
    if (this.badge === void 0) this.badge = await this.badgeStore.read();
    return this.badge;
  }
  /** Go to the door and keep what it hands over. Returns false if the door
   * itself refused, so a caller does not loop.
   *
   * **A definitive door refusal is reported**: a metered door's 429 (phase
   * 13.7) or an operator's network refusal, 403. Printing the original 401 —
   * "a badge is required — ask the door for one" — would advise repeating
   * the act the door just refused. Carry its status, code and words instead;
   * other recovery failures leave the original answer intact. */
  async reBadge(signal = this.lifetime) {
    if (this.badgeStore.upstream) return false;
    signal?.throwIfAborted();
    const answer = await askTheDoor(this.base, 1e4, signal, this.fetcher);
    signal?.throwIfAborted();
    if ("refused" in answer) {
      if (answer.refused.status === 403 || answer.refused.status === 429) {
        throw new ApiError(answer.refused.status, answer.refused.error, answer.refused.code);
      }
      return false;
    }
    const badge = answer.badge;
    this.badge = badge;
    await this.badgeStore.keep(badge);
    signal?.throwIfAborted();
    await this.reclaimIdentity();
    return true;
  }
  /** How to prove who this command speaks as, if the home asks. Registered by
   * `resolveIdentity` the moment that is known. */
  reclaimWith(reclaim) {
    this.reclaim = reclaim;
  }
  /** Claim the identity this command speaks as. False when there is nothing
   * to claim or the home refused, so a caller does not replay into the same
   * refusal twice. The guard is against the claim's OWN request coming back
   * around here. */
  async reclaimIdentity() {
    if (!this.reclaim || this.reclaiming) return false;
    this.reclaiming = true;
    try {
      await this.reclaim();
      return true;
    } catch {
      return false;
    } finally {
      this.reclaiming = false;
    }
  }
  /** The badge this client is presenting, for `whoami` to print. Never the
   * secret. */
  async badgeId() {
    return (await this.storedBadge())?.badgeId ?? null;
  }
  async health(timeoutMs = 300) {
    return await this.healthz(timeoutMs) !== null;
  }
  /**
   * **Wait for a daemon that is coming back, rather than asking once.**
   *
   * `health()` is a single probe, and a single probe is the right question
   * for "is anything there right now". It is the WRONG question after
   * something restarted the daemon, because the honest answer for the next
   * second or two is "not yet" — and a caller that treats that as "no" goes
   * on to skip whatever it was going to do.
   *
   * `isocan setup` did exactly that: it restarted the daemon to point it at a
   * home, asked once with a 2s budget, and on a busy machine got `false` — so
   * it skipped redeeming the pass, wrote no identity, admitted nobody, and
   * exited 0. Found through a flaky test that was a witness rather than a
   * nuisance.
   *
   * Polls to a deadline, the way `ensureDaemon`'s own startup loop does, and
   * deliberately starts nothing: this is for a daemon that already exists and
   * is on its way up, and spawning a second one to race it is how a restart
   * becomes two daemons fighting for a port.
   */
  async awaitHealth(deadlineMs = 1e4) {
    const deadline = Date.now() + deadlineMs;
    for (; ; ) {
      if (await this.health(1e3)) return true;
      if (Date.now() >= deadline) return false;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  /** Probe the health route through `probeFetcher`, returning either the
   * verified `Health` body (`ok: true`) or why the address did not answer as a
   * home (non-2xx status, HTML login redirect / non-JSON body, or timeout). */
  async probeHealth(timeoutMs = 5e3) {
    try {
      this.lifetime?.throwIfAborted();
      const res = await this.probeFetcher(`${this.base}${healthPath(this.base)}`, {
        signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...this.lifetime ? [this.lifetime] : []])
      });
      if (!res.ok) {
        return { ok: false, why: `it answered ${res.status} \u2014 is that address a home?` };
      }
      const body = await res.json().catch(() => null);
      if (body?.ok !== true) {
        return {
          ok: false,
          why: "it answered 200 without a health payload \u2014 is that address behind a login page or not a home?"
        };
      }
      return { ok: true, health: body };
    } catch (err) {
      this.lifetime?.throwIfAborted();
      const why = err.name === "TimeoutError" ? `no answer in ${Math.round(timeoutMs / 1e3)}s` : err.message;
      return { ok: false, why };
    }
  }
  /** The daemon's own account of itself — pid, when it started, and which
   * copy of isocan it is running. Null when nothing answers.
   *
   * The path is a property of `this.base`, not a constant: against 127.0.0.1
   * it is `/healthz` as it has always been, and against a hosted home it is
   * `/api/healthz`, because Google's frontend swallows the bare path and this
   * one call sits under `health()`, `ensureDaemon`'s startup poll and
   * `warnIfStale` — all three of which would otherwise report a live home as
   * dead. See `healthPath`. */
  async healthz(timeoutMs = 300) {
    const res = await this.probeHealth(timeoutMs);
    return res.ok ? res.health : null;
  }
  /** Name (or resume) the actor behind a session key — the one op sent
   * without an actor: the response envelope says who you are. */
  claimActor(op) {
    return this.request("POST", OPERATIONS_ROUTE, { canvasId: null, op });
  }
  /** Who the given session keys speak as (everyone, when omitted). */
  actorBindings(keys) {
    const query = keys?.length ? `?keys=${keys.map(encodeURIComponent).join(",")}` : "";
    return this.request("GET", `/api/actors${query}`);
  }
  /** Claims for these session keys held by a badge that is not this one —
   * what a client whose badge was lost needs in order to be told the truth
   * about why it has no identity. Never adopts; only reports. */
  orphanedActors(keys) {
    const query = keys.length ? `?keys=${keys.map(encodeURIComponent).join(",")}` : "";
    return this.request("GET", `/api/actors/orphaned${query}`);
  }
  /**
   * One op, to this daemon.
   *
   * `home` is **where a canvas being born belongs** and is meaningful for
   * nothing else — the daemon refuses it on any other op rather than ignoring
   * it (`PostOpRequest.home` carries the whole argument). What the CLI puts
   * there is never a flag: it is the directory marker's own assertion, or the
   * birth default when the marker makes none. Phase 7.5 refused a
   * per-invocation `--home` override and that refusal stands — this is the
   * committed configuration of the directory a command is standing in, which
   * is why an agent can say "the canvas I am creating right now is born at X"
   * and can never say "send this command somewhere else".
   */
  sendOp(canvasId, actor, op, clientId, home, group, originGroupMode, spaceId, opId) {
    const origin = originGroupMode ?? (canvasId ? this.observedGroupModes.get(canvasId) : void 0);
    return this.request("POST", OPERATIONS_ROUTE, {
      canvasId,
      actor,
      op,
      ...clientId !== void 0 ? { clientId } : {},
      ...home !== void 0 ? { home } : {},
      ...spaceId !== void 0 ? { spaceId } : {},
      ...opId !== void 0 ? { opId } : {},
      ...group !== void 0 ? { group } : {},
      ...origin !== void 0 ? { originGroupMode: origin } : {}
    });
  }
  /** Refusing questionnaire acts retain their canonical type and caller-owned retry ID. */
  questionnaire(canvasId, actor, op, opId, originGroupMode) {
    const origin = originGroupMode ?? this.observedGroupModes.get(canvasId);
    return this.request("POST", OPERATIONS_ROUTE, { canvasId, actor, op, opId, ...origin === void 0 ? {} : { originGroupMode: origin } });
  }
  /** Writer-resolved eligibility; a missing agent display badge does not imply a human. */
  questionnaireActors(canvasId) {
    return this.request("GET", questionnaireActorsRoute(canvasId));
  }
  /** Only canonical admitted records contribute continuation, budget and lifecycle eligibility. */
  designRequests(canvasId, signal) {
    return this.request("GET", designRequestsRoute(canvasId), void 0, signal);
  }
  /** Canonical comparisons and decision history keep actual authorship separate from currentness. */
  designDecisions(canvasId, signal) {
    return this.request("GET", designDecisionsRoute(canvasId), void 0, signal);
  }
  /** Canonical repair history includes archived acceptances and current continuation standing. */
  designRepairs(canvasId, signal) {
    return this.request("GET", designRepairsRoute(canvasId), void 0, signal);
  }
  /** Stable comparison, non-adopting response and paired adoption intents use the existing writer. */
  designDecision(canvasId, actor, op, opId, signal) {
    const origin = this.observedGroupModes.get(canvasId);
    return this.request("POST", OPERATIONS_ROUTE, { canvasId, actor, op, opId, ...origin === void 0 ? {} : { originGroupMode: origin } }, signal);
  }
  /** Stable public request/receipt intent reaches the ordinary serialized operation writer. */
  designRecord(canvasId, actor, op, opId, originGroupMode) {
    const origin = originGroupMode ?? this.observedGroupModes.get(canvasId);
    return this.request("POST", OPERATIONS_ROUTE, { canvasId, actor, op, opId, ...origin === void 0 ? {} : { originGroupMode: origin } });
  }
  // ---- presence sessions ----
  /** Semantic group request; canonical resolved patches belong to the
   * authoritative writer. Pass a stable opId when retrying one intent. */
  async changeGroup(canvasId, actor, action, opId, originGroupMode) {
    const origin = originGroupMode ?? this.observedGroupModes.get(canvasId);
    const response = await this.request("POST", OPERATIONS_ROUTE, { canvasId, actor, op: { type: "group.change", action }, ...opId ? { opId } : {}, ...origin !== void 0 ? { originGroupMode: origin } : {} });
    const op = response.envelope?.op;
    if (op?.type === "group.change" && op.action.kind === "apply" && op.action.change.migration) this.observedGroupModes.set(canvasId, op.action.change.migration.mode);
    return response;
  }
  /** Authoritative, read-only legacy conversion plan, including the undo boundary. */
  async groupMigrationPreview(canvasId) {
    const preview = await this.request("GET", `/api/projects/${encodeURIComponent(canvasId)}/groups/migration`);
    this.observedGroupModes.set(canvasId, preview.fromMode);
    return preview;
  }
  createSession(canvasId, actor, label, harness, kind, handle) {
    return this.request("POST", `/api/projects/${canvasId}/sessions`, {
      actor,
      ...label !== void 0 ? { label } : {},
      ...harness !== void 0 ? { harness } : {},
      ...kind !== void 0 ? { kind } : {},
      ...handle !== void 0 ? { handle } : {}
    });
  }
  /** Active ephemeral 30-second soft node leases on `canvasId`. */
  leases(canvasId) {
    return this.request("GET", leasesRoute(canvasId));
  }
  /** Acquire or renew a soft node lease on `itemId` for `handle`. */
  acquireLease(canvasId, body) {
    return this.request("POST", leasesRoute(canvasId), body);
  }
  /** Release a soft node lease on `itemId`. */
  releaseLease(canvasId, itemId, handle) {
    const query = handle ? `?handle=${encodeURIComponent(handle)}` : "";
    return this.request("DELETE", `${leasesRoute(canvasId)}/${encodeURIComponent(itemId)}${query}`);
  }
  /** Record an ephemeral paint acknowledgement up to `seq`. */
  recordPaintAck(canvasId, seq) {
    return this.request("POST", paintAckRoute(canvasId), { seq });
  }
  /** Read or await a paint acknowledgement (`rendered` vs `applied`). */
  paintAckStatus(canvasId, opts = {}) {
    const params = new URLSearchParams();
    if (opts.seq !== void 0) params.set("seq", String(opts.seq));
    if (opts.waitMs !== void 0) params.set("waitMs", String(opts.waitMs));
    const suffix = params.toString() ? `?${params.toString()}` : "";
    return this.request("GET", `${paintAckRoute(canvasId)}${suffix}`);
  }
  updateSession(canvasId, sessionId, patch) {
    return this.request("PUT", `/api/projects/${canvasId}/sessions/${sessionId}`, patch);
  }
  endSession(canvasId, sessionId) {
    return this.request("DELETE", `/api/projects/${canvasId}/sessions/${sessionId}`);
  }
  listSessions(canvasId) {
    return this.request("GET", `/api/projects/${canvasId}/sessions`);
  }
  /** End every session an actor holds — the daemon-side truth, for when the
   * local session pointer has been lost. */
  endActorSessions(actorId, kind) {
    const query = kind ? `?kind=${kind}` : "";
    return this.request("DELETE", `/api/presence/actors/${actorId}${query}`);
  }
  /** Authoritative inbox entries and seen marks across the canvases held here. */
  inbox(actorId, options = {}) {
    return this.request("GET", inboxRoute(actorId, options));
  }
  listCanvases() {
    return this.request("GET", "/api/projects");
  }
  // ---- what you have already seen (#147, #134) ----
  //
  // Desk state at the home, so this asks the daemon rather than keeping a
  // local record: the point of the feature is that your other machine finds
  // what this one saw. `docs/research/2026-09-12-seen-marks.md`.
  /** Your own marks, or one canvas's prior mark at its authoritative home.
   *  There is deliberately no way to ask for anybody else's. */
  seen(actorId, canvasId) {
    return this.request("GET", seenMarksRoute(actorId, canvasId));
  }
  /** Move the mark for one canvas to the head you had in front of you. The
   *  answer may be AHEAD of what you sent: another machine of yours may have
   *  got further, and the merge never goes backwards. */
  markSeen(canvasId, seq, actorId) {
    return this.request("PUT", seenRoute(canvasId), {
      seq,
      ...actorId ? { actorId } : {}
    });
  }
  // ---- who may enter a canvas: `isocan share`'s three calls ----
  //
  // The same three routes the Share dialog drives, built from the same core
  // helpers — house rule 2's "button and verb, one endpoint", taken literally
  // enough that neither surface spells a URL. On a replica the daemon forwards
  // all three to the home, because the row that decides who may enter lives
  // there; nothing here has to know that.
  /** Classify before automatic previews or target resolution; unknown remains redacted. */
  classifySource(request, signal) {
    return this.request("GET", sourceClassificationRoute(request), void 0, signal);
  }
  /** Check an explicit tool source without borrowing a stored badge admission. */
  sourceAccess(request, signal) {
    return this.request("POST", SOURCE_ACCESS_ROUTE, request, signal);
  }
  /** Inspect the selected person's binding without creating a canvas. */
  personalStatus(actorId, signal, destinationCanvasId) {
    return this.request("GET", personalRoute(actorId, destinationCanvasId), void 0, signal);
  }
  /** Lazily reserve and create the person's private source at this home. */
  ensurePersonal(actorId, signal, destinationCanvasId) {
    return this.request("POST", `${personalRoute()}/ensure`, { actorId, ...destinationCanvasId ? { destinationCanvasId } : {} }, signal);
  }
  /** Visible personal cards and this caller's current availability, without source bytes. */
  personalLinks(canvasId, actorId, signal) {
    return this.request("GET", personalCanvasRoute(canvasId, void 0, actorId), void 0, signal);
  }
  /** One concrete consent and one undoable native operation per new link. */
  linkPersonal(canvasId, request, signal) {
    return this.request("POST", personalCanvasRoute(canvasId, "link"), request, signal);
  }
  /** Delete the concrete card while retaining its identity-bound consent for undo. */
  unlinkPersonal(canvasId, request, signal) {
    return this.request("POST", personalCanvasRoute(canvasId, "unlink"), request, signal);
  }
  /** The selected owner's source-specific agent access controls. */
  personalDelegates(sourceCanvasId, actorId, signal) {
    return this.request("GET", personalDelegatesRoute(sourceCanvasId, void 0, actorId), void 0, signal);
  }
  /** Explicitly allow or revoke one agent on this exact dataset. */
  setPersonalDelegate(sourceCanvasId, agentId, request, signal) {
    return this.request("PUT", personalDelegatesRoute(sourceCanvasId, agentId), request, signal);
  }
  /** Authoritative owner/delegate reading, with a blob-free summary mode. */
  readPersonal(canvasId, request, signal) {
    return this.request("POST", personalCanvasRoute(canvasId, "read"), request, signal);
  }
  /** The connected home's catalogue, without canvas admission or identity claims. */
  publicCanvases() {
    return this.request("GET", PUBLIC_CANVASES_ROUTE);
  }
  /** Publish or unlist the concrete link an owner inspected. */
  setPublicListing(canvasId, grantId, listed, actorId) {
    return this.request("PUT", publicListingRoute(canvasId, grantId), {
      listed,
      ...actorId ? { actorId } : {}
    });
  }
  grants(canvasId) {
    return this.request("GET", grantsRoute(canvasId));
  }
  /** Provision or re-read a panel extension's actor, badge, and standing grant on `canvasId`. */
  panelActor(canvasId, itemId) {
    return this.request("POST", panelActorRoute(canvasId, itemId), {});
  }
  createGrant(canvasId, subject, capability, actorId) {
    return this.request("POST", grantsRoute(canvasId), {
      subject,
      // Sent whenever it is not edit (`narrowed`), so an older home never
      // meets the field for the one value it has always meant by omission.
      ...narrowed(capability) ? { capability } : {},
      ...actorId ? { actorId } : {}
    });
  }
  /**
   * Keep somebody out (roles phase 3): a bar, written directly. The same
   * POST as an invitation with `bars: true` and no rung; the home replaces
   * any live row naming them and sweeps, so a person inside on the link is
   * put out by the write.
   */
  bar(canvasId, subject, actorId) {
    return this.request("POST", grantsRoute(canvasId), {
      subject,
      bars: true,
      ...actorId ? { actorId } : {}
    });
  }
  /** No body, deliberately: a DELETE that declares `application/json` and
   * sends nothing is a Fastify parse error, and a request with nothing to say
   * should not announce a content type. `bar` is `?bar=1` — revoke and keep
   * them out in one request (roles phase 3); the route's spelling is core's. */
  revokeGrant(canvasId, grantId, actorId, bar) {
    return this.request(
      "DELETE",
      grantRevokeRoute(canvasId, grantId, { ...actorId ? { actorId } : {}, ...bar ? { bar } : {} })
    );
  }
  // ---- the space: a named set of canvases access is set on once (roles phase 4) ----
  //
  // The same routes the canvas list's headings and the space's Share dialog
  // drive, built from core's spellings. All at the home; on a replica the
  // daemon forwards through its one home and refuses on a mixed rig.
  spaces() {
    return this.request("GET", SPACES_ROUTE);
  }
  createSpace(name, actorId) {
    return this.request("POST", SPACES_ROUTE, { name, ...actorId ? { actorId } : {} });
  }
  /** No body, for `revokeGrant`'s reason; the actor rides the query. */
  deleteSpace(spaceId, actorId) {
    return this.request("DELETE", spaceActingRoute(spaceRoute(spaceId), actorId));
  }
  addToSpace(spaceId, canvasId, actorId) {
    return this.request("PUT", spaceCanvasRoute(spaceId, canvasId), actorId ? { actorId } : {});
  }
  removeFromSpace(spaceId, canvasId, actorId) {
    return this.request("DELETE", spaceActingRoute(spaceCanvasRoute(spaceId, canvasId), actorId));
  }
  spaceGrants(spaceId) {
    return this.request("GET", spaceGrantsRoute(spaceId));
  }
  createSpaceGrant(spaceId, subject, capability, actorId) {
    return this.request("POST", spaceGrantsRoute(spaceId), {
      subject,
      ...narrowed(capability) ? { capability } : {},
      ...actorId ? { actorId } : {}
    });
  }
  barOnSpace(spaceId, subject, actorId) {
    return this.request("POST", spaceGrantsRoute(spaceId), {
      subject,
      bars: true,
      ...actorId ? { actorId } : {}
    });
  }
  revokeSpaceGrant(spaceId, grantId, actorId, bar) {
    return this.request(
      "DELETE",
      spaceGrantRevokeRoute(spaceId, grantId, { ...actorId ? { actorId } : {}, ...bar ? { bar } : {} })
    );
  }
  /** **Every canvas in this space**: the link on each canvas set to a rung,
   * or turned off, in one request; the answer says how many it reached. */
  setSpaceLink(spaceId, capability, actorId) {
    return this.request("POST", spaceLinkRoute(spaceId), {
      capability,
      ...actorId ? { actorId } : {}
    });
  }
  // ---- the group: a named set of people access is given to once (roles phase 5) ----
  //
  // `isocan group` and `isocan share group:<name>` drive these; the Groups
  // panel on the canvas list and the Share dialog's picker drive the same
  // routes. All at the home.
  /** The groups this badge's actors made, members and all. */
  groups() {
    return this.request("GET", GROUPS_ROUTE);
  }
  createGroup(name, actorId) {
    return this.request("POST", GROUPS_ROUTE, { name, ...actorId ? { actorId } : {} });
  }
  /** One group: members for its maker; name and size for anybody a live
   * row naming it lets see it. */
  group(groupId) {
    return this.request("GET", groupRoute(groupId));
  }
  addGroupMember(groupId, attribute, actorId) {
    return this.request("PUT", groupMemberRoute(groupId, attribute), actorId ? { actorId } : {});
  }
  /** No body; the actor rides the query. */
  removeGroupMember(groupId, attribute, actorId) {
    return this.request("DELETE", groupActingRoute(groupMemberRoute(groupId, attribute), actorId));
  }
  deleteGroup(groupId, actorId) {
    return this.request("DELETE", groupActingRoute(groupRoute(groupId), actorId));
  }
  // ---- your own surfaces: kill-a-badge (phase 9) ----
  //
  // Not canvas-scoped, unlike the grant routes above, because a badge is not
  // about one canvas: ending one ends that holder's recognition everywhere at
  // once. On a replica the daemon forwards both to the home, which is where
  // the badge that matters lives — see `HomeConnection.badges`.
  badges() {
    return this.request("GET", BADGES_ROUTE);
  }
  /** No body, for `revokeGrant`'s reason. */
  killBadge(badgeId) {
    return this.request("DELETE", badgeRoute(badgeId));
  }
  // ---- passes: the escalation credential (Scene 5) ----
  //
  // Two routes, deliberately different shapes, and the CLI does not get to
  // decide which: `passesRoute` is canvas-scoped so the door has already
  // asked whether this badge may mint for this canvas, and `PASS_REDEEM_ROUTE`
  // is flat because the redeemer is BY DEFINITION not admitted yet. Both
  // spellings come from `@isocan/core`, like the grant routes above and for
  // the same reason — stage 3's dialog drives the identical pair.
  //
  // On a replica both forward to the home. That is not an optimization: a pass
  // is desk state, single-use is only single across the desk that holds the
  // row, and the badge a redeemed pass endows has to be the one the HOME will
  // see presented. Nothing here has to know that, which is the point.
  /** Mint one for this canvas. `actorId` endows the claim; omitting it mints
   * the admission-only shape. The token comes back exactly once. */
  mintPass(canvasId, actorId) {
    return this.request("POST", passesRoute(canvasId), actorId ? { actorId } : {});
  }
  /** One pass this badge minted, read back without its secret: whether it
   * was spent, and by which badge (`redeemedBy`). `unknown-pass` for any
   * pass this badge did not mint. */
  pass(canvasId, passId) {
    return this.request("GET", passRoute(canvasId, passId));
  }
  /**
   * Redeem one: this daemon's badge comes away admitted at the home and, when
   * the pass named a claim, holding it.
   *
   * **The answer is the only announcement there will ever be.** The handoff
   * row carries no session key by design, and `GET /api/actors` is keyed by
   * session key — so a caller that throws this response away cannot ask for
   * it again, and the identity the pass endowed becomes unreachable from this
   * machine even though the badge still holds it. Replica setup opts into
   * local adoption so the daemon saves it alongside its badge writes. Direct
   * setup leaves the remote machine alone and saves it in the CLI process.
   */
  redeemPass(token, home, adoptIdentity3 = false) {
    const elsewhere = home !== void 0 && normalizeHomeUrl(home) !== normalizeHomeUrl(this.base);
    return this.request("POST", PASS_REDEEM_ROUTE, {
      token,
      ...adoptIdentity3 ? { adoptIdentity: true } : {},
      ...elsewhere ? { home: normalizeHomeUrl(home) } : {}
    });
  }
  /**
   * Ask this daemon to fetch one canvas from its home — the arrival that
   * carries an ADDRESS and no admission (a cloned marker, a pass-less
   * `setup`). `HOME_JOIN_ROUTE` in core carries the reasoning.
   *
   * Refuses `not-a-replica` (409) on a home, which is a fine answer to get:
   * callers that ask speculatively — binding resolution does — carry on and
   * report whatever they were going to report anyway.
   *
   * **`home` is the address the MARKER names**, and passing it is what makes
   * phase 10.3's good case work: a repo cloned onto a machine that has never
   * dialled the home its `.isocan/project.json` names. That used to be refused
   * outright, because joining meant repointing the whole machine; now the
   * daemon opens a link to that address, is tested at its door, and writes the
   * row — and nothing else on this machine moves. Omitting it falls back to
   * the birth default, which is what a marker naming no home deserves.
   */
  async joinFromHome(canvasId, home) {
    const { canvas } = await this.request("POST", HOME_JOIN_ROUTE, {
      canvasId,
      ...home !== void 0 ? { home } : {}
    });
    return canvas;
  }
  /** Drop this machine's copy of a canvas its home no longer has
   *  (`HOME_FORGET_ROUTE` in core says when the daemon refuses). */
  forgetCanvas(canvasId) {
    return this.request("POST", HOME_FORGET_ROUTE, { canvasId });
  }
  /**
   * **Which canvas lives where, and which homes are answering.**
   *
   * The one read behind every per-canvas home question (`HOMES_ROUTE` in core
   * has the list). It replaces the health route's `home` field for everything
   * except "where would the next canvas be born", which is the only thing that
   * field still means.
   */
  homes() {
    return this.request("GET", HOMES_ROUTE);
  }
  /**
   * **Semantic Zoom's cached summaries, by content key** (an experiment;
   * `docs/projects/semantic-zoom/design.md` §5). `sourceIds`, in the keys'
   * order, lets the home answer a key it has no entry for with the newest
   * entry for that source, marked `stale`. A read never makes one.
   *
   * The path is spelled here rather than imported from core's
   * `summariesRoute`, on purpose and measured: any runtime import of
   * `@isocan/core/semantic-zoom` from this file, static or lazy, re-cuts the
   * CLI bundle's chunks and costs `isocan --version` a module past its budget
   * (`test/cli-bundle.test.ts`; 40 → 41, 14 Oct 2026). The CLI's summary
   * tests read and make through these two methods against a real home, so a
   * drift from core's spelling fails there.
   */
  summaries(canvasId, keys, sourceIds) {
    const query = `keys=${keys.join(",")}&for=${sourceIds.map(encodeURIComponent).join(",")}`;
    return this.request("GET", `${summariesPath(canvasId)}?${query}`);
  }
  /**
   * **Ask the home to make one summary** — the route the web's fetcher asks,
   * under the same rules (edit capability, the key's own spend rules, rate,
   * the quiet period). The home collects the words; the client names only the
   * kind and the source. A 202 is `summary-quiet`, carrying `retryAfterMs`.
   */
  makeSummary(canvasId, make) {
    return this.request("POST", summariesPath(canvasId), make);
  }
  /**
   * **What a canvas's summaries have cost** (`GET …/summaries/stats`, phase
   * 3): calls, tokens, makes and hits per day, the hour's budget, the cache.
   * Editors only — it says what somebody's key spent. `days` defaults to 30
   * at the home, at most 90.
   */
  summaryStats(canvasId, days) {
    return this.request("GET", `${summariesPath(canvasId)}/stats${days ? `?days=${days}` : ""}`);
  }
  /** Complete current scope; omitted roots read ambient pins. Reads never move presence. */
  contextManifest(canvasId, request) {
    const query = new URLSearchParams();
    if (request) {
      query.set("roots", request.rootIds.join(","));
      if (request.includeExcluded !== void 0) query.set("includeExcluded", String(request.includeExcluded));
      if (request.expectedRevision !== void 0) query.set("expectedRevision", String(request.expectedRevision));
    }
    return this.request("GET", `${canvasContextRoute(canvasId)}${query.size ? `?${query}` : ""}`);
  }
  /** Frozen provenance belongs to the saved comment, not today's membership. */
  commentContext(canvasId, threadId, commentId) {
    return this.request("GET", commentContextRoute(canvasId, threadId, commentId));
  }
  contextContentPage(canvasId, options) {
    if (!!options.threadId !== !!options.commentId) throw new Error("a saved context requires both thread and comment IDs");
    if (options.threadId && (options.rootIds !== void 0 || options.includeExcluded !== void 0 || options.expectedRevision !== void 0)) throw new Error("saved context already fixes its roots, exclusion policy and revision");
    if (!options.threadId && options.expectedRevision === void 0) throw new Error("live context paging requires expectedRevision from its manifest");
    const query = new URLSearchParams();
    if (options.rootIds !== void 0) query.set("roots", options.rootIds.join(","));
    for (const field of ["offset", "limit", "face", "includeExcluded", "expectedRevision"]) {
      if (options[field] !== void 0) query.set(field, String(options[field]));
    }
    const route = options.threadId ? commentContextRoute(canvasId, options.threadId, options.commentId) : canvasContextRoute(canvasId);
    return this.request("GET", `${route}/content${query.size ? `?${query}` : ""}`);
  }
  /** A bounded ordinary-source history head; the authority refuses personal sources before reads. */
  recapHead(canvasId, signal) {
    return this.request("GET", recapHeadRoute(canvasId), void 0, signal);
  }
  async snapshot(canvasId, signal) {
    const snapshot = await this.request("GET", `/api/projects/${canvasId}/canvas`, void 0, signal);
    this.observedGroupModes.set(canvasId, snapshot.project.groupMode ?? "legacy");
    return snapshot;
  }
  /** How this home serves — today, only whether a content origin exists. */
  serving() {
    return this.request("GET", SERVING_ROUTE);
  }
  /** The name each actor goes by now. A snapshot already carries this; it is
   * fetched on its own for commands that print names without one. */
  actorNames() {
    return this.request("GET", "/api/names");
  }
  /** Who is an agent — actor id → "agent" for every actor whose last claim
   * came from a harness that is not a person's; people absent. A daemon from
   * before the route answers its SPA fallback, which parses to nothing. */
  actorKinds() {
    return this.request("GET", ACTOR_KINDS_ROUTE);
  }
  /** Who is on which canvas right now, across every room this daemon can see
   * and the caller may enter — see `PRESENCE_WHERE_ROUTE`. */
  presenceWhere() {
    return this.request("GET", PRESENCE_WHERE_ROUTE);
  }
  /** What changed, for the person using this — release notes from the home
   *  this CLI is talking to, so what it lists is what that home is running. */
  news() {
    return this.request("GET", NEWS_ROUTE);
  }
  /**
   * **Ask the home's judge** (`JUDGMENT_ROUTE`) — a question file in the
   * judge's request shape, answered with the home's key, in the judge's answer
   * shape. Refused with `judgment-unavailable` when the home holds no key.
   */
  judgment(request) {
    return this.request("POST", JUDGMENT_ROUTE, request);
  }
  /**
   * **Draw a mood-board spread** (`POST /api/m/mood/image`, moodboard phase 0): the
   * home wraps the words in its template, spends its Gemini key, and adds the
   * tiles as `actor`; the answer names them. Refusals arrive as the home's
   * codes (`image-refused`, `image-owner-only`, `image-unavailable`, …).
   */
  image(request) {
    return this.request("POST", imagePath, request);
  }
  /**
   * **Read dominant colour swatches from an image item** (`POST /api/m/mood/swatches`,
   * moodboard phase 2): uses `sharp` when the home has it, or falls back to a
   * picture-capable text model (`estimated: true`).
   */
  imageSwatches(request) {
    return this.request("POST", swatchesPath, request);
  }
  /** Every slash command available here: built-ins under this home's own. */
  commands() {
    return this.request("GET", `/api/commands`);
  }
  /** Write one for this home. `text` is the file, frontmatter and all. */
  saveCommand(name, text) {
    return this.request("PUT", `/api/commands/${encodeURIComponent(name)}`, { text });
  }
  /** Remove one of this home's; the built-in of that name comes back. */
  deleteCommand(name) {
    return this.request("DELETE", `/api/commands/${encodeURIComponent(name)}`);
  }
  /** With waitMs, the daemon long-polls: holds until an entry lands past
   * `since` or the window closes (empty array). */
  /** The bound directory's listing — owner-scoped, answered only by the
   * canvas's own local daemon (`tree.ts` has the rules). */
  getTree(canvasId) {
    return this.request("GET", `/api/projects/${canvasId}/tree`);
  }
  /** Write an item's current version out to the directory bound here — the
   * other direction from `＋` (`docs/projects/workbench/files-on-disk.md`). */
  writeItem(canvasId, itemId, force = false) {
    return this.request("POST", `/api/projects/${canvasId}/write`, { itemId, force });
  }
  /** What this machine's disk says about the canvas's tracked items. */
  getBacking(canvasId) {
    return this.request("GET", `/api/projects/${canvasId}/backing`);
  }
  getLog(canvasId, since, waitMs) {
    const wait = waitMs !== void 0 ? `&waitMs=${waitMs}` : "";
    return this.request("GET", `/api/projects/${canvasId}/oplog?since=${since}${wait}`);
  }
  /** What `gc` compacted out of the live log, oldest first — empty until a
   * compaction has happened. `getLog` + this is the complete history. */
  getArchivedLog(canvasId) {
    return this.request("GET", `/api/projects/${canvasId}/oplog/archive`);
  }
  /** Every canvas at once. Omit `cursors` to seed at "now"; otherwise the
   * daemon long-polls until an op lands on any canvas. `signal` aborts a held
   * poll — what lets `tail()` stop listening mid-window instead of after it. */
  watchLog(request, signal) {
    return this.request("POST", "/api/oplog/watch", request, signal);
  }
  // ---- the durable park cursor (on-demand phase 1) ----
  /** Adopt (or create) this actor's cursor row on a canvas. The returned
   * `parkId` is the lease every delivery and advance must carry. */
  parkClaim(request) {
    return this.request("POST", "/api/park/claim", request);
  }
  /** A wake handed entries out — record the high-water. Refused with
   * `PARK_ADOPTED_CODE` when another park has adopted the row. */
  parkDelivered(request) {
    return this.request("POST", "/api/park/delivered", request);
  }
  /** A lap matched nothing — settle the noise without a turn. Same refusal. */
  parkAdvance(request) {
    return this.request("POST", "/api/park/advance", request);
  }
  /** The rc's connection-bound liveness (phase 6): held open for `waitMs`,
   * during which these agents read as answerable. Re-issue back-to-back;
   * the fact dies with the socket, which is the whole point. The response
   * carries any web asks that arrived while held (agent-custody) — the rc
   * enrolls each and keeps holding. */
  rcHold(request, signal) {
    return this.request("POST", "/api/rc/hold", request, signal);
  }
  /** Explicit release when an rc stops (issue #308), beside socket close:
   * on a hosted home an aborted fetch's close can take seconds to cross
   * Cloud Run's front end, so `stop()` releases the hold at once before
   * aborting its long polls. */
  rcRelease(request) {
    return this.request("POST", "/api/rc/release", request);
  }
  /** Who a live rc answers for on this canvas — and whether any is parked at
   * all — as the canvas's home has it: a daemon that is not the home asks the
   * home and folds in its own holds (issue #306). */
  rcAnswering(canvasId) {
    return this.request("GET", rcAnsweringRoute(canvasId));
  }
  undo(canvasId, actor) {
    return this.request("POST", `/api/projects/${canvasId}/undo`, { actor });
  }
  redo(canvasId, actor) {
    return this.request("POST", `/api/projects/${canvasId}/redo`, { actor });
  }
  /** Ask whether the home holds every blob this canvas names, and optionally
   *  send the ones it does not. */
  reconcileBlobs(canvasId, push) {
    return this.request("POST", `/api/projects/${canvasId}/blobs/reconcile`, { push });
  }
  /** Send a canvas to another home, or ask what that would move. */
  teleport(canvasId, to, dryRun) {
    return this.request("POST", `/api/projects/${canvasId}/teleport`, { to, dryRun });
  }
  /** Hand a home a whole canvas as somebody else's log — teleport's far end,
   *  and what `isocan import` restores a backup through. Creates, never
   *  merges: a canvas already at the home is refused. */
  adopt(canvasId, entries) {
    return this.request("POST", `/api/projects/${canvasId}/adopt`, { entries });
  }
  gc(canvasId, request) {
    return this.request("POST", `/api/projects/${canvasId}/gc`, request);
  }
  /** Every canvas this badge is admitted to at this home, in one sweep — the
   * same per-canvas policy, aggregated (phase 13.7). Names no canvas, so it
   * works in a directory that is bound to none. */
  gcHome(request) {
    return this.request("POST", HOME_GC_ROUTE, request);
  }
  // ---- the operator (docs/projects/operator/design.md, phase 1) ----
  //
  // **Two reads, and each one presents a proof that was made a moment ago in a
  // browser.** They are here, on the typed route surface, rather than in the
  // CLI's own `fetch`, for this class's whole reason: everything a surface can
  // ask a daemon is one method with one shape, and a second spelling of the
  // proof header is a second place for it to drift from the server's.
  //
  // Nothing here holds the token. It is a parameter, used for one request and
  // dropped with the stack frame — decision D2's "the CLI holds the token in
  // memory for one invocation", expressed as the absence of a field.
  /** What this home holds under that id (journey 1 step 4). Changes nothing. */
  async operatorShow(canvasId, proof) {
    return this.request(
      "GET",
      `/api/operator/canvases/${encodeURIComponent(canvasId)}`,
      void 0,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /** The ledger, newest first — the operator reads it and nobody else does. */
  async operatorLog(proof, options = {}) {
    const query = new URLSearchParams();
    if (options.target) query.set("target", options.target);
    if (options.limit !== void 0) query.set("limit", String(options.limit));
    const suffix = query.toString();
    return this.request(
      "GET",
      `${OPERATOR_LOG_ROUTE}${suffix ? `?${suffix}` : ""}`,
      void 0,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  // ---- operator phase 2: the look and the takedown ----
  //
  // The first operator methods that CHANGE anything, so they are POSTs, and
  // they carry the proof in exactly the header the two reads above carry it
  // in. Nothing here holds the token: a parameter, one request, dropped with
  // the stack frame (decision D2).
  /** Mint the look — a pass this home redeems into the operator's browser as
   * an admission at `view` until `until`. The address to open is built by
   * `operatorLookUrl` in core, from the home the caller proved at. */
  async operatorLook(canvasId, proof, request) {
    return this.request(
      "POST",
      `/api/operator/canvases/${encodeURIComponent(canvasId)}/look`,
      request,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /** Take it down, or lift it. One method and one route for both, because
   * they are one act with a direction: the reach, the row and the refusals are
   * the same shape either way, and a second verb would be a second place for
   * the ledger's `act` to be spelled. */
  async operatorTakedown(canvasId, proof, request) {
    return this.request(
      "POST",
      `/api/operator/canvases/${encodeURIComponent(canvasId)}/takedown`,
      request,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /**
   * **End a surface** (operator phase 4) — by badge id, actor id or
   * `email:` address, which is the id a report names. Sent twice by the verb:
   * once with `preview` to read the reach, once to act on it. Same header,
   * same proof, same shape as the takedown.
   */
  async operatorEnd(target, proof, request) {
    return this.request(
      "POST",
      `/api/operator/end/${encodeURIComponent(target)}`,
      request,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /**
   * **Turn off a grant** (operator phase 5) — on a canvas or a space, by the
   * subject a report names, with `bar` to keep them out as the owner's
   * `?bar=1` does. Same header, same proof, same shape as the takedown.
   */
  async operatorRevoke(target, proof, request) {
    return this.request(
      "POST",
      `/api/operator/revoke/${encodeURIComponent(target)}`,
      request,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /**
   * **Refuse at the door** (operator phase 6) — a subject a report names:
   * `email:…`, `repo:…`, `actor:…` or `net:<cidr>`, with `for` to expire it
   * and `lift` to end it early. Same header, same proof, same shape as the
   * takedown. The subject rides in the path, URL-encoded, because a `net:`
   * carries a slash.
   */
  async operatorRefuse(subject, proof, request) {
    return this.request(
      "POST",
      `/api/operator/refuse/${encodeURIComponent(subject)}`,
      request,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /**
   * **Erase the bytes** (operator phase 3) — the one operator act that cannot
   * be lifted, and the one whose body is a single word. The route refuses
   * without `force`, and refuses on a canvas that is not taken down whatever
   * `force` says. Same header, same proof, same shape as the takedown.
   */
  async operatorPurge(canvasId, proof, request) {
    return this.request(
      "POST",
      `/api/operator/canvases/${encodeURIComponent(canvasId)}/purge`,
      request,
      void 0,
      { [OPERATOR_PROOF_HEADER]: proof }
    );
  }
  /**
   * **The sentence, for the people it happened to** — not an operator read.
   *
   * With a canvas id: that one, answered to anybody, because the door already
   * says it in its refusal. Without: the ones in force among the canvases this
   * badge may see, which is what a canvas list draws beside its rows.
   */
  async takedowns(canvasId) {
    const suffix = canvasId ? `?${TAKEDOWNS_CANVAS_PARAM}=${encodeURIComponent(canvasId)}` : "";
    return this.request("GET", `${TAKEDOWNS_ROUTE}${suffix}`);
  }
  /** Per-user BYOK keys stored for the authenticated caller on this home (`GET /api/me/keys`). */
  async listUserKeys() {
    return this.request("GET", userKeysPath);
  }
  /** Store a sealed per-user BYOK key for the authenticated caller (`PUT /api/me/keys/:provider`). */
  async setUserKey(provider, key) {
    return this.request("PUT", `${userKeysPath}/${encodeURIComponent(provider)}`, { key });
  }
  /** Remove the authenticated caller's per-user BYOK key (`DELETE /api/me/keys/:provider`). */
  async deleteUserKey(provider) {
    return this.request("DELETE", `${userKeysPath}/${encodeURIComponent(provider)}`);
  }
  /** List async jobs recorded on this canvas's items (`GET /api/projects/:id/jobs`). */
  async listJobs(canvasId) {
    return this.request("GET", jobsRoute(canvasId));
  }
  /** Inspect a single async job on this canvas (`GET /api/projects/:id/jobs/:jobId`). */
  async getJob(canvasId, jobId) {
    return this.request("GET", jobRoute(canvasId, jobId));
  }
  /** Abandon an active async job (`POST /api/projects/:id/jobs/:jobId/abandon`). */
  async abandonJob(canvasId, jobId, body) {
    return this.request("POST", jobAbandonRoute(canvasId, jobId), body ?? {});
  }
  /** Retry a terminal async job on the same item (`POST /api/projects/:id/jobs/:jobId/retry`). */
  async retryJob(canvasId, jobId, body) {
    return this.request("POST", jobRetryRoute(canvasId, jobId), body ?? {});
  }
  /** Call a module's server route (`/api/m/<module>/<path>`) through the daemon's authenticated transport. */
  async moduleRequest(method, route, body, signal) {
    if (!route.startsWith("/api/m/")) {
      throw new Error(`moduleRequest expects a /api/m/<module>/<path> route, got "${route}"`);
    }
    return this.request(method, route, body, signal);
  }
  async uploadBlob(canvasId, data, mimeType, filename, signal) {
    signal = this.requestSignal(signal);
    signal?.throwIfAborted();
    const send = async () => {
      const [auth, session] = await Promise.all([this.authHeader(), this.sessionHeaders()]);
      signal?.throwIfAborted();
      return this.fetcher(`${this.base}/api/projects/${canvasId}/blobs`, {
        method: "POST",
        headers: {
          ...auth,
          ...session,
          ...this.policyHeaders(),
          "Content-Type": mimeType,
          [FILENAME_HEADER]: encodeFilename(filename)
        },
        body: new Uint8Array(data),
        ...signal ? { signal } : {}
      });
    };
    let res = await send();
    if (res.status === 401 && await this.reBadge(signal)) res = await send();
    const json = await res.json().catch(() => null);
    signal?.throwIfAborted();
    if (!res.ok) throw new ApiError(res.status, json?.error ?? `HTTP ${res.status}`, json?.code);
    return json;
  }
  async downloadBlob(canvasId, blobHash, signal) {
    signal = this.requestSignal(signal);
    signal?.throwIfAborted();
    const send = async () => {
      const headers = { ...await this.authHeader(), ...await this.sessionHeaders(), ...this.policyHeaders() };
      signal?.throwIfAborted();
      return this.fetcher(`${this.base}/api/projects/${canvasId}/blobs/${blobHash}`, {
        headers,
        ...signal ? { signal } : {}
      });
    };
    let res = await send();
    if (res.status === 401 && await this.reBadge(signal)) res = await send();
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      throw new ApiError(res.status, json?.error ?? `blob not found: ${blobHash}`, json?.code, json?.reason);
    }
    return new Uint8Array(await res.arrayBuffer());
  }
};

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
  const { designReviewPort: designReviewPort2 } = await import("./design-review-node-44LXNVZ7.mjs");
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
  OPERATIONS_ROUTE,
  platformFetch,
  DaemonRoutes,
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

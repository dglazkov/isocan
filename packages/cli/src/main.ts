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

import { classifyAutomaticSource } from "@isocan/api/context";
import { contextPinPort, pinFromSource } from "@isocan/api";
import { registerPersonalContext } from "./personal-context.ts";
import { noteOnBench, registerBench } from "./bench.ts";
import { summaryColumn, summaryReport, summaryStatsReport } from "./summary.ts";
import { registerKeys } from "./keys.ts";
import { registerModel } from "./model.ts";
import { registerModels } from "./models.ts";
import { registerJobs } from "./jobs.ts";
import { registerTweak } from "./tweak.ts";
import { makeTextAnchor, resolveTextAnchor, quoteRange, SOURCE_PATH_PROP, threadTargetItem } from "@isocan/core";
// The copy lint's tells: slop.ts is eager already, so it is handed to the lazy lint rather than imported by it.
import { SLOP_RULES } from "@isocan/core";
import { CanvasGroups, insertedItemBox, resolveCanvasGroupRef } from "@isocan/api";
import { registerAreaAliases, registerCanvasGroups, reportCanvasGroup } from "./canvas-groups.ts";
import { registerContextReads, reportContext, contextReceipt } from "./context-reads.ts";
import { registerQuestionnaires } from "./questionnaire.ts";
import { registerDesignSystems } from "./design-system.ts";
import { designGovernsNotes, designReleasedNotes } from "./design-scope-notes.ts";
import { designUnuse, designUse, ownDesignSystemAt } from "@isocan/core/design-use";
import { moodBoardRead } from "@isocan/core/mood";
import { MOTION_PROPS } from "@isocan/core/motion";
import { cleanupNoun, cleanupOps, cleanupSelection, parseBefore, type CommentFilter } from "@isocan/core/chatclean";
import { registerDesignRequests } from "./design-request.ts";
import { registerDesignDecisions } from "./design-decision.ts";
import { registerDesignReviews, runDesignRepair } from "./design-review.ts";
import { registerDesignCraft } from "./design-craft.ts";
import { groupPlacementFor, insertionOperation, insertionReceiptPlacement, parseGroupCell } from "./group-placement.ts";
import { codexSandboxAsked, codexSandboxSpec } from "./codex-sandbox.ts";
import { existsSync, promises as fs } from "node:fs";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { packageBin, packagePath, packageRoot } from "@isocan/core/packageroot";
import { Command, Option } from "commander";
import type {
  AgentRules,
  EnrolledAgent,
  RcPolicy,
  Persona,
  RunFinding,
  Actor,
  BadgeSummary,
  CanvasAddress,
  CanvasLinkState,
  CanvasSnapshotResponse,
  GcReport,
  GrantSubject,
  CommentThread,
  Item,
  ItemVersion,
  NewComment,
  Operation,
  Placement,
  PresenceSession,
  Canvas,
  MintPassResponse,
  Capability,
  Grant,
  GrantResponse,
  GroupView,
  Space,
  SweepReport,
  WatchedLogEntry,
} from "@isocan/core";
import {
  fitMoves,
  groupChildren,
  groupDescendants,
  groupSelectionRoots,
  isGroupItem,
  prunedVersions,
  type FitTarget,
  BROWSER_MIME,
  DEFAULT_PORT,
  DRAWING_FILENAME,
  DRAWING_MIME,
  besideBox,
  drawingProperties,
  inkFromSvg,
  isBesideSide,
  DRAWING_TITLE,
  COMMAND_NAME,
  IDENTITY_COLORS,
  INSTALL_SPEC,
  LINK,
  NOT_ADMITTED,
  WITHDRAWN,
  // operator phase 2: the look, the takedown, and the sentence every surface
  // shows — rendered in core so the tab, the terminal and the list say one
  // thing (`takedown.ts`).
  TAKEDOWN_REASONS,
  TAKEN_DOWN,
  // operator phase 4: a badge that was ended, and the sentence it reads.
  ENDED,
  takedownDateShort,
  // operator phase 5: a grant the operator turned off, and the sentence the
  // owner reads about it — on the row, rendered in core (`revoked.ts`).
  revokedSentence,
  // The operator's own verbs, and the phase-6 refusal words they print, live
  // in `operator.ts` (`registerOperator`).
  grantSubjectOf,
  atLeast,
  capabilityOf,
  capabilityWord,
  canListGrant,
  isListedGrant,
  isBar,
  isCapability,
  normalizeSubject,
  sameSpaceName,
  sameGroupName,
  groupIdOf,
  groupSubject,
  PASS_TTL_MS,
  actorNameIn,
  canvasUrl,
  itemUrl,
  sessionState,
  urlWithPass,
  workbenchUrl,
  canvasUrlWithPass,
  embedCanvasUrl,
  splitPassFragment,
  parseCanvasAddress,
  parseExportTarget,
  describeExportedCanvas,
  EXPORT_LAYOUT,
  setupCommand,
  cancelledSince,
  commandFileText,
  findCommand,
  parseCommandFile,
  collectCanvasActors,
  bySeverity,
  checkDesign,
  designSystemProperties,
  readToolExtension,
  toolCapabilities,
  toolExtensionItems,
  toolProperties,
  readPanelExtension,
  panelActor,
  panelActorId,
  panelActorsIn,
  panelCapabilities,
  panelExtensionItems,
  panelProperties,
  type PanelExtension,
  type PanelSide,
  toCss,
  toDtcg,
  ALIGN_EDGES,
  itemKinds,
  designScopeStanding,
  resolvePlacement,
  DESIGN_SYSTEM_LIMIT,
  designSkipPatch,
  designUnskipPatch,
  designSkipped,
  registerModule,
  MODULE_API_VERSION,
  PROPOSED,
  unknownProposals,
  isDataOnly,
  assetProblems,
  refusedContributions,
  type RefusedContribution,
  enginesSatisfied,
  moduleSlug,
  modulePageUrl,
  withModuleCommands,
  type ModuleManifest,
  alignMoves,
  annotationsOf,
  distributeMoves,
  drawingViewBox,
  SHORTCUTS,
  formatMoves,
  tidyMoves,
  inScope,
  anchorOf,
  CURSORS,
  cursorOf,
  cursorPatch,
  cursorSignal,
  TEXT_ATTENTION_MS,
  GROUND_MAX_BYTES,
  isCursor,
  noCursorPatch,
  groundOf,
  groundPatch,
  hasGround,
  toneOfGround,
  anchorPatch,
  isTheme,
  noThemePatch,
  themeOf,
  themePatch,
  THEMES,
  LIVING,
  isLiving,
  isShelved,
  shelvePatch,
  shelvedAt,
  unshelvePatch,
  type ShelfScope,
  formatScope,
  shortcutsAsText,
  markShortcuts,
  elapsedLabel,
  isIdentityColor,
  isDrawingItem,
  skillNameFrom,
  // This file already has a `skillSource`: the directory of the skill this
  // build ships. Core's answers a different question — where a PUBLISHED
  // skill lives — so it comes in under a name that says which.
  skillSource as publishedSkill,
  itemKind,
  mergeDrawings,
  renamedFilename,
  titleSlug,
  mainThread,
  anchorAtFraction,
  anchorOffset,
  buildCorpus,
  buildRecap,
  harvestPreferences,
  cleanFilePath,
  FACE_PROP,
  FILE_PROP,
  NAMED_FACE_IDS,
  VISUAL_FILE_PROP,
  isNamedFaceId,
  sourceFaceOf,
  visualFaceOf,
  type ItemFaceId,
  type NamedFaceId,
  type VisualFace,
  copyProperties,
  duplicatePlacements,
  newGroupId,
  ownsCanvas,
  TEXT_FACES,
  TEXT_FILENAME,
  TEXT_MIME,
  TEXT_PROPERTIES,
  TEXT_STYLES,
  TEXT_COLOURS,
  TEXT_FONTS,
  textStyleFrom,
  textColourChoice,
  textColourWarnings,
  textFontChoice,
  textLookProperties,
  textPropsPatch,
  AREA_FILENAME,
  AREA_MIME,
  AREA_PROPERTIES,
  AREA_TINT_PROP,
  BOARD_GAP,
  BOARD_PROP,
  BRIEF_PROP,
  boardLayout,
  boardAreaFor,
  briefCard,
  briefItem,
  DESK_OF_PROP,
  deskTitle,
  cellSpot,
  canvasItemOf,
  CANVAS_ITEM_SIZE,
  DOC_MIME,
  DOC_SYNCED_PROP,
  classifyAddable,
  type AddKind,
  harvestConverge,
  docFilenameFrom,
  docProperties,
  docStale,
  docSyncedAt,
  googleDocId,
  isGoogleDocItem,
  sourceOf,
  areaInner,
  findArea,
  freeSpotIn,
  areaEnclosing,
  itemsIn,
  isTextItem,
  textBox,
  textNodeFit,
  textNodeRefit,
  textTitle,
  fileOf,
  newItemId,
  newCanvasId,
  newThreadId,
  newVersionId,
  newOpId,
  // Core's is the pure, total computation; this file's `normalizeHomeUrl`
  // wraps it with the refusals a person typing an address has earned. Two
  // names because they answer two questions — see both doc comments.
  normalizeHomeUrl as normalizeAddress,
  normalizeSiteUrl,
  siteFilename,
  siteLabel,
  importDesign,
  importedBody,
  serializeDesign,
  contextReport,
  convergePlan,
  convergeOps,
  docketAnswer,
  docketSlug,
  docketVerdict,
  DOCKET_CLAIM,
  DOCKET_MARKS,
  type DocketVerdict,
  preferPatch,
  unpreferPatch,
  preferredOver,
  isRefusal,
  openAsks,
  itemThread,
  bindVerdict,
  takenSentence,
  PERSONA_DIR,
  parsePersona,
  goalLine,
  personaWarnings,
  escalatedTo,
  runFindings,
  tallyOutcomes,
  inboxNewestFirst,
  newSince,
  latelyOrder,
  movedSince,
  inboxTally,
  inboxLine,
  namesFor,
  PARK_ADOPTED_CODE,
  dispatchReason,
  answerPolicy,
  policyWords,
  mayWake,
  refusedMentions,
  sameActor,
  turnedAwayLine,
  LISTEN_ANYONE,
  listenWords,
  listenGrants,
  type ListenEntry,
  listenUntil,
  spellListen,
  untilWords,
  rulesOf,
  docStatus,
  statusProblems,
  toJsonCanvas,
  describeLosses,
  contextMark,
  markPatch,
  formatContextSource,
  layersReport,
  memoryOf,
  memoryPatch,
  contextSheet,
  contextSheetSpot,
  CONTEXT_SHEET_SIZE,
  CONTEXT_SHEET_TITLE,
  MEMORY_PROP,
  type MetaPatch,
  canvasIdOf,
  automaticCanvasTarget,
  isCanvasItem,
  markLabel,
  isSlide,
  slidePatch,
  slides,
  SLIDE_EMOJI,
  DECK_TRANSITIONS,
  deckTransitionHint,
  deckTransitionLabel,
  deckTransitionOf,
  deckTransitionPatch,
  isDeckTransition,
  isDeckTransition3d,
  deckPages,
  deckHtml,
  isNote,
  noteFor,
  noteProperties,
  noteSpot,
  notesMarkdown,
  notesOn,
  deckUrl,
  type DeckPageContent,
  majors,
  majorLine,
  track,
  past,
  span,
  ago,
  opWords,
  sortCanvases,
  filterCanvases,
  isCanvasSort,
  CANVAS_SORTS,
  FORMAT_MODES,
  isFormatMode,
  type FormatMode,
  lensActs,
  lensEntries,
  lensLive,
  lensLiveList,
  lensLiveWords,
  lensGroups,
  lensShape,
  lensStanding,
  standingWords,
  lensSubjects,
  lensSubjectLabels,
  filterLens,
  lensKinds,
  type LensFilter,
  LENS_REFUSAL,
  type LensBy,
  type LensLog,
  type LensSource,
  PAPERS,
  PAPER_SIZE,
  isFaceMark,
  PHASES,
  SPRINT_END,
  phaseSpec,
  parseDuration,
  clockLabel,
  sprintState,
  remainingSeconds,
  phaseOver,
  hidesVotes,
  handInPatch,
  handedInFor,
  agentActorIds,
  tally,
  wallFor,
} from "@isocan/core";
import {
  buildStamp,
  clearGoogleToken,
  describeBuild,
  driveAccount,
  driveModifiedTime,
  fetchGoogleDoc as fetchDocThroughDoors,
  modulesDir,
  paths,
  plausibleSha,
  fileBadgeStore,
  readConfigFile,
  readGoogleToken,
  stalenessOf,
  writeGoogleToken,
  type FetchedDoc,
} from "@isocan/server";
import { canvasRefOf, makeCtx, metaPatch, readConfig, writeConfig, type Ctx } from "./ctx.ts";
import type { CopyDeck, CopyEdit } from "@isocan/core/copy-deck";
import {
  type HomeRecord,
  type ResolveOptions,
  baseForCwd,
  resolveBase,
  ensureDirBinding,
  homeAddressOf,
  readHomeRecord,
  matchRef,
  resolveCanvas,
} from "@isocan/api";
import {
  bindableRoot,
  dirsOf,
  findBinding,
  markerFile,
  readMarker,
  recordDir,
  removeMarker,
  writeMarker,
} from "@isocan/server";
import { DEFAULT_MODE, DIRECT_VAR, refuseDaemonVerb, resolveDeclared } from "@isocan/api";
import { CanvasHandle, activityRows, buildComment, type CommentContextOptions } from "@isocan/api";
import { defaultCloneDir, gitRemote } from "./gitrepo.ts";
import { ApiError, DaemonClient, type Health } from "@isocan/api";
import { DaemonRoutes, exportCanvases, exportItem, importExport, type ExportReport } from "@isocan/api";
import { gitBackup, type GitBackupReport } from "./backup-git.ts";
import {
  adoptIdentity,
  becomeHomePerson,
  readIdentity,
  claimSessionIdentity,
  resolveOwnerActor,
  linkedCanvasesOf,
  readDesignSystem,
  designSystemPort,
  readDesignAudit,
  readDesignAuditAdvisory,
  readDesignSourceAudit,
  auditDesignSource,
  designAuditFails,
  designAuditPort,
  contextHome,
  type DesignAuditEvidence,
  type CanvasDesignAudit,
  type SourceDesignAudit,
  HOME_CLAIM_KEY,
  noIdentityHere,
  reclaimIdentity,
  resolveIdentity,
  retireStrandedIdentities,
  writeIdentity,
} from "@isocan/api";
import type { ModuleGuide } from "./agent-guide.ts";
import { printDesignAudit } from "./design-audit.ts";
import { EXIT_CONFLICT, EXIT_UNSUPPORTED, appliedResult, conditionalEditOp, conditionalEditSentence, conflictResult, parseExpectedMeta, parseOpId, staleBeforeSending, type ConditionalEditResult } from "./conditional-edit.ts";
import { CLI_MODULES } from "./modules.ts";
import { loadRuntimeModules } from "./runtime-modules.ts";
import type { CliHost, EnrolTemplate } from "./modulehost.ts";
import { harnessSessions } from "@isocan/api";
import { decide, discoverEvery, heldAgents, survey } from "./rc-discover.ts";
import { announceRule, fileRcRows, readRcAgents, removeRcAgent, rollMemory, setRcSessionId, upsertRcAgent, withPreparedRcAgent, type RcAgentRow } from "./rc.ts";
import { actorNamesOn, itemCenter, mapState, nameResolver, runRoom, threadLocus, type RoomAdapter, type RoomState, type RoomTurn } from "@isocan/rc";
import { AcpAgentProcess, adapterEnv } from "./acp.ts";
import { agentSessionOf, keysMovedLines, machineAgentKey, moveToMachineKeys } from "./agent-key.ts";
import { openInBrowser } from "./browser.ts";
import { registerOperator, sweptLine } from "./operator.ts";
import { registerHouseCommand } from "./house.ts";
import { run } from "./run.ts";
import { runPackageScript } from "./package-script.ts";
import { adapterFor, defaultLine, noDefaultLine, noNeedLine, passedEnv, scanHarnesses, setDefaultHarness, storedAgentKeys, type AdapterSpec } from "./harnesses.ts";
import {
  noSandboxLine,
  policyFor,
  runFenced,
  sandboxAsked,
  sandboxLine,
  scanSandbox,
  wrapSpec,
  writeSandboxSettings,
} from "./sandbox.ts";
import {
  checkoutState,
  planUpgrade,
  whichInstall,
  type Install,
  type UpgradePlan,
} from "./upgrade.ts";
import { shaOfRoot } from "@isocan/api";
import {
  adoptGlobal,
  applySwap,
  autoUpgrade,
  currentBuild,
  currentSha,
  flipTo,
  lastRefusal,
  listBuilds,
  upgradePolicy,
  type Adoption,
  type Build,
} from "./managed.ts";
import { findOnPath, globalBinDir, rootOfBin } from "./onpath.ts";
import { applyTitleSourceOption, moveWithMakeRoomGroup, planMakeRoomDisplacements, resolveActualSize } from "./physics.ts";
import { awaitPointPaintAck, buildReplyReceipt, ensureAgentStation, handlePreconditionConflict, makeWaitAgentChecker, parseDoingVerb, parseExpectFlag, receiptConfirmationLine, runContextGraph, runContextView } from "./agent-semantics.ts";
import { handleForActor } from "@isocan/core";
import { installAntigravityPlugin } from "./antigravity-plugin.ts";
import { defaultSize, mimeFor } from "./mime.ts";
import { mimeFromName } from "@isocan/core";
import { inlineHtmlAssets, inlineMarkdownAssets } from "./inline.ts";
import {
  collectProp,
  formatBytes,
  formatProps,
  parseXY,
  printJson,
  printKeyValues,
  printTable,
  truncate,
} from "./output.ts";

const program = new Command();
program
  .name("isocan")
  .description("Isomorphic canvas — same operations as the web app, from your terminal")
  // Not the literal it was: `isocan --version` is the first thing anybody runs
  // to answer "which isocan is this", and `0.1.0` answered it identically for
  // every build ever shipped. This is THIS CLI's build — the daemon's may
  // differ, which is what `isocan status` is for.
  .version(describeBuild(buildStamp()))
  .option("--json", "machine-readable JSON output (any command)")
  .option("--port <port>", "daemon port (default 4441)")
  .option("--agent-help [topic]", "how to collaborate on a canvas as an agent: the protocol, then `--agent-help <topic>` for the rest")
  .option(
    "--canvas <ref>",
    "canvas id or title prefix (default: this directory's binding, then `isocan use --home`)",
  )
  // The old spelling, kept working and kept out of help — same reason the
  // `project` verb keeps its alias.
  .addOption(new Option("--project <ref>").hideHelp())
  // Commander renders an aliased subcommand as `canvas|project`, in the
  // command list and in its own usage line; help advertises the new word only.
  // Inherited by every subcommand.
  .configureHelp({
    commandUsage: (cmd) => {
      let ancestors = "";
      for (let up = cmd.parent; up; up = up.parent) ancestors = `${up.name()} ${ancestors}`;
      return `${ancestors}${cmd.name()} ${cmd.usage()}`;
    },
    subcommandTerm: (cmd) =>
      cmd.name() +
      (cmd.options.length > 0 ? " [options]" : "") +
      cmd.registeredArguments
        .map((arg) => (arg.required ? ` <${arg.name()}>` : ` [${arg.name()}]`))
        .join(""),
  })
  .addHelpText(
    "after",
    `
Agents, start here:
  \`isocan --agent-help\` is the collaboration protocol — naming yourself,
  appearing on the canvas, answering comments, parking on \`wait\` — with
  every verb on one line and a list of topics; \`--agent-help <topic>\` prints
  one. It ships inside this build, so it always describes the commands below.

The system:
  A local daemon owns the state; this CLI and the web app are equal clients.
  Every command here sends the same operation the web app would, so changes
  appear live in any open browser — and vice versa.

  canvas    a canvas; list with \`isocan canvas ls\`
  item       a file rendered on the canvas (markdown, image, video, HTML) at
             x,y world coordinates (+x right, +y down)
  browser    \`isocan browse <url>\` projects a live site onto the canvas —
             point it at the localhost dev server you're building and the
             human watches it run (vite HMR keeps it fresh by itself)
  version    every \`edit\` stacks a new version on the item; \`version promote\`
             brings any older one back to the top; \`version prune --keep N\`
             bounds a stack that a generator keeps growing (not undoable)
  comment    threads pinned to an item (--item) or a spot (--at x,y); write
             @Name to address someone, \`comment anchor\` to re-pin a thread.
             One thread may be \`comment main\`: the canvas's Chat, as the
             web app calls it — docked rather than pinned, and \`wait\` always
             wakes on comments landing there
  undo       per-actor: \`isocan undo\` reverts YOUR last change, never a
             collaborator's
  trash      deleted items are recoverable until \`trash empty --force\`

Conventions:
  <item> and <thread> arguments accept an id, an id prefix, or a title prefix.
  A directory is bound to its canvas by <dir>/.isocan/project.json — written
  automatically when an agent names itself here (\`identity --session\`), or
  by hand with \`isocan use <canvas>\`. Commands run anywhere under it
  resolve there (nearest marker wins, like .git); the marker is meant to be
  committed, so a clone knows which canvas it is. --canvas overrides per
  command; \`isocan use <ref> --home\` sets a fallback for unbound dirs.
  Identity stamps every change you make. A person: \`isocan identity --name
  "You" --home\`. An agent: \`isocan identity --session\` — the daemon hands
  out a free name, or asks for yours with --name. Auto-starts when needed.

Your name (agents, read this):
  You need a name of your own — not your model's or vendor's, and never the
  human's. \`isocan identity --session\` hands you a free one (Isaac, Kenny,
  Nico… — names hiding in the letters of "isocan"); ask for a specific one
  with --name and the daemon refuses it if somebody already answers to it,
  since \`@Name\` addresses people by name. Keep it for the whole
  collaboration so the human can call you back by it.

Presence (automatic once you have a session):
  isocan session start --label "You"    appear as a live cursor on the canvas
  From then on presence follows the work by itself: every operation moves
  your cursor to where it happened, reads narrate themselves ("looking at…",
  "reading the comments…"), waking from \`wait\` lands your cursor on the
  summoning thread, and posting a comment clears your status — done is done.
  isocan session work <item> --say "…"  say it in your own words — your words
                                        outrank the derived narration until
                                        your next comment
  isocan who                            see everyone on the canvas right now
  isocan who --all                      every name the canvas knows, live or not

A typical collaboration loop:
  session start → comment list → session work <item> --say "…" → build →
  edit/add/mv/… → comment reply <thread> "…" → \`isocan wait\` (blocks until
  the next comment that's for you — @-mentions you, lands in the main
  thread, or is in your thread — on this directory's canvas) → repeat.
  The loop's only exit is the human saying so: \`session end\` is theirs to
  ask for, not yours to decide. Every other lap ends parked on \`wait\`.`,
  );

function ctxOf(cmd: Command): Promise<Ctx> {
  return makeCtx(cmd);
}

// ---- presence session (the live cursor) ----
//
// The pointer to "my live session" is PER ACTOR (~/.isocan/sessions/
// <actorId>.json). It used to be one file per home — and since every update
// re-states who is holding the session, two agents sharing that file beat
// each other's actor into one session: Iona's face under Osian's label,
// while Iona's real session starved. One file per actor also means two
// agents never read-modify-write each other's pointer.

interface SessionFile {
  canvasId: string;
  sessionId: string;
  label?: string;
  /** The thread this session picked up, and when. Kept HERE as well as in the
   * daemon so that any command which reads the canvas can notice a
   * cancellation without a second round trip — the snapshot it already
   * fetched has the thread in it. */
  onThread?: string;
  onThreadAt?: string;
  /** Latest hostbridge command for a framed pane on this machine, stamped
   * with `at` (ms) so the pane forwards each CLI-driven camera/focus move
   * once. */
  bridge?: { at: number; message: Record<string, unknown> };
}

async function readSessionFile(home: string, actorId: string): Promise<SessionFile | null> {
  // The old single-pointer file can't say whose it was — that is the bug —
  // so nobody reads it; its session expires on its own TTL.
  await fs.rm(paths.legacySessionFile(home), { force: true }).catch(() => {});
  try {
    return JSON.parse(
      await fs.readFile(paths.cliSessionFile(home, actorId), "utf8"),
    ) as SessionFile;
  } catch {
    return null;
  }
}

async function writeSessionFile(
  home: string,
  actorId: string,
  session: SessionFile | null,
): Promise<void> {
  const file = paths.cliSessionFile(home, actorId);
  if (session === null) {
    await fs.rm(file, { force: true });
  } else {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(session, null, 2));
  }
}

/** Record a hostbridge command on this actor's session file so a framing host
 * pane on this machine can forward it to the embedded canvas. */
async function touchBridge(
  ctx: Ctx,
  canvasId: string,
  message: Record<string, unknown>,
): Promise<void> {
  const active = await readSessionFile(ctx.home, ctx.actor.id);
  if (!active || active.canvasId !== canvasId) return;
  await writeSessionFile(ctx.home, ctx.actor.id, {
    ...active,
    bridge: { at: Date.now(), message },
  });
}

/** The active session for this canvas, or an error telling how to start one. */
async function requireSession(ctx: Ctx, canvasId: string): Promise<SessionFile> {
  const session = await readSessionFile(ctx.home, ctx.actor.id);
  if (!session || session.canvasId !== canvasId) {
    throw new Error("no active session on this canvas — run `isocan session start` first");
  }
  return session;
}

/** Update the session; if it expired while we were thinking, quietly start a
 * fresh one (same label) and retry — working makes you visible again. */
async function touchSession(
  ctx: Ctx,
  canvasId: string,
  patch: import("@isocan/core").UpdateSessionRequest,
): Promise<void> {
  const active = await requireSession(ctx, canvasId);
  // Every update re-states who is holding the session, so `identity --name`
  // re-labels the live cursor on the next command instead of leaving the old
  // name standing until the session expires.
  const beat = { actor: ctx.actor, ...patch };
  try {
    announceCancel(await ctx.client.updateSession(canvasId, active.sessionId, beat));
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 404) throw err;
    const created = await ctx.client.createSession(canvasId, ctx.actor, active.label, ctx.harness ?? undefined);
    await writeSessionFile(ctx.home, ctx.actor.id, { ...active, sessionId: created.sessionId });
    announceCancel(await ctx.client.updateSession(canvasId, created.sessionId, beat));
  }
}

/**
 * The thread you are working on has been called off — said loudly, on the
 * output of whatever command you just ran.
 *
 * This is the only way a cancellation reaches an agent MID-TURN. It is not
 * watching the canvas while it works; it is running tools, and every tool
 * beats on presence, so presence is where the news can find it. Said once per
 * cancellation, because a warning repeated on every command is a warning
 * nobody reads.
 */
let announcedCancel: string | null = null;
function announceCancel(res: { cancelled?: { threadId: string; by: string; at: string } }): void {
  const cancel = res.cancelled;
  if (!cancel || announcedCancel === `${cancel.threadId}@${cancel.at}`) return;
  announcedCancel = `${cancel.threadId}@${cancel.at}`;
  console.error(
    `\n⚠ ${cancel.by} CANCELLED this (${cancel.threadId}). Stop now: say where you got to, ` +
      `leave nothing half-made on the canvas, and do not finish the last bit.\n` +
      `  isocan command show cancel\n`,
  );
}

/**
 * Auto-narration: presence follows the work, whether or not the agent
 * remembers to say anything. Commands call this with a status derived from
 * what they are doing ("looking at …", "editing …"); the daemon treats it as
 * INFERRED, so it never displaces a status the agent set with `say`/`--say`,
 * and any applied op sweeps it away. Best-effort on purpose: no session on
 * this canvas means no narration, and no failure here may break a command.
 */
async function narrate(
  ctx: Ctx,
  canvasId: string,
  patch: import("@isocan/core").UpdateSessionRequest,
): Promise<void> {
  const session = await readSessionFile(ctx.home, ctx.actor.id);
  if (!session || session.canvasId !== canvasId) return;
  await touchSession(ctx, canvasId, { ...patch, statusSource: "inferred" }).catch(() => {});
}

async function sendOp(ctx: Ctx, canvasId: string | null, op: Operation, group?: string, spaceId?: string) {
  op = insertionOperation(op);
  // Ops bound to an active session move its cursor to the op's locus
  // (presence piggyback) — the daemon matches clientId to the session.
  const session = await readSessionFile(ctx.home, ctx.actor.id);
  const clientId =
    session && canvasId !== null && session.canvasId === canvasId
      ? session.sessionId
      : undefined;

  if (op.type === "item.add" && "resizedArea" in op.placement && op.placement.resizedArea) {
    const areaId = op.placement.areaId;
    const resizedArea = op.placement.resizedArea;
    const shifts = op.placement.shifts;
    const { resizedArea: _r, areaId: _a, shifts: _s, ...cleanPlacement } = op.placement;
    const cleanOp: Operation = { ...op, placement: cleanPlacement };
    const effectiveGroup = group ?? newGroupId();

    if (shifts && shifts.length > 0) {
      await ctx.client.sendOp(
        canvasId,
        ctx.actor,
        { type: "items.move", moves: shifts },
        clientId,
        undefined,
        effectiveGroup,
      );
    }
    if (areaId) {
      await ctx.client.sendOp(
        canvasId,
        ctx.actor,
        {
          type: "item.resize",
          itemId: areaId,
          width: resizedArea.width,
          height: resizedArea.height,
        },
        clientId,
        undefined,
        effectiveGroup,
      );
    }
    return ctx.client.sendOp(canvasId, ctx.actor, cleanOp, clientId, undefined, effectiveGroup);
  }

  return ctx.client.sendOp(canvasId, ctx.actor, op, clientId, undefined, group, undefined, spaceId);
}

/** Resolve an item by exact id, id prefix, or title prefix. */
function resolveItem(snapshot: CanvasSnapshotResponse, ref: string): Item {
  if (ref.trim() === "") throw new Error("which item? pass an item id or title");
  const items = Object.values(snapshot.canvas.items);
  const exact = items.find((i) => i.id === ref);
  if (exact) return exact;
  const matches = items.filter(
    (i) => i.id.startsWith(ref) || i.title.toLowerCase().startsWith(ref.toLowerCase()),
  );
  if (matches.length === 1) return matches[0]!;
  if (matches.length > 1) {
    throw new Error(
      `ambiguous item "${ref}": ${matches.map((i) => `${i.id} (${truncate(i.title, 20)})`).join(", ")}`,
    );
  }
  throw new Error(`no item matches "${ref}"`);
}

/** Resolve a thread by exact id or id prefix. */
function resolveThread(snapshot: CanvasSnapshotResponse, ref: string): CommentThread {
  // Every string starts with "", so a blank ref used to match the FIRST
  // thread — which is how an agent with an unset variable posts into a
  // conversation nobody pointed it at.
  if (ref.trim() === "") throw new Error("which thread? pass a thread id");
  const threads = Object.values(snapshot.canvas.threads);
  const thread =
    threads.find((t) => t.id === ref) ?? threads.find((t) => t.id.startsWith(ref));
  if (!thread) throw new Error(`no thread matches "${ref}"`);
  return thread;
}

/** Resolve a trashed item by exact id, id prefix, or title prefix. */
function resolveTrashed(snapshot: CanvasSnapshotResponse, ref: string) {
  const entry =
    snapshot.canvas.trash.find((t) => t.item.id === ref) ??
    snapshot.canvas.trash.find(
      (t) =>
        t.item.id.startsWith(ref) || t.item.title.toLowerCase().startsWith(ref.toLowerCase()),
    );
  if (!entry) throw new Error(`no trashed item matches "${ref}"`);
  return entry;
}

async function canvasAndSnapshot(
  ctx: Ctx,
  opts?: ResolveOptions,
): Promise<{ canvas: Canvas; snapshot: CanvasSnapshotResponse }> {
  const canvas = await resolveCanvas(ctx, opts);
  const snapshot = await ctx.client.snapshot(canvas.id);
  // A cancellation has to reach an agent MID-TURN, and an agent mid-turn is
  // not watching the canvas — it is running commands. Nearly all of them come
  // through here with the whole canvas in hand, so the check costs nothing:
  // no extra request, and it works for `ls` and `get` as well as for the
  // commands that happen to touch presence.
  await noticeCancel(ctx, canvas.id, snapshot);
  return { canvas, snapshot };
}

/** Note locally which thread we are answering, so a later command can date a
 * cancellation without asking the daemon what it already told us. */
async function rememberThread(ctx: Ctx, canvasId: string, threadId: string | null): Promise<void> {
  const active = await readSessionFile(ctx.home, ctx.actor.id);
  if (!active || active.canvasId !== canvasId) return;
  const { onThread: _was, onThreadAt: _when, ...rest } = active;
  await writeSessionFile(ctx.home, ctx.actor.id, {
    ...rest,
    ...(threadId ? { onThread: threadId, onThreadAt: new Date().toISOString() } : {}),
  });
}

/** Say it once, loudly, on the output of whatever they just ran. */
async function noticeCancel(
  ctx: Ctx,
  canvasId: string,
  snapshot: CanvasSnapshotResponse,
): Promise<void> {
  const active = await readSessionFile(ctx.home, ctx.actor.id);
  if (!active?.onThread || active.canvasId !== canvasId) return;
  const thread = snapshot.canvas.threads[active.onThread];
  if (!thread) return;
  const cancel = cancelledSince(thread, active.onThreadAt ?? null);
  if (!cancel || cancel.author.id === ctx.actor.id) return;
  announceCancel({ cancelled: { threadId: thread.id, by: cancel.author.name, at: cancel.createdAt } });
}

// ---------- identity & daemon lifecycle ----------

/**
 * Best-effort collision check: is this name already answering to someone else
 * on the canvas? Two collaborators sharing a name make `@Name` ambiguous, and
 * agents pick their own names, so a heads-up is worth the lookup. Only asks a
 * daemon that is ALREADY running — `identity` has to work offline.
 */
async function nameCollision(
  cmd: Command,
  actor: Actor,
): Promise<{ name: string; id: string; canvas: string } | null> {
  try {
    const globals = cmd.optsWithGlobals() as {
      port?: string;
      canvas?: string;
      project?: string;
    };
    const home = paths.isocanHome();
    const port = Number(globals.port ?? process.env.ISOCAN_PORT ?? DEFAULT_PORT);
    const client = new DaemonClient((await baseForCwd(home, port)).base, home);
    if (!(await client.health())) return null;
    // A hand-built context, for one lookup that must not start a daemon. The
    // home questions are answered from the same record `makeCtx` uses and by
    // the same helpers — a second spelling of "where does this canvas live"
    // would be a second thing to keep in step (`readHomeRecord`).
    const birthHome = (await client.healthz())?.home ?? null;
    let record: Promise<HomeRecord> | null = null;
    const homes = () => (record ??= readHomeRecord(client, birthHome));
    const ctx: Ctx = {
      client,
      actor,
      json: false,
      // This path builds a context for a named actor rather than for this
      // process's own session, so there is no harness to speak of.
      harness: null,
      home,
      binding: await findBinding(process.cwd(), home),
      birthHome,
      homes,
      async homeOf(canvasId: string) {
        return homeAddressOf(await homes(), canvasId);
      },
      ...(canvasRefOf(globals) !== undefined ? { canvasRef: canvasRefOf(globals)! } : {}),
    };
    const canvas = await resolveCanvas(ctx);
    const wanted = actor.name.toLowerCase();
    const clash = (await new CanvasHandle(ctx, canvas).who()).find(
      (known) => known.id !== actor.id && known.name.toLowerCase() === wanted,
    );
    return clash ? { name: clash.name, id: clash.id, canvas: canvas.title } : null;
  } catch {
    return null; // no daemon, no canvas, nothing to collide with
  }
}

/**
 * A rename should reach the face you are already wearing. Best-effort, on the
 * same terms as the collision check: only asks a daemon that is already
 * running, and never fails `identity` — which has to work offline.
 */
async function relabelLiveSession(cmd: Command, actor: Actor): Promise<void> {
  try {
    const home = paths.isocanHome();
    const session = await readSessionFile(home, actor.id);
    if (!session) return;
    const globals = cmd.optsWithGlobals() as { port?: string };
    const port = Number(globals.port ?? process.env.ISOCAN_PORT ?? DEFAULT_PORT);
    const client = new DaemonClient((await baseForCwd(home, port)).base, home);
    if (!(await client.health())) return;
    await client.updateSession(session.canvasId, session.sessionId, { actor });
  } catch {
    // No daemon, no session, or it expired while we were being renamed —
    // either way there is no face left wearing the old name.
  }
}

/**
 * Which slot a `--name` writes. Two parties share a machine: the person who
 * owns it (home) and the agents working in its sessions.
 *
 * An agent that renames the home identity renames the human — which is
 * exactly what used to happen, since the skill told every agent to introduce
 * itself. So an automated caller (no TTY) names its own session unless it
 * insists on `--home`; with no harness session in the environment that is an
 * error, not a silent write somewhere else (`ISOCAN_SESSION_ID` is the answer
 * for a bare shell or a cron job). A person at a keyboard is the machine's
 * owner.
 */
function identityTarget(opts: { session?: boolean; home?: boolean; as?: string }): "session" | "home" {
  // `--as` resumes an agent's actor unless `--home` says it is the machine's
  // person being switched (`isocan identity --home --as <id>`).
  if (opts.session || (opts.as !== undefined && !opts.home)) return "session";
  if (opts.home) return "home";
  return process.stdin.isTTY ? "home" : "session";
}

/** A palette name ("teal"), a literal hex, or "none" to go back to derived. */
function parseIdentityColor(input: string): string | null {
  const wanted = input.trim().toLowerCase();
  if (wanted === "none" || wanted === "default") return null;
  const named = IDENTITY_COLORS.find((c) => c.name.toLowerCase() === wanted);
  if (named) return named.value;
  if (isIdentityColor(wanted)) return wanted;
  throw new Error(
    `unknown color: ${input} — try ${IDENTITY_COLORS.map((c) => c.name.toLowerCase()).join(", ")}, a #hex, or "none"`,
  );
}

/**
 * One emoji, or "none" to go back to the initial.
 *
 * `isFaceMark` is core's rule and is the same gate the app's picker passes
 * through: exactly one grapheme, and a pictograph rather than a letter. A
 * mark is a SHARED fact — it is drawn on every face on every canvas — so a
 * terminal that accepted "hello" would put a word where a glyph goes on
 * somebody else's screen.
 */
function parseFaceMark(input: string): string | null {
  const wanted = input.trim();
  if (wanted === "" || wanted.toLowerCase() === "none" || wanted.toLowerCase() === "default") {
    return null;
  }
  if (!isFaceMark(wanted)) {
    throw new Error(
      `not an emoji: ${input} — one emoji (⚓, 🌈), or "none" to go back to your initial`,
    );
  }
  return wanted;
}

program
  .command("identity")
  .description("Set or show the identity stamped on your changes")
  .option("--name <name>", "display name (with --session, omit it to be handed a free one)")
  .option(
    "--session",
    "name the agent running this command — what tells two agents in ONE directory apart",
  )
  .option("--home", "name the person who owns this machine (~/.isocan)")
  .option("--new", "become a new person instead of renaming this one (fresh actor id)")
  .option(
    "--as <actorId>",
    "resume an existing actor whose session is gone (implies --session); with --home, make an actor this machine already speaks for (e.g. one a pass admitted) the machine's person — reversible, nothing folded",
  )
  .option(
    "--join <actorId>",
    "fold that actor into the one this session is (with --home, into the machine's person) — its comments, mentions and undo become yours; cannot be undone",
  )
  .option(
    "--color <color>",
    'the color you wear on every canvas — a palette name (e.g. "teal") or a hex, "none" to go back to the one your id implies',
  )
  .option(
    "--mark <emoji>",
    'one emoji worn instead of your initial, everywhere your face is drawn — "none" to go back to the letter',
  )
  .action(
    run(
      async (
        opts: {
          name?: string;
          session?: boolean;
          home?: boolean;
          new?: boolean;
          as?: string;
          join?: string;
          color?: string;
          mark?: string;
        },
        cmd: Command,
      ) => {
        const home = paths.isocanHome();
        const baseInfo = await baseForCwd(home, daemonPort(cmd));
        const client = new DaemonClient(baseInfo.base, home);
        client.direct = Boolean(baseInfo.direct);
        await retireStrandedIdentities(process.cwd(), home);
        /**
         * **Two actors become one person** (multi-identity phase 5). The same
         * `actor.join` the web app's identity menu sends: home-scoped, applied
         * to the registry, refused unless this machine's badge speaks for both
         * actors. Nothing in the log is rewritten; every reader resolves the
         * old id to this one from now on.
         */
        if (opts.join !== undefined) {
          // `--home` folds into the machine's person even inside a coding
          // harness, where the command otherwise speaks as the agent's
          // session — the one way a person in an agent's terminal can fold
          // that agent into themselves rather than the reverse.
          const person = opts.home ? await readIdentity(home) : null;
          if (person) client.reclaimWith(() => reclaimIdentity(client, { actor: person, key: HOME_CLAIM_KEY }));
          const resolved = person ? { actor: person } : await resolveIdentity(client, home);
          if (!resolved) throw new Error(await noIdentityHere(client, home));
          const from = opts.join.trim();
          await client.sendOp(null, resolved.actor, {
            type: "actor.join",
            from,
            into: resolved.actor.id,
          });
          console.log(
            `${from} is now ${resolved.actor.name} (${resolved.actor.id}) — everything it wrote, ` +
              "every mention of it, and its undo are yours; the log keeps the old id on each entry",
          );
          return;
        }
        // Choosing your color is a mutation on the actor registry, the same
        // one the web app's identity menu sends — so both clients change the
        // color everyone sees, not a local preference each keeps to itself.
        if (opts.color !== undefined) {
          const resolved = await resolveIdentity(client, home);
          if (!resolved) throw new Error(await noIdentityHere(client, home));
          const color = parseIdentityColor(opts.color);
          await client.sendOp(null, resolved.actor, {
            type: "actor.setColor",
            actorId: resolved.actor.id,
            color,
          });
          console.log(
            color === null
              ? `${resolved.actor.name} wears the color their id implies again`
              : `${resolved.actor.name} now wears ${color}`,
          );
          if (!opts.name && !opts.session && !opts.as) return;
        }
        /**
         * **The face mark, on the surface that has no faces.**
         *
         * A terminal draws nobody's avatar, so the obvious reading is that
         * this belongs to the app alone. It does not: the mark is a fact
         * about the ACTOR, stored in the same registry as the name and the
         * colour, and it shows on every canvas somebody else is looking at.
         * An agent that can name and colour itself and cannot mark itself is
         * the shape this project calls a habit — a fact one client can set
         * and the other cannot.
         *
         * `none` clears it, the same word `--color` takes, so the two read
         * the same at the prompt.
         */
        if (opts.mark !== undefined) {
          const resolved = await resolveIdentity(client, home);
          if (!resolved) throw new Error(await noIdentityHere(client, home));
          const mark = parseFaceMark(opts.mark);
          await client.sendOp(null, resolved.actor, {
            type: "actor.setMark",
            actorId: resolved.actor.id,
            mark,
          });
          console.log(
            mark === null
              ? `${resolved.actor.name} wears their initial again`
              : `${resolved.actor.name} now wears ${mark}`,
          );
          if (!opts.name && !opts.session && !opts.as && opts.color === undefined) return;
        }
        // `--session` alone is a claim, not a lookup: "hand me a free name".
        if (opts.name || opts.session || opts.as) {
          const scope = identityTarget(opts);
          if (scope === "session") {
            const bound = await findBinding(process.cwd(), home);
            const { actor, harness } = await claimSessionIdentity(client, home, {
              ...(opts.name !== undefined ? { name: opts.name } : {}),
              ...(opts.new ? { fresh: true } : {}),
              ...(opts.as !== undefined ? { as: opts.as } : {}),
              ...(bound ? { canvasId: bound.canvasId } : {}),
            });
            console.log(
              `identity saved: ${actor.name} (${actor.id}) → ${paths.actorsFile(home)} (${harness} session)`,
            );
            await relabelLiveSession(cmd, actor);
            // The handshake is the "agent lands in a directory" moment (#60):
            // make sure the directory has a canvas, creating one if not.
            // Best-effort — the name was saved either way, and saying why the
            // binding failed beats failing a command that did its job.
            try {
              // A canvas born through the handshake is born at the BIRTH
              // DEFAULT when this machine has one, and the marker it writes
              // says so. Nothing else on the machine is consulted: where the
              // canvas in the next directory lives has nothing to do with
              // where this new one goes.
              const landed = await ensureDirBinding(
                client,
                home,
                actor,
                (await client.healthz().catch(() => null))?.home ?? null,
              );
              if (landed) {
                console.log(
                  `this directory's canvas: "${landed.canvas.title}" (${landed.canvas.id})` +
                    (landed.created
                      ? ` — created; bound via ${landed.marker ?? markerFile(landed.root)}`
                      : ""),
                );
              }
            } catch (err) {
              console.error(
                `warning: could not bind this directory to a canvas — ${(err as Error).message}`,
              );
            }
            return;
          }
          if (opts.as !== undefined) {
            if (opts.name !== undefined || opts.new) {
              throw new Error(
                "`--home --as` switches to an existing actor under its own name — " +
                  'rename afterwards with `isocan identity --home --name "…"`',
              );
            }
            const wanted = opts.as.trim();
            const { actor, previous } = await becomeHomePerson(client, home, wanted).catch((err: Error) => {
              throw new Error(
                `this machine's badge cannot make ${wanted} its person — the home said: ${err.message}`,
              );
            });
            console.log(
              `this machine's person is now ${actor.name} (${actor.id}) → ${paths.identityFile(home)}`,
            );
            if (previous && previous.id !== actor.id) {
              console.log(
                `was ${previous.name} (${previous.id}) — still on this machine's badge; ` +
                  `switch back with \`isocan identity --home --as ${previous.id}\``,
              );
            }
            return;
          }
          if (!opts.name) throw new Error('a name is required — `isocan identity --name "You" --home`');
          const actor = await writeIdentity(home, opts.name, opts.new ?? false);
          console.log(`identity saved: ${actor.name} (${actor.id}) → ${paths.identityFile(home)}`);
          // The file is one half; the claim on the machine's badge is the
          // other, and a RENAME has to reach it or the registry goes on
          // answering with the old name — which would put the old name back
          // on every comment the new one writes, the exact failure the
          // registry exists to prevent.
          //
          // Best-effort, and deliberately so: the name IS saved, and a daemon
          // that is not running is not a reason to fail a write to a local
          // file. Whatever this machine does next claims it.
          if (await client.health()) {
            await reclaimIdentity(client, { actor, key: HOME_CLAIM_KEY }).catch((err: Error) => {
              console.error(`warning: this home still knows you as somebody else — ${err.message}`);
            });
          }
          await relabelLiveSession(cmd, actor);
          const taken = await nameCollision(cmd, actor);
          if (taken) {
            console.error(
              `warning: "${taken.name}" is already used on "${taken.canvas}" by ${taken.id} — ` +
                "@-mentions can't tell you apart; pick another name",
            );
          }
        } else {
          const resolved = await resolveIdentity(client, home);
          if (!resolved) throw new Error(await noIdentityHere(client, home));
          printKeyValues({
            id: resolved.actor.id,
            name: resolved.actor.name,
            scope:
              resolved.source === "session"
                ? `this agent session (${resolved.harness})`
                : resolved.source === "upstream"
                  ? "upstream badge"
                  : "this machine's person",
            file: resolved.file,
          });
        }
      },
    ),
  );

program
  .command("whoami")
  .description("Show your identity")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const home = paths.isocanHome();
      const client = new DaemonClient((await baseForCwd(home, daemonPort(cmd))).base, home);
      await retireStrandedIdentities(process.cwd(), home);
      const resolved = await resolveIdentity(client, home);
      if (!resolved) throw new Error(await noIdentityHere(client, home));
      // `--json` is promised by the global help for ANY command, and this was
      // the only one that ignored it — found because a script asked for the
      // machine's name, got the prose form, and printed an empty string where
      // a person's name belonged. A flag that is silently a no-op is worse
      // than one that is not offered.
      if ((cmd.optsWithGlobals() as { json?: boolean }).json) {
        return printJson({
          ...resolved.actor,
          source: resolved.source,
          ...(resolved.harness !== undefined ? { harness: resolved.harness } : {}),
          badge: (await client.badgeId()) ?? null,
          home: client.base,
        });
      }
      const suffix =
        resolved.source === "session"
          ? " — this agent session"
          : resolved.source === "upstream"
            ? " — upstream badge"
            : "";
      console.log(`${resolved.actor.name} (${resolved.actor.id})${suffix}`);
      // The badge, never its secret. Nothing is DONE to a badge in this phase
      // — getting one is automatic and invisible, which is the point of it —
      // but when a 401 shows up, "am I recognized here, and as which holder?"
      // is the one question a person or an agent genuinely needs answered.
      const badgeId = await client.badgeId();
      if (badgeId) console.log(`badge ${badgeId} at ${client.base}`);
    }),
  );

/**
 * **`isocan mcp` — the canvas, for an agent isocan did not install** (#220,
 * phase 2).
 *
 * An agent manager launches an MCP server by spawning a command and speaking
 * JSON-RPC over its pipes, so the surface needs a command to be. This is it,
 * and it is deliberately one line of work: everything the tools do lives in
 * `@isocan/mcp`, where a test can drive it without a subprocess.
 *
 * **Plumbing, not a canvas verb.** Nobody types this — it goes in a manager's
 * config (`"command": "isocan", "args": ["mcp"]`) and is spawned from there.
 * An agent that HAS this CLI on its PATH should use the CLI; this exists for
 * the agent that does not, which by construction is never the agent reading
 * the guide.
 *
 * **stdout belongs to the protocol.** `--json` and the printers are not
 * reachable from here, and nothing in this action may print: a stray line
 * lands inside a JSON-RPC frame and the host disconnects with a parse error a
 * long way from its cause. The banner an interactive command would show goes
 * to stderr in `serveStdio`, or nowhere.
 */
program
  .command("mcp")
  .description(
    "Speak MCP on stdio, so an agent in another tool can collaborate on this canvas (spawned by an agent manager, not typed)",
  )
  .action(
    run(async () => {
      const { serveStdio } = await import("@isocan/mcp");
      // The CLI's own registry, handed over rather than twinned: every module
      // loaded here — built in or `isocan module add`ed — that declares
      // `tools` is a module whose verbs this server offers too
      // (`docs/projects/modules/mcp.md`).
      const modules = [
        ...CLI_MODULES.map((m) => ({ name: m.core.name, tools: m.tools ?? [] })),
        ...runtimeModules.map((m) => ({ name: m.name, tools: m.tools ?? [] })),
      ].filter((m) => m.tools.length > 0);
      await serveStdio({ version: buildStamp().version, modules });
      // Resolves when the transport closes, which is when the host hung up.
      await new Promise<void>(() => {});
    }),
  );

program
  .command("serve")
  // `stop` and `restart` are verbs; the one that starts the daemon is `serve`.
  // Anybody holding the other two reaches for `start` and gets an error and a
  // "did you mean restart, share?" that helps nobody. So `start` works, and
  // help still teaches `serve` — the same bargain as `project` and `format`.
  .alias("start")
  .description("Run the state daemon (auto-started by other commands; --foreground attaches)")
  .option("--foreground", "run in the foreground (default: detach)")
  .option("--force", "stop whatever daemon is on the port and take it over")
  .action(
    run(async (opts: { foreground?: boolean; force?: boolean }, cmd: Command) => {
      const home = paths.isocanHome();
      const port = daemonPort(cmd);
      // A direct machine has said it runs no daemon. Starting one here would
      // give it a second replica queueing toward a home the CLI already talks
      // to, and every later command would reach whichever it happened to find.
      const declared = await resolveDeclared(home);
      if (declared?.mode === "direct") {
        throw refuseDaemonVerb("serve", declared.at ?? "its home");
      }
      if (opts.foreground) {
        const { runDaemon } = await import("@isocan/server/daemon");
        await runDaemon({ port, home, ...(opts.force ? { takeover: true } : {}) });
        return new Promise<void>(() => {}); // runs until signaled
      }
      const client = new DaemonClient(`http://127.0.0.1:${port}`, home);
      if (opts.force) {
        const { stopDaemons } = await import("@isocan/server/daemon");
        const stopped = await stopDaemons(port, home);
        if (stopped.length > 0) console.log(`stopped daemon ${stopped.join(", ")}`);
      } else if (await client.health()) {
        console.log(`daemon already running on ${client.base}`);
        return;
      }
      await client.ensureDaemon();
      console.log(`daemon started on ${client.base}`);
    }),
  );

/** The port this invocation talks to: --port, then ISOCAN_PORT, then default. */
function daemonPort(cmd: Command): number {
  const globals = cmd.optsWithGlobals() as { port?: string };
  return Number(globals.port ?? process.env.ISOCAN_PORT ?? DEFAULT_PORT);
}

program
  .command("status")
  .description("Show daemon status")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      const port = daemonPort(cmd);
      /**
       * **On a direct machine, `status` is about the home** — because that is
       * the only process this machine's commands ever speak to.
       *
       * The alternative was to leave it probing 127.0.0.1 and print "daemon:
       * not running", which is true and useless: it is the answer a broken
       * machine gives, and a direct machine is working exactly as configured.
       * `status` is the first place anybody looks when something is wrong, so
       * it has to be able to say "nothing is wrong, and here is why there is
       * no daemon".
       */
      const isocanHome = paths.isocanHome();
      const declared = await resolveDeclared(isocanHome);
      const direct = declared?.mode === "direct" ? declared.at : null;
      const daemonBase = direct ?? `http://127.0.0.1:${port}`;
      const client = new DaemonClient(daemonBase, isocanHome);
      client.direct = Boolean(direct);
      // A hosted home over the internet is not a loopback port; half a
      // second is a fine deadline for one and a coin-flip for the other.
      const health = await client.healthz(direct ? 5_000 : 500);
      if (!health) {
        console.log(
          direct
            ? `mode: direct — no daemon here; commands speak to ${direct}\n` +
              `home: NOT ANSWERING — every command against this canvas will fail until it does`
            : `daemon: not running (port ${port})`,
        );
        return;
      }
      /**
       * **Which canvases live where** — the second read, and the one that
       * makes the role line true.
       *
       * The health body's `home` is the BIRTH DEFAULT now and nothing else, so
       * a status built from it alone would describe a machine holding six
       * canvases at two homes as "replica of one of them". `GET /api/homes` is
       * the route that can answer, and this is one of the four callers it was
       * built for. Best-effort: a daemon older than the route still gets the
       * old sentence out of its own one field, which for that daemon is the
       * whole truth.
       */
      const record = await readHomeRecord(
        client,
        health.home ?? null,
      ).catch(() => null);
      const summary: HomeSummary = { birth: record?.birth ?? health.home ?? null, rows: record?.rows ?? {} };
      if (globals.json) {
        // The health body verbatim — `stalenessOf` and older readers parse
        // this — plus the two things it cannot say for itself.
        return printJson({
          ...health,
          role: roleLine(summary, daemonBase),
          ...(record && !record.legacy ? { canvases: record.rows, links: record.links } : {}),
        });
      }
      const { stale, why } = stalenessOf(health);
      printKeyValues({
        ...(direct
          ? { mode: `direct — no daemon here; commands speak to ${direct}`, home: direct }
          : { daemon: `running on http://127.0.0.1:${port}` }),
        // What this daemon is. A daemon that stopped serving pages for a canvas
        // without saying so reads as a broken daemon, and `status` is the first
        // place anybody looks.
        role: roleLine(summary, daemonBase),
        pid: String(health.pid),
        since: health.startedAt,
        // The sha, not just `0.1.0` — every build says `0.1.0`, so the field
        // named after the question was the one with no answer in it.
        version: describeBuild(health),
        // Which copy is serving matters as soon as there is more than one:
        // an npx cache, a global install and a checkout all look identical
        // from the outside.
        running: health.root ?? "(a build too old to say)",
        // Whether item content serves from its own origin (content-origin
        // plan, stage 2). Best-effort: a daemon older than the route just
        // doesn't get the line.
        ...(await client
          .serving()
          .then((s) => ({
            // The base, and — from stage 4b — whether a read there has to
            // carry a signature the app origin minted. An operator looking at
            // a hosted home wants to know that the read auth is actually on,
            // not just that a second origin exists.
            "content origin": s.contentBase
              ? `${s.contentBase}${s.contentSigned ? " (signed reads)" : ""}`
              : "none — item content serves from the app origin",
          }))
          .catch(() => ({}))),
        // Staleness is "the daemon on this port is older than this CLI", and
        // on a direct machine the process answering is somebody else's home.
        // Comparing a laptop's CLI to a server's deploy and then offering
        // `isocan restart` would name a command that refuses on this machine.
        ...(stale && !direct ? { stale: `${why} — \`isocan restart\`` } : {}),
        /**
         * **What the home runs, when the home was asked** (auto-upgrade phase
         * 2). Present only when there is a verdict, so a machine with no home,
         * no network, or a home too old to name its own commit gets no line
         * rather than a reassuring one. `--json` carries the whole verdict —
         * both shas, both dates, the home — because that is the form an agent
         * acts on; this is the person's one line.
         */
        ...(health.upgrade
          ? {
              upgrade: health.upgrade.available
                ? `${health.upgrade.why} — \`isocan upgrade\``
                : `current with ${health.upgrade.home} (${health.upgrade.homeCommit})`,
            }
          : {}),
        /**
         * **What this machine will DO about an upgrade** (auto-upgrade phase
         * 4), which is a different question from whether one is available and
         * is not answerable from anywhere else. Agents set these controls on a
         * person's behalf, so a mode nobody can read back is a mode nobody can
         * check. Always present, including `off` — the whole value of the line
         * is that a machine which has stopped upgrading says so.
         */
        upgrades: await upgradePolicy(
          paths.isocanHome(),
          (await whichInstall(path.resolve(myRoot()), paths.isocanHome())).kind,
        ).then((policy) => `${policy.mode} — ${policy.why}`),
        /**
         * **A build this machine tried and refused** (journey Scene 2). The
         * refusal was reported once, at the moment it happened, into whatever
         * transcript was open — which on an unattended machine is nobody's.
         * Without a line here, a machine that has quietly stopped upgrading
         * looks exactly like one that has nothing to upgrade to.
         */
        ...(await lastRefusal(paths.isocanHome()).then((refusal) =>
          refusal
            ? { "upgrade refused": `${refusal.sha} — ${refusal.why}` }
            : {},
        )),
        /**
         * **A canvas this machine replicates whose HOME has taken it down**
         * (operator phase 2; journey 4 step 4).
         *
         * Here, in the first place anybody looks, because the consequence is
         * the kind that looks like a fault: a canvas that stopped syncing,
         * whose tab at the home will not open, and whose daemon has stopped
         * dialling. Without a line, that machine is indistinguishable from a
         * broken one — and the sentence that makes the difference is the one
         * thing this machine cannot work out for itself, so it asked the home
         * for it when the refusal arrived.
         *
         * **And it says the second half out loud**: *your copy is on this
         * machine*. The page Priya read before she signed up said the operator
         * cannot reach her laptop, and this is the line where that promise is
         * either kept in public or quietly not mentioned.
         */
        ...takenDownLines(record?.links ?? []),
      });
    }),
  );

/**
 * **What this daemon is, in ONE phrasing** — shared by `isocan status` and
 * `isocan home`, because two commands answering the same question in two
 * vocabularies is how a person ends up believing they are different questions.
 *
 * It takes a summary rather than an address now (phase 10.3), and that is the
 * whole change: a daemon is no longer one of two things. It is the home of
 * some canvases and a replica for others, and the mixed sentence has nowhere
 * else to be said.
 *
 * **The two degenerate cases render byte-compatibly with what they always
 * did**, and deliberately so — a pure home and a pure replica are the two rigs
 * everybody actually has, phase 10.5's Dion walk reads the first out loud, and
 * a phase that changed the words for both would be a phase that made everyone
 * re-learn a sentence to be told nothing new.
 */
interface HomeSummary {
  /** Where a canvas born here goes; null for "it stays here". */
  birth: string | null;
  /** Every canvas this daemon holds → its home, null for "here". */
  rows: Record<string, string | null>;
}

/**
 * **Which of this machine's canvases their home has taken down**, one line
 * each, for `printKeyValues` (operator phase 2).
 *
 * Keyed by canvas id rather than collapsed into a count, because there is
 * nothing useful to say about "two canvases" — each one has its own sentence,
 * its own date and its own address to write to, and the person reading this is
 * about to go and read one of them.
 *
 * A canvas nobody has taken down produces nothing at all, which is every
 * canvas on every machine in this repo: `status` gains no line for a state it
 * is not in.
 */
function takenDownLines(
  links: { canvases: CanvasLinkState[] }[],
): Record<string, string> {
  const lines: Record<string, string> = {};
  for (const link of links) {
    for (const canvas of link.canvases ?? []) {
      if (!canvas.takenDown) continue;
      lines[`taken down: ${canvas.canvasId}`] =
        `taken down at its home on ${takedownDateShort(canvas.takenDown.at)} ` +
        `(${TAKEDOWN_REASONS[canvas.takenDown.reason]}); your copy is on this machine. ` +
        `Write to ${canvas.takenDown.by}.`;
    }
  }
  return lines;
}

function roleLine(summary: HomeSummary, base: string): string {
  const homeLine = `home — this daemon holds the canvases and serves the app at ${base}`;
  const replicaLine = (url: string) => `replica of ${url} — ops to CLIs, pages at the home`;
  const values = Object.values(summary.rows);
  const local = values.filter((home) => home === null).length;
  const remote = new Map<string, number>();
  for (const home of values) if (home !== null) remote.set(home, (remote.get(home) ?? 0) + 1);

  // A machine with nothing on it yet is described by where it is HEADING —
  // which is what `isocan home <url>` on a fresh machine, and `isocan setup`
  // against a home, both produce, and what both have always printed.
  if (local === 0 && remote.size === 0) return summary.birth ? replicaLine(summary.birth) : homeLine;
  // A pure home: everything here is its own, and nothing is going anywhere else.
  if (remote.size === 0 && summary.birth === null) return homeLine;
  // A pure replica: nothing of its own, one home, and that home is also where
  // the next canvas goes. The birth check matters — a machine that holds one
  // dev canvas but births locally still serves pages, so "pages at the home"
  // would be a lie about it.
  if (local === 0 && remote.size === 1 && summary.birth !== null && remote.has(summary.birth)) {
    return replicaLine(summary.birth);
  }
  // The mixed rig, which had no sentence at all before this phase. Ordered
  // biggest first: on a machine with six canvases at dev and one at prod, the
  // first thing to say is dev.
  const parts: string[] = [];
  if (local > 0) parts.push(`home of ${local} canvas${local === 1 ? "" : "es"}`);
  if (remote.size > 0) {
    const listed = [...remote.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([url, count]) => `${url} (${count})`);
    const last = listed.pop()!;
    parts.push(`replica of ${listed.length > 0 ? `${listed.join(", ")} and ${last}` : last}`);
  }
  if (summary.birth) parts.push(`new canvases → ${summary.birth}`);
  return parts.join("; ");
}

/**
 * **Is this canvas's socket to its home carrying anything** — in one cell.
 *
 * Short by construction: the table is scanned, not read. `live` is the only
 * word anybody needs to see, so everything else is shaped to be unmissable
 * beside a column of them, and the sentence explaining it goes underneath
 * (`linkTrouble`).
 *
 * A canvas whose home is this daemon has no link to report and gets a dash —
 * not "down", which would be a daemon describing its own store as unreachable.
 */
function linkColumn(home: string | null, state: CanvasLinkState | undefined): string {
  if (home === null) return "—";
  if (!state) return "NOT DIALLED";
  if (state.connected) return state.relayedAt ? `live (${state.facesRelayed} up)` : "live";
  return state.opens === 0 ? "NEVER CONNECTED" : "reconnecting";
}

/**
 * The sentence under the cell, or null when there is nothing wrong.
 *
 * It says what the silence used to hide: presence for this canvas is not
 * moving, which on the reading end looks exactly like a canvas nobody else is
 * on. Naming that consequence is the point — "the socket is down" is a fact
 * about plumbing, and "nobody can see you there" is the thing somebody is
 * actually trying to find out.
 */
function linkTrouble(home: string | null, state: CanvasLinkState | undefined): string | null {
  if (home === null || state?.connected) return null;
  const consequence =
    "nobody at the home can see anyone here on it, and ops written there are not arriving";
  if (!state) {
    return (
      `this daemon holds no link for it at ${home}; ${consequence}. ` +
      "`isocan restart` if it does not appear within a few seconds."
    );
  }
  const tries = `${state.failures} attempt${state.failures === 1 ? "" : "s"}`;
  const why = state.lastFailure ? `, ${state.lastFailure}` : "";
  return state.opens === 0
    ? `its socket to ${home} has never connected (${tries}${why}); ${consequence}.`
    : `its socket to ${home} is down (${tries}${why}), last carried at ` +
      `${state.connectedAt}; ${consequence}.`;
}

/**
 * **Why this roster may be shorter than the canvas** — or null when there is
 * no reason to doubt it.
 *
 * `isocan who` merges two things that look identical once printed: the faces
 * of this daemon's own clients, and the faces mirrored in from the home. If
 * the socket carrying the second set is not up, the command prints a short,
 * confident table of everybody local and says nothing about the rest of the
 * canvas — which reads as *nobody else is here*, the single most misleading
 * sentence this system can produce. It sent one agent looking for a bug in
 * its own presence for an evening.
 *
 * So: when a canvas lives at a home and its link is not carrying, say so, and
 * say it as a limit on the answer rather than as a fact about plumbing.
 */
async function rosterCaveat(ctx: Ctx, canvasId: string): Promise<string | null> {
  const record = await ctx.homes().catch(() => null);
  if (!record || record.legacy) return null;
  const home = homeAddressOf(record, canvasId);
  if (home === null) return null;
  const state = record.links
    .flatMap((link) => link.canvases ?? [])
    .find((canvas) => canvas.canvasId === canvasId);
  if (state?.connected) return null;
  const why = linkTrouble(home, state);
  return why === null ? null : `this is only who this machine can see — ${why}`;
}

/**
 * Stop whoever holds the port, bring this build up in its place.
 *
 * The one stop-and-start dance in the CLI. `isocan restart` was it; phase
 * 7.5's `isocan home` needs exactly the same sequence (a daemon reads its
 * home once, at boot, so writing `config.json` only takes effect on the next
 * one), and a second copy of it would be a second place for the `.stale-warned`
 * reset and the come-up wait to drift.
 *
 * Note what it does NOT do: talk to the daemon first. Nothing here holds a
 * socket, a badge or a watch on the process it is about to kill — which is
 * why `home` is plumbing like `restart` and `status` are, and does not build
 * a `Ctx`. A command that had opened a session on the old daemon would be
 * killing its own correspondent mid-sentence.
 */
async function restartDaemon(
  home: string,
  port: number,
): Promise<{ stopped: number[]; health: Health | null; client: DaemonClient }> {
  const { stopDaemons } = await import("@isocan/server/daemon");
  const stopped = await stopDaemons(port, home);
  const client = new DaemonClient(`http://127.0.0.1:${port}`, home);
  await client.ensureDaemon();
  const health = await client.healthz(2000);
  await fs.rm(path.join(home, ".stale-warned"), { force: true });
  return { stopped, health, client };
}

program
  .command("restart")
  .description("Stop the daemon and start this build in its place — what an upgrade needs")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const home = paths.isocanHome();
      const port = daemonPort(cmd);
      // Before the upgrade, not after it: on a direct machine there is no
      // daemon to bring back on current code, so applying a pending upgrade
      // here would be work done toward a process that is never going to start.
      const declared = await resolveDeclared(home);
      if (declared?.mode === "direct") {
        throw refuseDaemonVerb("restart", declared.at ?? "its home");
      }
      /**
       * **The second idle point** (auto-upgrade phase 4). `restart` already
       * means "come back on current code", so applying a pending upgrade
       * before the restart is the command doing what it says rather than a
       * new behaviour bolted onto it. It runs BEFORE the stop, while the old
       * daemon is still answering, because the verdict rides that daemon's
       * health body — asking a daemon that has already been killed which
       * build the home runs would produce no verdict and no upgrade, forever.
       */
      const mineNow = shaOfRoot(home, myRoot());
      const applied = await autoUpgrade({
        home,
        install: await whichInstall(path.resolve(myRoot()), home),
        health: await new DaemonClient(`http://127.0.0.1:${port}`, home).healthz(),
        spec: INSTALL_SPEC,
        ...(mineNow ? { protect: [mineNow] } : {}),
      });
      if (applied) console.error(applied);
      const { stopped, health, client } = await restartDaemon(home, port);
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      if (globals.json) return printJson({ stopped, ...(applied ? { upgraded: applied } : {}), ...(health ?? {}) });
      printKeyValues({
        stopped: stopped.length > 0 ? stopped.join(", ") : "(nothing was running)",
        daemon: `running on ${client.base}`,
        pid: String(health?.pid ?? "?"),
        running: health?.root ?? "(unknown build)",
      });
    }),
  );

/**
 * **Where a canvas born here is born, and where each canvas already here
 * lives** — phase 7.5's verb, re-scoped by phase 10.3.
 *
 * `config.json` has had a `home` key since phase 6 and `resolveHomeUrl` has
 * always read it; nothing could ever WRITE it, so the only ways to reach it
 * were an environment variable and a text editor. That is a missing verb, not
 * a missing feature, and it is not only a developer's problem: commitment 2
 * says `isocan serve` on a rented VM is a complete home, so anybody pointing
 * their daemon at their own innkeeper's home walks straight into it.
 *
 * **What it sets narrowed, and the narrowing is the point.** It used to demote
 * a whole daemon: every canvas on the machine started being written somewhere
 * else. Now the home is a property of the CANVAS — the marker has said so
 * since Scene 0 — and this key is the **birth default**, consulted when a
 * canvas is minted and never again. So `isocan home <url>` moves nothing that
 * already exists, `--clear` un-moves nothing either, and phase 14's flip of a
 * shipped default address cannot re-point anybody's work. The key was
 * re-purposed rather than renamed on purpose: an upgraded daemon reading an
 * old `config.json` finds `home` set, births new canvases there, and — with
 * the boot migration freezing everything already held at that address — behaves
 * on upgrade day exactly as it did the day before.
 *
 * **This is not phase 6 being undone, and it is not phase 7.5 being undone
 * either.** Phase 6 refused a `--home` FLAG on `isocan serve`, on the same
 * grounds as `ISOCAN_BIND` and `ISOCAN_STORE`: where canvases go is innkeeper
 * configuration, not a per-invocation choice an agent reaches for. Phase 10.3
 * is exactly where somebody would reintroduce it — "just let this one command
 * name a home" — and the answer is still no. What travels beside a birth is
 * not a flag; it is the marker's assertion, committed configuration read out
 * of `.isocan/project.json`.
 *
 * **No compiled-in default, still.** `isocan home` with no address SHOWS;
 * there is no address baked in for it to fall back to, because a CLI
 * shipping with `isocan.io` as its default would turn `isocan serve` in this
 * checkout into a replica of production. The flip belongs with phase 14's
 * promotion gesture, where it is one line.
 *
 * **It keeps its restart** (phase 10.3's ruling 5). Correctness no longer
 * demands one — a live `PUT /api/homes/birth` is filed as a follow-up — but
 * `pointDaemonAtHome`'s read-back verification is this repo's own standing
 * lesson embodied: a step that cannot read back the state it wanted has
 * verified nothing.
 */
program
  .command("home [url]")
  .description("Where new canvases are born, and where each canvas here lives")
  .option("--clear", "birth canvases here from now on — nothing already here moves")
  .option("--force", "set the address even though nothing answered there")
  .action(
    run(async (
      url: string | undefined,
      opts: { clear?: boolean; force?: boolean },
      cmd: Command,
    ) => {
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      const isocanHome = paths.isocanHome();
      const port = daemonPort(cmd);
      const base = `http://127.0.0.1:${port}`;
      const client = new DaemonClient(base, isocanHome);
      if (url !== undefined && opts.clear) {
        throw new Error(
          "`isocan home <url>` sets a home and `isocan home --clear` removes one — not both",
        );
      }
      /**
       * **A direct machine has no birth default to set**, because it has no
       * daemon to hold one: a canvas made here is posted to the home and born
       * at the home, which is the only address in play. Writing `config.json`'s
       * `home` key would leave a setting that does nothing, waiting to confuse
       * whoever reads the file — and the restart this verb performs would
       * refuse anyway.
       */
      const declared = await resolveDeclared(isocanHome);
      if (declared?.mode === "direct") {
        const at = declared.at ?? "its home";
        throw new Error(
          `this machine is direct, so there is no birth default to set: a canvas made here ` +
            `is born at ${at}, which is the only home in play. \`isocan direct\` shows that ` +
            "address and `isocan direct --clear` gives this machine a daemon of its own, " +
            "which is what would make this verb mean something again.",
        );
      }

      // What the daemon ACTUALLY is, off the health route — the same source
      // `Ctx.birthHome` reads and for the same reason: a config file edited
      // five minutes ago and a daemon running since Tuesday must not be allowed
      // to disagree about where a canvas born now would go. The config file is
      // read too, but only to NOTICE that disagreement.
      const health = await client.healthz(500);
      const config = await readConfig(isocanHome);
      const written = typeof config.home === "string" ? config.home.trim() : "";
      const configured = written || null;
      const live = health?.home ?? null;
      // The per-canvas half, which the health route cannot answer — see
      // `HOMES_ROUTE`. Null when no daemon is running, which is a state this
      // verb deliberately supports: it is what somebody runs to find out why
      // nothing works.
      const record = health ? await readHomeRecord(client, live).catch(() => null) : null;
      const summary: HomeSummary = { birth: live, rows: record?.rows ?? {} };

      // `resolveHomeUrl` reads the environment FIRST, and `ensureDaemon` hands
      // the daemon this process's environment — so with `ISOCAN_HOME_URL` set,
      // writing the file would change nothing and the restart would bring the
      // daemon back on the variable's address. Silently. Refusing is the only
      // honest answer; the variable is the thing to remove.
      const override = process.env.ISOCAN_HOME_URL?.trim();

      if (url === undefined && !opts.clear) {
        const target = live ?? configured;
        const reachable = target ? await homeAnswers(target, isocanHome) : null;
        /**
         * **Per canvas, because that is where the answer lives now.**
         *
         * The reading half of this verb used to have one thing to say and it
         * was about the machine. A person on a machine holding work at two
         * homes has a different question — *which of my canvases is at which,
         * and is that home up* — and before this there was no way to ask it
         * short of reading `.isocan/project.json` files by hand.
         *
         * Titles come from the daemon's own list, so a canvas that is recorded
         * but has not replicated yet still gets a row (its id, no title): the
         * record is the thing being reported, and hiding a row because the
         * canvas has not arrived would hide exactly the case somebody is
         * debugging.
         */
        const titles = new Map<string, string>();
        for (const canvas of health ? await client.listCanvases().catch(() => []) : []) {
          titles.set(canvas.id, canvas.title);
        }
        const answering = new Map(record?.links.map((link) => [link.url, link.reachable]) ?? []);
        /**
         * **Whether each canvas's socket is actually carrying anything.**
         *
         * The column this report was missing, and the reason somebody spent an
         * evening on it: `answering` above is the home's HTTP half, and it says
         * yes for a home that is perfectly up while a canvas's presence goes
         * nowhere. Writes forward over HTTP; faces ride the socket. A row that
         * showed only the address could not tell those apart.
         */
        const linkStates = new Map(
          (record?.links ?? []).flatMap((link) =>
            (link.canvases ?? []).map((state) => [state.canvasId, state] as const),
          ),
        );
        const canvases = Object.entries(record?.rows ?? {})
          .map(([id, at]) => ({
            id,
            title: titles.get(id) ?? "(not here yet)",
            home: at,
            state: linkStates.get(id),
          }))
          .sort((a, b) => a.title.localeCompare(b.title));
        if (globals.json) {
          return printJson({
            // `role` and `home` keep their names and their shapes; what they
            // MEAN is the birth default now, which is the one whole-daemon
            // answer that survived the phase. `canvases` is the new question.
            role: live ? "replica" : "home",
            home: live,
            birth: live,
            daemon: base,
            running: health !== null,
            ...(configured !== live ? { configured } : {}),
            ...(reachable
              ? { reachable: reachable.ok, ...(reachable.ok ? {} : { why: reachable.why }) }
              : {}),
            ...(record ? { canvases: record.rows, links: record.links } : {}),
            ...(override ? { override } : {}),
          });
        }
        printKeyValues({
          role: health ? roleLine(summary, base) : `unknown — no daemon is running on ${base}`,
          "birth default": live
            ? `${live} — a canvas born here is born there; nothing already here moved`
            : "here — a canvas born here stays here",
          ...(health
            ? {}
            : {
                configured: configured
                  ? `${configured} (config.json) — start a daemon to make it so`
                  : "nothing — canvases born here stay here",
              }),
          ...(reachable
            ? {
                answering: reachable.ok
                  ? `yes — ${target} is up`
                  : `NO (${reachable.why}) — writes to canvases there are refused while it cannot be reached`,
              }
            : {}),
          // The one disagreement worth naming: somebody wrote the file and
          // never restarted, so the running daemon is still the old thing.
          ...(health && configured !== live
            ? {
                pending: `config.json says ${configured ?? "no home"} — \`isocan restart\` to take it`,
              }
            : {}),
          ...(override ? { note: `ISOCAN_HOME_URL=${override} is set and overrides all of this` } : {}),
        });
        if (canvases.length > 0) {
          console.log("\ncanvases");
          printTable(
            canvases.map((canvas) => ({
              canvas: canvas.title,
              id: canvas.id,
              home:
                canvas.home === null
                  ? "here — this daemon is its home"
                  : `${canvas.home}${
                      answering.get(canvas.home) === false
                        ? "  (NOT answering — writes refused)"
                        : ""
                    }`,
              link: linkColumn(canvas.home, canvas.state),
            })),
          );
          // The detail under the short column. Kept out of the table because a
          // close code and a reason are a sentence, and a sentence in a cell
          // pads every other row out to its width.
          for (const canvas of canvases) {
            const why = linkTrouble(canvas.home, canvas.state);
            if (why) console.log(`\nnote: ${canvas.id} — ${why}`);
          }
        }
        return;
      }

      const target = opts.clear ? null : normalizeHomeUrl(url!);
      const { changed, stopped, reachable } = await pointDaemonAtHome({
        isocanHome,
        port,
        target,
        configured,
        live,
        force: opts.force ?? false,
      });

      // The sentence that makes the change safe to make, said in both
      // directions. What everybody wants to know when they type this is not
      // "did it write the file" but "what did that do to the work I already
      // have" — and the answer is now *nothing*, which is worth saying rather
      // than leaving somebody to find out.
      const already = Object.values(summary.rows).filter((at) => at !== null).length;
      const moved = target
        ? `canvases born here will be born at ${target} — nothing already here moved`
        : `canvases born here stay here from now on` +
          (already > 0
            ? ` — the ${already} canvas${already === 1 ? "" : "es"} already at a home still answer${already === 1 ? "s" : ""} to it`
            : "");
      const after: HomeSummary = { birth: target, rows: summary.rows };

      if (!changed) {
        if (globals.json) {
          return printJson({
            role: target ? "replica" : "home",
            home: target,
            birth: target,
            restarted: false,
            daemon: base,
          });
        }
        printKeyValues({
          role: roleLine(after, base),
          unchanged: target
            ? "canvases born here already go to that home"
            : "canvases born here already stay here",
        });
        return;
      }

      if (globals.json) {
        return printJson({
          role: target ? "replica" : "home",
          home: target,
          birth: target,
          restarted: true,
          stopped,
          daemon: base,
          ...(reachable ? { reachable: reachable.ok } : {}),
        });
      }
      printKeyValues({
        role: roleLine(after, base),
        birth: moved,
        wrote: paths.configFile(isocanHome),
        daemon:
          stopped.length > 0
            ? `restarted on ${base} (was ${stopped.join(", ")})`
            : `started on ${base}`,
        ...(reachable && !reachable.ok
          ? {
              warning:
                `${target} did not answer (${reachable.why}) — a canvas born there ` +
                "will be refused until it does",
            }
          : {}),
      });
    }),
  );

/**
 * **`isocan direct` — show, set, or undo this machine's mode.**
 *
 * The sibling of `isocan home`, and it exists for the reason every refusal in
 * `direct.ts` names it: a setting with no off switch is a trap. `setup` can
 * put a machine into direct mode from a guess, and a guess a person cannot
 * inspect and reverse is a guess that will eventually be wrong on somebody's
 * laptop with no way out of it.
 *
 * It writes `config.json` and nothing else — no restart, unlike `isocan home`,
 * because there is no daemon whose boot-time read has to be re-taken. Going
 * the other way (`--clear`) leaves the daemon to be started by the next
 * command that wants one, which is what `ensureDaemon` has always done.
 */
program
  .command("direct [url]")
  .description("Work without a local daemon, speaking to the home itself — show, set, or undo")
  .option("--clear", "run a daemon here again, with a replica of its own")
  .action(
    run(async (url: string | undefined, opts: { clear?: boolean }, cmd: Command) => {
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      const isocanHome = paths.isocanHome();
      if (url !== undefined && opts.clear) {
        throw new Error(
          "`isocan direct <url>` goes direct and `isocan direct --clear` undoes it — not both",
        );
      }
      const override = process.env[DIRECT_VAR]?.trim();
      // The same refusal `isocan home` gives for `ISOCAN_HOME_URL`, for the
      // same reason: the variable wins over the file, so writing the file
      // would change nothing and report success.
      if (override && (url !== undefined || opts.clear)) {
        throw new Error(
          `${DIRECT_VAR}=${override} is set in this shell and wins over the config file — ` +
            `unset it first (\`unset ${DIRECT_VAR}\`), then run this again`,
        );
      }
      const config = await readConfig(isocanHome);
      const written = typeof config.direct === "string" ? config.direct.trim() : "";

      if (url === undefined && !opts.clear) {
        const declared = await resolveDeclared(isocanHome);
        const at = declared?.mode === "direct" ? declared.at : null;
        if (globals.json) {
          return printJson({
            mode: declared?.mode ?? DEFAULT_MODE,
            direct: at,
            ...(override ? { override } : {}),
            configured: written || null,
          });
        }
        return printKeyValues({
          mode:
            declared?.mode === "direct"
              ? `direct — no daemon here; commands speak to ${at ?? "the address in this directory's marker"}`
              : "daemon — this machine runs one, with a replica of its own",
          ...(override ? { [DIRECT_VAR]: `${override} (set in this shell; wins over the file)` } : {}),
          ...(written ? { configured: `${written} (${paths.configFile(isocanHome)})` } : {}),
        });
      }

      if (opts.clear) {
        if (!written) {
          return printKeyValues({ mode: "daemon — already; nothing was configured" });
        }
        delete config.direct;
        await writeConfig(isocanHome, config);
        return printKeyValues({
          mode: "daemon — this machine will run one again",
          was: written,
          wrote: paths.configFile(isocanHome),
          next: "the next command that needs a daemon starts it (`isocan status` to look)",
        });
      }

      // Reachability is checked and REFUSED here, not warned about, and that
      // is the difference from `isocan home --force`. A birth default that
      // does not answer costs you the next canvas you make; a direct machine
      // pointed at an address that does not answer cannot run a single
      // command, because there is no replica underneath to fall back to.
      const target = normalizeHomeUrl(url!);
      const answers = await homeAnswers(target, isocanHome);
      if (!answers.ok) {
        throw new Error(
          `nothing answered at ${target} (${answers.why}) — a direct machine has no local ` +
            "replica to fall back on, so every command here would fail. Check the address, " +
            "or leave this machine on its daemon.",
        );
      }
      config.direct = target;
      await writeConfig(isocanHome, config);
      printKeyValues({
        mode: `direct — no daemon here; commands speak to ${target}`,
        wrote: paths.configFile(isocanHome),
        note: "`isocan direct --clear` gives this machine a daemon and a replica again",
      });
    }),
  );

/**
 * **Point this daemon at a home, for real** — the machinery behind
 * `isocan home <url>`, extracted in phase 8 because `isocan setup <address>`
 * has to do the identical thing.
 *
 * Extracted rather than reimplemented, and rather than shelling out to
 * `isocan home`. Scene 5's one command is Priya's three steps collapsed into
 * a line, and the first of those steps IS "answer to that home" — so setup
 * needs this whole sequence, refusals included. A second way to write
 * `config.json` would be a second place for the `ISOCAN_HOME_URL` refusal, the
 * reachability check and the read-once-at-boot restart to drift, and the
 * symptom of that drift is a daemon that reports a home it is not serving.
 *
 * Everything here is `isocan home`'s reasoning, unchanged:
 *
 * - the environment variable WINS over the file, so writing the file while it
 *   is set changes nothing and the restart would silently come back on the
 *   variable's address. Refusing is the only honest answer.
 * - a home that does not answer is REPORTED, not quietly accepted: a canvas
 *   that lives at an unreachable home refuses every write and queues nothing.
 *   `--force` is the escape, and it is the caller's to offer. (Phase 10.3
 *   makes this warning much less urgent and no less honest — nothing breaks
 *   until a canvas is born there — so the escape stays.)
 * - a no-op does not bounce the daemon — anything parked on `isocan wait`
 *   loses its socket to a restart, and setting the birth default to what it
 *   already is should cost nobody their connection.
 * - the daemon reads this once, at boot, so the restart is what makes the
 *   write true, and the health route afterwards is what proves it did. Phase
 *   10.3's ruling 5 kept that restart deliberately: correctness no longer
 *   needs it (a live `PUT /api/homes/birth` is a filed follow-up), but a step
 *   that cannot read back the state it wanted has verified nothing.
 */
async function pointDaemonAtHome(opts: {
  isocanHome: string;
  port: number;
  /** The address to answer to; null clears it and makes this daemon a home. */
  target: string | null;
  /** What `config.json` says now, and what the running daemon actually is. */
  configured: string | null;
  live: string | null;
  force: boolean;
}): Promise<{
  changed: boolean;
  stopped: number[];
  reachable: { ok: boolean; why: string } | null;
}> {
  const { isocanHome, port, target, configured, live, force } = opts;
  const override = process.env.ISOCAN_HOME_URL?.trim();
  if (override) {
    throw new Error(
      `ISOCAN_HOME_URL=${override} is set in this shell and wins over the config file — ` +
        "unset it first (`unset ISOCAN_HOME_URL`), then run this again",
    );
  }
  const reachable = target ? await homeAnswers(target, isocanHome) : null;
  if (reachable && !reachable.ok && !force) {
    throw new Error(
      `nothing answered at ${target} (${reachable.why}) — a daemon whose home is ` +
        "unreachable refuses every write to a canvas that lives there, and nothing is " +
        `queued. \`isocan home ${target} --force\` sets it anyway.`,
    );
  }
  if (configured === target && live === target) return { changed: false, stopped: [], reachable };

  const config = await readConfig(isocanHome);
  if (target) config.home = target;
  else delete config.home;
  await writeConfig(isocanHome, config);

  const { stopped, health: after } = await restartDaemon(isocanHome, port);
  const became = after?.home ?? null;
  if (became !== target) {
    throw new Error(
      `wrote ${paths.configFile(isocanHome)} but the daemon came back birthing canvases ` +
        `${became ? `at ${became}` : "here"} — check that file`,
    );
  }
  return { changed: true, stopped, reachable };
}

/**
 * A home address, as somebody would type it — and the refusals that show the
 * shape rather than describing it.
 *
 * Deliberately permissive about WHERE: a home is as often
 * `http://192.168.1.9:4441` on a LAN as it is `https://isocan.io`. Strict
 * about WHAT, because the two mistakes are predictable — a bare hostname, and
 * a canvas link pasted out of a browser bar.
 *
 * **The computation moved to `@isocan/core` in phase 10.3; the REFUSALS
 * stayed here**, and the split is the point rather than a tidy-up. Under many
 * homes the daemon normalizes addresses it reads off disk — config keys,
 * marker fields, `identity.json`'s `auth` block — where a throw would be a
 * daemon that will not boot over a trailing slash, so `normalizeAddress` is
 * total. What a PERSON typed is a different question with a different right
 * answer, and it is asked in exactly one place: here, where the person is.
 */
function normalizeHomeUrl(input: string): string {
  const raw = input.trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      `not an address: "${raw}" — a home looks like https://isocan.io or http://127.0.0.1:4441`,
    );
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`a home is reached over http or https, not ${url.protocol} — got "${raw}"`);
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    // Almost always a canvas link, copied from the address bar. Naming the
    // origin it contains is more useful than naming the rule it broke.
    throw new Error(`that is a page at ${url.origin}, not a home — try \`isocan home ${url.origin}\``);
  }
  return normalizeAddress(raw);
}

/** Does the address answer as a home? Routes through `DaemonClient` so
 * configured gateways and proxies apply, and verifies a `{ ok: true }` health
 * payload so an HTML login redirect never masquerades as a live home. */
async function homeAnswers(
  url: string,
  isocanHome = paths.isocanHome(),
): Promise<{ ok: boolean; why: string }> {
  const res = await new DaemonClient(url, isocanHome).probeHealth(5_000);
  return res.ok ? { ok: true, why: "" } : { ok: false, why: res.why };
}

program
  .command("upgrade")
  .description("Fetch the newest isocan and restart the daemon on it")
  .option("--no-restart", "fetch only; leave the running daemon alone")
  .option(
    "--rollback",
    "go back to the build before this one — a symlink flip, and no network at all",
  )
  .option("--pin <sha>", "hold this machine on a build already in builds/, and stop auto there")
  .option("--unpin", "let this machine follow its home again")
  .action(
    run(async (
      opts: { restart?: boolean; rollback?: boolean; pin?: string; unpin?: boolean },
      cmd: Command,
    ) => {
      const home = paths.isocanHome();
      const port = daemonPort(cmd);
      const { direct } = await baseForCwd(home, port).catch(() => ({ direct: null }));

      /**
       * **A pin is a recorded decision, not a one-off flip** (auto-upgrade
       * phase 4): it has to survive a home that moves, which is the only
       * situation anybody sets one in. So it writes `config.json` and then
       * flips, in that order — a pin that flipped and failed to record itself
       * would be undone by the next park.
       *
       * **It can only name a build already in `builds/`.** Reaching an
       * arbitrary commit would mean building from source, which is a separate
       * project rather than a flag; and a pin that named a sha this machine
       * cannot produce would be a machine that refuses to upgrade and cannot
       * reach the build it is holding out for.
       */
      if (opts.pin !== undefined || opts.unpin) {
        const config = await readConfig(home);
        if (opts.unpin) {
          delete config.upgradePin;
          await writeConfig(home, config);
          console.log("unpinned — this machine follows its home again");
          return;
        }
        const wanted = plausibleSha(opts.pin);
        const builds = await listBuilds(home);
        const found = wanted ? builds.find((build) => build.sha === wanted) : undefined;
        if (!found) {
          throw new Error(
            `no build ${opts.pin} in ${paths.buildsDir(home)} — ` +
              (builds.length > 0
                ? `this machine has ${builds.map((b) => b.sha).join(", ")}`
                : "this machine has none, so there is nothing to pin to") +
              ". A pin names a build you already have; reaching further would mean " +
              "building from source",
          );
        }
        config.upgradePin = found.sha;
        await writeConfig(home, config);
        const before = await currentSha(home);
        if (before !== found.sha) await flipTo(home, found.sha);
        console.log(
          `pinned to ${found.sha}${before && before !== found.sha ? ` (was ${before})` : ""} — ` +
            "auto upgrades stop here until `isocan upgrade --unpin`",
        );
        say(await adoptGlobal(home));
        if (opts.restart !== false && !direct) {
          const bin = packageBin(found.root);
          spawnSync(process.execPath, [bin, "--port", String(port), "restart"], {
            stdio: "inherit",
          });
        }
        return;
      }
      const install = await whichInstall(path.resolve(myRoot()), home);
      const plan = planUpgrade(
        install,
        install.kind === "checkout" ? checkoutState(install.root) : null,
        INSTALL_SPEC,
      );
      const npm = process.platform === "win32" ? "npm.cmd" : "npm";
      const shell = (command: string, args: string[], cwd?: string) =>
        spawnSync(command, args, { stdio: "inherit", ...(cwd ? { cwd } : {}) });

      /**
       * **The managed root: install aside, prove it, then flip one symlink**
       * (auto-upgrade phase 3). `swapBuild` returns the build now current, or
       * null when nothing moved — the same two answers the branches below give
       * by other means, so the restart at the end of this action does not have
       * to know which path got here.
       */
      if (opts.rollback || plan.action === "swap") {
        const moved = await swapBuild({
          home,
          rollback: opts.rollback === true,
          install,
          plan,
          port,
          direct,
        });
        if (direct) {
          return;
        }
        if (opts.restart === false) {
          console.log(
            moved
              ? "the daemon still runs the old build — `isocan restart` when you're ready"
              : "nothing changed, and nothing was restarted",
          );
          return;
        }
        if (!moved) {
          // Nothing was swapped, so bouncing the daemon would be theatre —
          // unless it is serving some other copy, which is the one case where
          // an upgrade that changed nothing still has work to do.
          const health = await new DaemonClient(`http://127.0.0.1:${port}`, home).healthz();
          if (!health || !stalenessOf(health).stale) {
            console.log("the daemon is already running this build");
            return;
          }
        }
        // Re-exec THE BUILD WE JUST POINTED AT — by path, never by PATH. This
        // process is running the OLD build's code, and no symlink flip moves a
        // running process; the whole point of the flip is that the next
        // command resolves differently, and this is that next command.
        const bin = packageBin(moved ? moved.root : install.root);
        spawnSync(process.execPath, [bin, "--port", String(port), "restart"], {
          stdio: "inherit",
        });
        return;
      }

      if (plan.action === "none") {
        console.log(plan.message);
      } else if (plan.action === "pull") {
        // A linked checkout is somebody's working copy: fast-forward only, and
        // only when it is clean — the plan refused otherwise.
        console.error(`isocan: ${plan.message}`);
        const pulled = spawnSync("git", ["-C", install.root, "pull", "--ff-only"], {
          encoding: "utf8",
        });
        process.stderr.write(pulled.stdout ?? "");
        if (pulled.status !== 0) {
          // Almost always: the checkout has commits of its own. Refusing to
          // merge is the right call — say what to do rather than what failed.
          throw new Error(
            `could not fast-forward ${install.root} — it has diverged from its upstream; ` +
              `reconcile it there, then \`isocan restart\`\n${(pulled.stderr ?? "").trim()}`,
          );
        }
        if (/Already up to date/i.test(pulled.stdout ?? "")) {
          console.log(`${install.root} was already current`);
        } else {
          // New code can mean new dependencies, and the web bundle is a build
          // artifact a pull never brings with it.
          if (shell(npm, ["install"], install.root).status !== 0) throw new Error("npm install failed");
          if (shell(npm, ["run", "build"], install.root).status !== 0) throw new Error("npm run build failed");
          console.log(`updated ${install.root}`);
        }
      } else {
        console.error(`isocan: ${plan.message}`);
        if (shell(npm, ["install", "-g", INSTALL_SPEC]).status !== 0) {
          throw new Error(`npm i -g ${INSTALL_SPEC} failed`);
        }
        console.log("fetched the newest build");
      }

      if (direct) {
        return;
      }
      if (opts.restart === false) {
        console.log("the daemon still runs the old build — `isocan restart` when you're ready");
        return;
      }
      if (plan.action === "none") {
        // Nothing was fetched, so bouncing the daemon would be theatre —
        // unless it is serving some other copy, which is the one case where
        // an upgrade that changed nothing still has work to do.
        const health = await new DaemonClient(`http://127.0.0.1:${port}`, home).healthz();
        if (!health || !stalenessOf(health).stale) {
          console.log("the daemon is already running this build");
          return;
        }
      }
      // Re-exec THE COPY WE JUST UPGRADED — by path, never by PATH. This
      // process loaded the old code, and `isocan` on PATH may well be a
      // different copy entirely: upgrade a checkout while a global install
      // shadows it and the daemon would come back on the wrong one.
      spawnSync(
        process.execPath,
        [packageBin(install.root), "--port", String(port), "restart"],
        { stdio: "inherit" },
      );
    }),
  );

/**
 * **Install aside, prove it, flip one symlink, keep three** — the managed
 * upgrade, and the whole of auto-upgrade phase 3.
 *
 * Returns the build `current` now points at, or null when nothing moved. The
 * ORDER is the design: every step before the flip happens in a directory
 * nothing resolves through, so a failure anywhere in it leaves the machine
 * running exactly what it was running, with a message about why. The flip is
 * the only irreversible-looking moment and it is one `rename`.
 *
 * **The oracle is the home, and it is a precondition rather than a request.**
 * `want` is the sha the home reports (auto-upgrade phase 2 put it on the
 * health body); `installBuild` refuses to promote a release tip that carries
 * a different one, because npm can fetch exactly one build and installing
 * whatever the tip happens to hold is how the flapping the design warns about
 * starts. A machine with no home, or an offline one, has no verdict and takes
 * the tip — which is what `npm i -g` did before any of this existed.
 */
async function swapBuild(options: {
  home: string;
  rollback: boolean;
  install: Install;
  plan: UpgradePlan;
  port: number;
  direct?: string | null;
}): Promise<Build | null> {
  const { home, rollback, install, plan, port, direct = null } = options;
  const before = await currentSha(home);

  /**
   * **Rollback is a directory read and a symlink flip, and it stays that
   * small.** A person reaches for it exactly when the current build — the code
   * this command is itself executing — is suspect, so it must not depend on a
   * network, a home, or anything that can be slow or absent.
   */
  if (rollback) {
    const previous = (await listBuilds(home)).find((build) => build.sha !== before);
    if (!previous) {
      throw new Error(
        `there is no other build in ${paths.buildsDir(home)} to go back to` +
          (before ? ` — ${before} is the only one kept` : ""),
      );
    }
    await flipTo(home, previous.sha);
    console.log(`rolled back to ${previous.sha}${before ? ` from ${before}` : ""}`);
    say(await adoptGlobal(home));
    return previous;
  }

  const probeClient = new DaemonClient(direct ?? `http://127.0.0.1:${port}`, home);
  probeClient.direct = Boolean(direct);
  const health = await probeClient.healthz(direct ? 5_000 : 500);
  const want = health?.upgrade?.homeCommit ?? null;
  if (want && before === want) {
    // Already on what the home runs. There is still adoption to do on a
    // machine whose PATH has not been moved yet, which is why this returns
    // through the same door rather than early.
    console.log(`already on ${want}, which is what ${health?.upgrade?.home} runs`);
    say(await adoptGlobal(home));
    return null;
  }

  console.error(`isocan: ${plan.message}`);
  /**
   * The mechanism is `applySwap`, shared with the unattended points (auto-
   * upgrade phase 4). This branch only narrates it — and the protected build
   * it adds is THIS process's own: cleanup deleting the tree the running
   * command is executing out of does not stop it, it breaks it halfway
   * through.
   */
  const mine = shaOfRoot(home, myRoot());
  const swapped = await applySwap({
    home,
    spec: INSTALL_SPEC,
    want,
    install,
    ...(mine ? { protect: [mine] } : {}),
  });
  if (swapped.shelved) {
    console.error(
      `isocan: ${swapped.shelved} is now reachable as a build — ` +
        "`isocan upgrade --rollback` comes back to it",
    );
  }
  if (!swapped.ok) throw new Error(swapped.why);
  console.log(swapped.why);
  say(swapped.adoption);
  if (swapped.step === "current") return null;
  if (swapped.removed.length > 0) {
    console.error(
      `isocan: removed old build${swapped.removed.length > 1 ? "s" : ""} ` +
        swapped.removed.join(", "),
    );
  }
  return (await currentBuild(home)) ?? null;
}

/** Adoption is reported on stderr whenever it did something or failed to:
 * silence would leave a person whose PATH could not be moved believing the
 * upgrade took. A PATH that already ran through `current` is not news. */
function say(adoption: Adoption | null): void {
  if (adoption && (adoption.moved || !adoption.managed)) console.error(`isocan: ${adoption.why}`);
}

program
  .command("stop")
  .description("Stop the daemon — asks the port who it is, so a stale one can't hide")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const { stopDaemons } = await import("@isocan/server/daemon");
      const declared = await resolveDeclared(paths.isocanHome());
      if (declared?.mode === "direct") {
        throw refuseDaemonVerb("stop", declared.at ?? "its home");
      }
      // Waits for the processes to actually die (SIGKILL if they won't), so
      // `stop && serve` can't race its own predecessor.
      const stopped = await stopDaemons(daemonPort(cmd), paths.isocanHome());
      console.log(
        stopped.length > 0
          ? `stopped daemon${stopped.length > 1 ? "s" : ""} ${stopped.join(", ")}`
          : "daemon not running",
      );
    }),
  );

/**
 * **`isocan open` — and the pass it quietly hands the browser it spawns.**
 *
 * Mechanism 2's line, and the reason a person's second machine is not a
 * stranger in their own browser: *"`isocan open` appends a pass minted by her
 * daemon's badge — Scene 5's outward flow, pointed the other way."* It matters
 * twice over. It keeps her own surfaces working when she turns the LINK GRANT
 * OFF, since a pass admits regardless of what the link says; and it carries
 * whatever actor claim this machine's badge holds — on a pass-enrolled
 * machine, herself — so picking "Priya" in the browser is a resume rather than
 * a re-mint or a refusal.
 *
 * **The pass goes to the BROWSER and never to the terminal.** The spawned tab
 * gets the fragment; the line printed on stdout is the clean, pass-less
 * address. That asymmetry is the whole point and it is not an oversight to be
 * tidied up later: the printed line is what an agent copies onto a thread and
 * what a person pastes into Slack, and a bearer credential that rides into a
 * chat log because a verb printed it is not a mistake anybody gets to make
 * twice. A fragment never reaches a server, so the spawned URL leaks into no
 * access log either — the browser's own history is where it ends, and it is
 * spent the moment the page loads.
 */
program
  .command("open [item]")
  .description(
    "Open the canvas in your browser — as you, with a one-use pass the browser keeps. " +
      "Name an item and it opens full screen",
  )
  .option(
    "--workbench",
    "open the workbench — the agent room — instead; with an item, it is on the stage",
  )
  .option(
    "--edit",
    "open the item in Edit Focus (the workbench stage)",
  )
  .option("--page <segment>", "open a page a module adds — the Documents page is `docs`")
  .action(
    run(async (ref: string | undefined, opts: { workbench?: boolean; edit?: boolean; page?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      // Full screen is a ROUTE, which is the whole reason the CLI can take
      // part in it at all: there is no op to send — what somebody is looking
      // at is not a mutation — but there IS an address, and handing over an
      // address is something a terminal is good at. `isocan open <item>` and
      // a person pressing Enter on that item land on the same page.
      const { canvas, snapshot } =
        ref === undefined
          ? { canvas: await resolveCanvas(ctx), snapshot: null }
          : await canvasAndSnapshot(ctx);
      const item = snapshot === null ? null : resolveItem(snapshot, ref!);
      // **THIS canvas's home, never the daemon's** (phase 10.3). The
      // one-origin rule is per canvas: a canvas has exactly one door, and it is
      // the door of the home that holds it. Opening `127.0.0.1` for a canvas
      // that lives at dev lands a person on the daemon's page signpost — a 404
      // that is a correct answer to the wrong question — and opening dev's
      // address for a canvas that lives on this laptop is the same mistake
      // pointing the other way, which is the one this rename exists to make
      // unwriteable. `null` means this daemon really is its home, and then its
      // own base is the right origin. (The pass is minted at that same home, by
      // the daemon forwarding: that is where the badge lives that the browser's
      // redemption will be judged against.)
      const origin = (await ctx.homeOf(canvas.id)) ?? ctx.client.base;
      // The workbench is the same kind of thing full screen is — a cover
      // route — so the flag only changes which address gets built. An agent
      // that wants a person watching the agent room hands them this.
      // A module's page is the same kind of thing again — a cover route with
      // an address (modules phase 4) — so `--page docs` only changes the path.
      const url = opts.page
        ? modulePageUrl(origin, canvas.id, opts.page)
        : opts.workbench || opts.edit
          ? workbenchUrl(origin, canvas.id, item?.id)
          : item
            ? itemUrl(origin, canvas.id, item.id)
            : canvasUrl(origin, canvas.id);
      const token = await browserPass(ctx, canvas.id);
      // The pass goes on the END of whichever address was built — canvas or
      // item — because a fragment is only a fragment if nothing follows it.
      // `urlWithPass` is the one spelling of that; `canvasUrlWithPass` is now
      // its canvas-shaped caller. The browser strips the fragment on arrival
      // (`lib/arrival.ts`), so the route it is left standing on is the one
      // that was asked for.
      openInBrowser(token ? urlWithPass(url, token) : url);
      console.log(url);
    }),
  );

/**
 * The pass `isocan open` hands the browser, or null when there is none to be
 * had.
 *
 * **It endows the machine's PERSON, not whoever typed the command**, and that
 * is a real decision. The one-origin rule says the daemon serves ops to CLIs
 * and never pages to persons — so whoever is about to look at the page this
 * spawns is the human who owns this machine, not the agent that ran the verb.
 * An agent's `isocan open` that made the browser be *Nico* would be the
 * directory-identity bug (#56) reborn in a new slot: the last agent through
 * the door becomes the user. So the actor comes from `identity.json`, the one
 * slot that belongs to the human, and an agent-only machine (no person in that
 * file at all) mints the admission-only shape instead — which is still worth
 * having, because admission is the half that survives the link being switched
 * off.
 *
 * **Nothing here may break `open`.** Opening the canvas is the job; the pass
 * is an improvement on it. A home that cannot be reached, a claim the badge
 * cannot prove, a daemon too old to have the route — every one of them lands
 * on the plain address, which is exactly what this verb printed for its whole
 * life before phase 8.
 */
async function browserPass(ctx: Ctx, canvasId: string): Promise<string | null> {
  const person = await readIdentity(ctx.home);
  try {
    if (!person) return (await ctx.client.mintPass(canvasId)).token;
    try {
      return (await ctx.client.mintPass(canvasId, person.id)).token;
    } catch (err) {
      // `not-your-actor` means this machine's badge has never claimed its own
      // human — the home identity is a local file that nothing ever claimed
      // (see `reclaimIdentity`). `DaemonClient` retries that refusal on its
      // own, but with the key of whoever this COMMAND speaks as, which for an
      // agent is not the person we are asking about. So claim the person's
      // key explicitly and ask once more.
      if (!(err instanceof ApiError) || err.code !== "not-your-actor") throw err;
      await reclaimIdentity(ctx.client, { actor: person, key: HOME_CLAIM_KEY });
      return (await ctx.client.mintPass(canvasId, person.id)).token;
    }
  } catch {
    return null;
  }
}

/**
 * **Share** — the verb half of the Share dialog, and the first gesture in this
 * CLI that is not a canvas op.
 *
 * That is worth stating rather than discovering. Every other verb here turns
 * into an `Operation` applied by the one reducer; this one acts on the OUTSIDE
 * world — grants, addresses, who may knock — so its parity with the button
 * lives at the daemon API instead (the journey's rule 5: "pretending it is an
 * op would make the oplog lie"). Button and verb drive exactly the same three
 * routes, and neither of them spells a URL: `@isocan/core` does.
 *
 Five shapes, one endpoint:
 *
 * - `isocan share` — the address to send, whether the link is on, and who has
 *   been invited by name.
 * - `isocan share --link off` / `--link on` — revoke, or grant again.
 * - `isocan share --link view` — the link admits to LOOKING (#88): viewers
 *   land on the deck full screen and every write is refused by the home. The
 *   people already in on the link are re-rooted to view, not expelled.
 * - `isocan share <email>` — **phase 9 stage 2's slot, filled.** The home
 *   writes the row, and whoever proves that address is admitted whether or not
 *   the link is on. On a home that has borrowed no attester the request is
 *   still sent and the home's own `no-attester` explains why it cannot: a
 *   client-side "not yet" would be a second copy of a policy that varies by
 *   which home the canvas lives at — and on a machine with two homes, by which
 *   canvas you are standing in.
 * - `isocan share --revoke <email>` — un-invite, which EXPELS them unless a
 *   surviving grant still covers them. It takes the sentence, not the row id:
 *   a person who wants somebody out knows their address. When the link would
 *   still admit them the verb says so — *they can still enter by the link;
 *   `--bar` to keep them out* — because withdrawing an invitation and barring
 *   a person are different acts (roles journey 3, step 3).
 * - `isocan share --revoke <email> --bar` — both in one request: the row is
 *   revoked and a BAR is written, a row that says no whatever the link or any
 *   other row says, until an owner lifts it. `--bar <email>` writes one
 *   directly; `--unbar <email>` lifts it. The table prints a bar as **kept
 *   out**, with who wrote it and when.
 *
 * **An agent can do all four, and that is deliberate.** Signing in is a
 * person's gesture — an agent has no inbox and no browser — but *inviting
 * somebody by name* is ordinary collaboration work, and an agent that could
 * only hand out the link would be handing out more access than it was asked
 * to. Seeing what a badge has proved is `isocan badges`.
 *
 * **The rung is a ladder** (roles design): `--link` takes `edit`, `read` or
 * `view`, and `--as` puts an invitation on a rung, `own` included. Every
 * change to who may enter — inviting, revoking, the link — is an owner's
 * (roles phase 2): the creator, or anybody granted `own`. The home refuses
 * everyone else with `not-owner` and names the owner. The table's first line
 * is the creator's, **owner, made this**, because that standing is not a row.
 *
 * On a replica every one of these forwards to the home, because the row that
 * decides who may enter lives there. Nothing here has to know that — but it is
 * why `isocan share --link off` run on a laptop really does turn the link off
 * for the world, rather than editing a local copy and reporting success.
 */
program
  .command("share")
  .description("Who may enter this canvas: the address to send, the \"anyone with the link\" grant, and who was invited by name")
  .argument(
    "[who]",
    "an email to invite by name — they get in by proving that address — or `group:<name>`, one of " +
      "your groups (`isocan group list`): its members get in by proving an address in it",
  )
  .option(
    "--link <on|off|edit|read|view>",
    "what the link grant admits to: on (or edit) — anyone with the address can edit; read — " +
      "anyone with the address sees the canvas and changes nothing; view — anyone with the " +
      "address sees the deck and changes nothing; off — OFF EXPELS the badges that came in on it",
  )
  .option(
    "--as <own|edit|read|view>",
    "the rung an invitation admits to (default edit): own, edit, read (the canvas, no writes) " +
      "or view (the deck)",
  )
  .option(
    "--revoke <who>",
    "un-invite somebody granted by name — EXPELS them unless another grant still covers them; " +
      "with --bar, keep them out as well",
  )
  .option(
    "--bar [who]",
    "keep somebody out: with --revoke, the same person in the same request; alone, `--bar <email>` " +
      "writes the bar directly. They are refused at the door whatever the link allows, until --unbar",
  )
  .option("--unbar <who>", "let somebody back in — lift the bar; the link or an invitation then decides")
  .option("--public <on|off>", "list or unlist this canvas on its home; requires an existing read/view link, changes no access")
  .option("--check", "run the desk check alone — audit, contrast, words, wires behind, stale receipts, critics set to before I share — and change nothing about who may enter")
  .option(
    "--space <name>",
    "the SPACE's share rather than this canvas's: invitation and link flags apply to every canvas in it, " +
      "and --link sets each canvas's link in one gesture (roles phase 4)",
  )
  .action(
    run(async (
      who: string | undefined,
      opts: { link?: string; as?: string; revoke?: string; bar?: string | boolean; unbar?: string; space?: string; public?: string; check?: boolean },
      cmd: Command,
    ) => {
      if (opts.public !== undefined) {
        if (opts.public !== "on" && opts.public !== "off") throw new Error("--public wants on or off");
        if (who !== undefined || [opts.link, opts.as, opts.revoke, opts.bar, opts.unbar, opts.space].some((value) => value !== undefined)) {
          throw new Error("--public is a separate canvas act; do not combine it with invitations, --link, --as, --revoke, --bar, --unbar or --space");
        }
      }
      const ctx = await ctxOf(cmd);
      if (opts.space !== undefined) return shareSpace(ctx, await resolveSpace(ctx, opts.space), who, opts);
      const canvas = await resolveCanvas(ctx);
      const mutatingShare =
        opts.public !== undefined ||
        opts.link !== undefined ||
        who !== undefined ||
        opts.revoke !== undefined ||
        opts.bar !== undefined ||
        opts.unbar !== undefined;
      const writeCtx = mutatingShare ? await ownerCtx(ctx) : ctx;
      /**
       * **The desk check first** (proactive-agent phase 8): before an act that
       * lets people in, or a look at the address, the canvas is read the way a
       * reviewer would — and it never blocks. Taking access away, the space,
       * and listing are not shares, so they skip it; `--check` is it alone.
       */
      let desk: import("./desk-check.ts").DeskCheck | { failed: string } | undefined;
      const sharing = opts.check || (opts.revoke === undefined && opts.bar === undefined && opts.unbar === undefined && opts.public === undefined && opts.link?.toLowerCase() !== "off");
      if (sharing) {
        const { deskCheck, printDeskCheck } = await import("./desk-check.ts");
        const read = await ctx.client.snapshot(canvas.id).catch((err: unknown) => (err instanceof Error ? err.message : String(err)));
        desk = typeof read === "string" ? { failed: read } : await deskCheck(ctx, deskCheckDeps(), canvas, read);
        if (opts.check) {
          if (who !== undefined || [opts.link, opts.as].some((v) => v !== undefined)) throw new Error("--check runs the desk check alone; share without it to change who may enter");
          return ctx.json ? printJson({ deskCheck: desk }) : printDeskCheck(desk);
        }
        if (!ctx.json) printDeskCheck(desk);
      }
      // The one origin, per canvas: people always enter through the home that
      // holds THIS canvas, so the address handed out is that home's and never
      // this machine's 127.0.0.1 — the same rule `isocan open` follows, from
      // the same function. This is the string a person pastes to another
      // person, which makes it the worst place in the CLI to be approximately
      // right: a daemon-wide value here would send a stranger to a home that
      // has never heard of this canvas.
      const address = canvasUrl((await ctx.homeOf(canvas.id)) ?? ctx.client.base, canvas.id);
      if (opts.public !== undefined) {
        const live = (await ctx.client.grants(canvas.id)).grants.find((grant) => grant.subject === LINK);
        if (!live || !canListGrant(live)) throw new Error("--public needs a current Canvas Viewer or Presentation Viewer link; choose --link read or --link view first");
        await writeCtx.client.setPublicListing(canvas.id, live.id, opts.public === "on", writeCtx.actor.id);
      }
      /**
       * What the sweeps this invocation ran did, added up.
       *
       * Added up rather than overwritten because `--link off --revoke <who>`
       * is one gesture with two revocations, and reporting only the second
       * would say "1 expelled" about a command that expelled four. Absent from
       * a home that predates the sweep, which reads as nothing swept.
       */
      let swept: SweepReport | undefined;
      const sweepAlso = (report: SweepReport | undefined): void => {
        if (!report) return;
        swept = swept
          ? {
              expelled: swept.expelled + report.expelled,
              rerooted: swept.rerooted + report.rerooted,
            }
          : report;
      };

      if (opts.link !== undefined) {
        const want = opts.link.toLowerCase();
        // `on` is `edit` by its older name, kept so a script from before the
        // ladder still works; `own` is not a link setting — a link that made
        // owners of strangers would be a link that could revoke itself.
        const capability: Capability | null =
          want === "on" ? "edit" : isCapability(want) && want !== "own" ? want : null;
        if (want !== "off" && capability === null) {
          throw new Error(`--link wants on, off, edit, read or view, got: ${opts.link}`);
        }
        const live = (await ctx.client.grants(canvas.id)).grants.find((g) => g.subject === LINK);
        // Every rung is the same POST with a different capability, and the
        // home does the replacing when the link is already on at another —
        // one gesture, whose sweep re-roots the people inside rather than
        // expelling them. Asking for what already stands does nothing, for
        // the toggle's reason: two people flipping it at once must not turn
        // one of them into a failure.
        if (capability !== null) {
          if (!live || capabilityOf(live) !== capability) {
            sweepAlso((await writeCtx.client.createGrant(canvas.id, LINK, capability, writeCtx.actor.id)).swept);
          }
        }
        // Off with no live row is not an error either — the gesture is "the
        // link is off", and it already is.
        if (want === "off" && live) {
          // **What the sweep did is remembered, not printed here.** Phase 9
          // made revocation expel people, and a gesture whose point is
          // expulsion has to be able to name its effect — but it belongs
          // BELOW the status lines, not above them, or the command opens with
          // a number nobody has been given a subject for yet. Absent from a
          // home that predates the sweep, which reads as nothing swept.
          sweepAlso((await writeCtx.client.revokeGrant(canvas.id, live.id, writeCtx.actor.id)).swept);
        }
      }

      // The four row gestures — un-invite, keep out, let back in, invite —
      // are one function for a canvas and for a space (`shareRows`).
      await shareRows(writeCtx, canvasScope(writeCtx, canvas), who, opts, sweepAlso);

      // `turnedOff` (operator phase 5): the rows the operator of this home
      // turned off and nothing has replaced — absent from a home that has
      // turned nothing off, and from one from before the phase.
      const { grants, turnedOff = [] } = await ctx.client.grants(canvas.id);
      const link = grants.find((g) => g.subject === LINK) ?? null;
      const linkOff = turnedOff.find((g) => g.subject === LINK) ?? null;
      // Just the names, not a whole snapshot: this command needs one string,
      // and the registry is what a rename reaches.
      const names = await ctx.client.actorNames();
      const owner = actorNameIn(names, canvas.createdBy);
      /**
       * The space this canvas is in, with its rows (roles phase 4) — from the
       * spaces list joined on the canvas id, because the canvas record
       * carries no space. Silent when the home predates spaces, and empty
       * when this badge may not see the space: a canvas invitee learns
       * nothing about the space around it.
       */
      const holder = (await ctx.client.spaces().catch(() => ({ spaces: [] as Space[] }))).spaces.find((s) =>
        s.canvasIds.includes(canvas.id),
      );
      const spaceRows = holder ? (await ctx.client.spaceGrants(holder.id)).grants : [];
      if (ctx.json) {
        return printJson({
          ...(desk ? { deskCheck: desk } : {}),
          address,
          owner: canvas.createdBy,
          public: !!link && isListedGrant(link),
          grants,
          ...(turnedOff.length > 0 ? { turnedOff } : {}),
          ...(holder ? { space: holder, spaceGrants: spaceRows } : {}),
          ...(swept ? { swept } : {}),
        });
      }
      printKeyValues({
        address,
        // Whose canvas this is. It is the answer to the refusal `--link view`
        // gets from anybody else, so it belongs beside the link rather than
        // only in the error.
        owner,
        public: link && isListedGrant(link)
          ? "on — listed on this home; unlisting keeps the link working"
          : "off — not listed on this home; the link setting separately controls access",
        link: link
          ? linkLine(capabilityOf(link), link.at)
          : linkOff
            ? // The operator turned it off (operator phase 5; journey 8 step
              // 3): the sentence is the row's, rendered in core, and the
              // owner is told in the same line that it is theirs to undo.
              `off — ${revokedSentence(linkOff)} You can turn it back on: \`isocan share --link on\``
            : // Phase 7's line here read "people already on this canvas keep
              // their access", and phase 9 made that false. Worse, with the
              // sweep's own count printed beside it the two lines contradicted
              // each other in one screen — which a walk against a real daemon
              // caught and no test would have.
              "off — new arrivals are turned away, and the badges that came in on it were expelled",
        ...(holder
          ? {
              space:
                `${holder.name} (${holder.id}) — its rows apply to this canvas and cannot be changed ` +
                `here; \`isocan share --space ${holder.name}\` changes them`,
            }
          : {}),
      });
      // Below the status, where a number has a subject.
      if (swept) console.log(sweptLine(swept));
      const others = grants.filter((g) => g.subject !== LINK);
      const spaceGives = (subject: string): Capability | null => {
        const row = spaceRows.find((g) => g.subject === subject && !isBar(g));
        return row ? capabilityOf(row) : null;
      };
      // A group row prints as `group <name> (<size>)` (roles phase 5): the
      // home answers name and size to anybody a row lets see the group.
      const label = await groupLabels(ctx, [...others, ...spaceRows, ...turnedOff]);
      printTable([
        // The creator, first: their standing is the floor and not a row, so
        // the table says so where the Share dialog's first row does.
        { subject: owner, rung: "owner, made this", granted: canvas.createdAt.slice(0, 10), by: "", from: "" },
        // The space's rows next, marked *from space* — read here, changed
        // there (roles journey 5, step 1).
        ...spaceRows.map((g) => ({
          subject: label(g.subject),
          rung: isBar(g) ? "kept out" : capabilityWord.dialog[capabilityOf(g)],
          granted: g.at.slice(0, 10),
          by: g.grantedBy,
          from: `space ${holder!.name}`,
        })),
        // The invitations, then the bars — the dialog's order — each bar
        // printed as **kept out** in the rung column, with who wrote it and
        // when in the columns every row has (roles journey 3, step 4). A
        // canvas row below what the space already gives says so: it is
        // written, and takes effect if the canvas leaves the space.
        ...[...others.filter((g) => !isBar(g)), ...others.filter(isBar)].map((g) => {
          const above = spaceGives(g.subject);
          const below = !isBar(g) && above !== null && !atLeast(capabilityOf(g), above);
          return {
            subject: label(g.subject),
            // The rung, in the dialog's words, so the table and the Share
            // dialog name one thing one way.
            rung: isBar(g)
              ? "kept out"
              : capabilityWord.dialog[capabilityOf(g)] +
                (below ? ` (below the space's ${capabilityWord.dialog[above!]})` : ""),
            granted: g.at.slice(0, 10),
            by: g.grantedBy,
            from: "",
          };
        }),
      ]);
      // Named rows the operator turned off (operator phase 5), under the
      // table because they are not rows any more: each says why, and that
      // inviting them again is one ordinary `isocan share <who>`.
      printTurnedOff(
        turnedOff.filter((g) => g.subject !== LINK),
        label,
        (who) => `isocan share ${who}`,
      );
    }),
  );

/**
 * **What the operator of this home turned off, and nothing has replaced**
 * (operator phase 5) — one line per subject, the sentence from the row. The
 * owner's own revokes never reach here: the home hands over only the rows
 * with `revokedVia: "operator"`, because the owner's act is the owner's.
 * `invite` spells the gesture that turns it back on, for this scope.
 */
function printTurnedOff(
  rows: readonly Grant[],
  label: (subject: string) => string,
  invite: (who: string) => string,
): void {
  if (rows.length === 0) return;
  console.log("\nTurned off by the operator of this home:");
  for (const row of rows) {
    console.log(
      `  ${label(row.subject)} — ${revokedSentence(row)} ` +
        `\`${invite(row.subject.replace(/^email:/, ""))}\` invites them again.`,
    );
  }
}

/**
 * **One scope for the four row gestures** (roles phase 4): a canvas's rows
 * and a space's are the same rows one scope wider, so un-invite, keep out,
 * let back in and invite are one function over this, and `isocan share` and
 * `isocan share --space` cannot drift on what they say.
 */
interface ShareScope {
  /** What the rows are on, for the sentences: the canvas's title, or *the
   * space Design*. */
  what: string;
  grants(): Promise<Grant[]>;
  invite(subject: GrantSubject, rung?: Capability): Promise<GrantResponse>;
  bar(subject: GrantSubject): Promise<GrantResponse>;
  revoke(grantId: string, bar?: boolean): Promise<GrantResponse>;
}

function canvasScope(ctx: Ctx, canvas: Canvas): ShareScope {
  return {
    what: canvas.title,
    grants: async () => (await ctx.client.grants(canvas.id)).grants,
    invite: (subject, rung) => ctx.client.createGrant(canvas.id, subject, rung, ctx.actor.id),
    bar: (subject) => ctx.client.bar(canvas.id, subject, ctx.actor.id),
    revoke: (grantId, bar) => ctx.client.revokeGrant(canvas.id, grantId, ctx.actor.id, bar),
  };
}

function spaceScope(ctx: Ctx, space: Space): ShareScope {
  return {
    what: `the space ${space.name}`,
    grants: async () => (await ctx.client.spaceGrants(space.id)).grants,
    invite: (subject, rung) => ctx.client.createSpaceGrant(space.id, subject, rung, ctx.actor.id),
    bar: (subject) => ctx.client.barOnSpace(space.id, subject, ctx.actor.id),
    revoke: (grantId, bar) => ctx.client.revokeSpaceGrant(space.id, grantId, ctx.actor.id, bar),
  };
}

/** The count a space write reached, said beside its sweep. */
function reachedLine(answer: GrantResponse): string {
  return answer.reached === undefined
    ? ""
    : ` — reached ${answer.reached === 1 ? "1 canvas" : `${answer.reached} canvases`}`;
}

async function shareRows(
  ctx: Ctx,
  scope: ShareScope,
  who: string | undefined,
  opts: { as?: string; revoke?: string; bar?: string | boolean; unbar?: string },
  sweepAlso: (report: SweepReport | undefined) => void,
): Promise<void> {
      /**
       * **Un-invite, by the sentence rather than by the row id.**
       *
       * `--revoke jordan@acme.test` and not `--revoke gnt_7f3a`: a person who
       * wants somebody out knows their address, and knowing a grant id means
       * having first read a table to find it. The subject is spelled by the
       * same `grantSubjectOf` the invitation used, so the two halves of one
       * gesture cannot disagree about what was written.
       *
       * Refused loudly when no live row matches, rather than reported as a
       * success that did nothing — "Jordan is out" when Jordan is not out is
       * the worst possible answer here, and a mistyped address is the ordinary
       * way to get it.
       */
      /**
       * `--bar` is two flags in one spelling, and the shape of the value
       * says which: `--revoke <who> --bar` is the bare flag (true) riding on
       * the revoke, and `--bar <who>` alone names somebody to keep out
       * directly. `--revoke a --bar b` is two people in one gesture and is
       * refused rather than guessed at.
       */
      const barWith = opts.bar === true;
      const barWho = typeof opts.bar === "string" ? opts.bar : undefined;
      if (barWith && opts.revoke === undefined) {
        throw new Error("--bar alone wants an address to keep out: `--bar <email>`, or `--revoke <email> --bar`");
      }
      if (barWho !== undefined && opts.revoke !== undefined) {
        throw new Error("--revoke <who> --bar keeps out the person being revoked; to keep out somebody else, run `--bar <email>` on its own");
      }

      if (opts.revoke !== undefined) {
        const subject = await subjectOf(ctx, opts.revoke);
        const live = (await scope.grants()).find((g) => g.subject === subject);
        if (!live) {
          throw new Error(
            `nothing on ${scope.what} is granted to ${subject} — \`isocan share\` lists what is`,
          );
        }
        if (isBar(live)) {
          throw new Error(`${subject} is kept out of ${scope.what}, not invited — \`--unbar\` lets them back in`);
        }
        const answer = await scope.revoke(live.id, barWith);
        sweepAlso(answer.swept);
        if (!ctx.json) {
          if (answer.bar) {
            console.log(`revoked ${subject} on ${scope.what}, and kept out${reachedLine(answer)} — they are refused at the door until \`--unbar\``);
          } else {
            console.log(`revoked ${subject} on ${scope.what}${reachedLine(answer)}`);
            // The difference between withdrawing and barring, said where the
            // person can act on it (roles journey 3, step 3). From the home's
            // answer, not from this verb's copy of the rows. Since roles
            // phase 4 the answer can name the space, whose Share is the remedy.
            if (answer.stillAdmittedBy === "link") {
              console.log("they can still enter by the link; `--bar` to keep them out");
            } else if (answer.stillAdmittedBy === "space") {
              console.log("they can still enter by the space this canvas is in; `isocan share --space <name> --revoke` removes them from every canvas in it");
            }
          }
        }
      }

      /**
       * **Keep out, directly.** A bar is a row that says no, and it goes on
       * the desk whether or not the person was ever invited: somebody who
       * has only ever entered by the link is exactly who it is for. The home
       * refuses the link and the creator as subjects, with its own reasons.
       */
      if (barWho !== undefined) {
        const subject = normalizeSubject(grantSubjectOf(barWho));
        const answer = await scope.bar(subject);
        sweepAlso(answer.swept);
        if (!ctx.json) {
          console.log(
            `kept out ${subject} on ${scope.what} (${answer.grant.id})${reachedLine(answer)} — they are refused at the door ` +
              "whatever the link allows, until `--unbar`",
          );
        }
      }

      /**
       * **Let back in.** Revoking a bar is the ordinary DELETE; what they may
       * then do is whatever the link or an invitation gives them, which this
       * verb does not pretend to know. Refused loudly when nobody is kept
       * out under that address, for `--revoke`'s reason.
       */
      if (opts.unbar !== undefined) {
        const subject = normalizeSubject(grantSubjectOf(opts.unbar));
        const bar = (await scope.grants()).find((g) => g.subject === subject && isBar(g));
        if (!bar) {
          throw new Error(
            `nobody is kept out of ${scope.what} as ${subject} — \`isocan share\` lists who is`,
          );
        }
        const answer = await scope.revoke(bar.id);
        sweepAlso(answer.swept);
        if (!ctx.json) {
          console.log(`let ${subject} back in to ${scope.what}${reachedLine(answer)} — the link or an invitation now decides`);
        }
      }

      if (opts.as !== undefined && who === undefined) {
        throw new Error("--as says what an invitation admits to; name somebody to invite");
      }
      if (who !== undefined) {
        // The rung is checked for SHAPE here, because a typo is the caller's
        // to fix; whether the home knows the word is the home's answer
        // (`bad-grant` from a home older than the rung).
        const rung = opts.as?.toLowerCase();
        if (rung !== undefined && !isCapability(rung)) {
          throw new Error(`--as wants own, edit, read or view, got: ${opts.as}`);
        }
        // Straight to the home: it owns whether it can verify this subject, and
        // a client-side "not yet" would be a second copy of a policy that
        // changes with a home's configuration. A home that has borrowed an
        // attester grants it; one that has not refuses with `no-attester` and
        // says what to do instead. `group:<name>` is resolved here to the
        // group's id (roles phase 5), because the wire carries ids.
        const subject = await subjectOf(ctx, who);
        const answer = await scope.invite(subject, rung);
        sweepAlso(answer.swept);
        const { grant } = answer;
        const groupId = groupIdOf(grant.subject);
        if (!ctx.json) {
          console.log(
            `granted ${grant.subject} on ${scope.what} as ${capabilityWord.dialog[capabilityOf(grant)]} ` +
              `(${grant.id})${reachedLine(answer)} — ` +
              (groupId !== null
                ? "its members get in by proving an address in the group; who is in it is read at the door"
                : "they get in by proving that address; nothing was emailed from here"),
          );
        }
      }


}


/**
 * **`isocan share --space <name>`** (roles phase 4; journey 4): the space's
 * share. `--link` is **Every canvas in this space** — each canvas's link row
 * written or revoked at the home in a loop, and the count reached printed,
 * because the floor is not the ceiling and a space has no link row of its
 * own. Every other flag is `shareRows` over the space's rows, and each write
 * sweeps every canvas in the space.
 */
async function ownerCtx(ctx: Ctx, noun: "canvas" | "space" | "group" = "canvas"): Promise<Ctx> {
  const actor = await resolveOwnerActor(ctx.client, ctx.home, ctx.actor, noun);
  return actor.id === ctx.actor.id ? ctx : { ...ctx, actor };
}

async function shareSpace(
  ctx: Ctx,
  space: Space,
  who: string | undefined,
  opts: { link?: string; as?: string; revoke?: string; bar?: string | boolean; unbar?: string },
): Promise<void> {
  const mutating =
    opts.link !== undefined ||
    who !== undefined ||
    opts.revoke !== undefined ||
    opts.bar !== undefined ||
    opts.unbar !== undefined;
  const writeCtx = mutating ? await ownerCtx(ctx, "space") : ctx;
  let swept: SweepReport | undefined;
  const sweepAlso = (report: SweepReport | undefined): void => {
    if (!report) return;
    swept = swept
      ? { expelled: swept.expelled + report.expelled, rerooted: swept.rerooted + report.rerooted }
      : report;
  };
  if (opts.link !== undefined) {
    const want = opts.link.toLowerCase();
    const capability: Capability | "off" | null =
      want === "off" ? "off" : want === "on" ? "edit" : isCapability(want) && want !== "own" ? want : null;
    if (capability === null) {
      throw new Error(`--link wants on, off, edit, read or view, got: ${opts.link}`);
    }
    const answer = await writeCtx.client.setSpaceLink(space.id, capability, writeCtx.actor.id);
    sweepAlso(answer.swept);
    const reached = answer.reached === 1 ? "1 canvas" : `${answer.reached} canvases`;
    if (!ctx.json) {
      console.log(
        `link ${capability === "edit" ? "on" : capability} on every canvas in ${space.name} — reached ${reached}` +
          (answer.changed === answer.reached ? "" : ` (${answer.changed} changed; the rest already stood so)`) +
          "; each canvas's own link can be set again with `isocan share --link`",
      );
    }
  }
  await shareRows(writeCtx, spaceScope(writeCtx, space), who, opts, sweepAlso);

  const { grants, turnedOff = [] } = await ctx.client.spaceGrants(space.id);
  const names = await ctx.client.actorNames();
  const owner = actorNameIn(names, { id: space.createdBy, name: space.createdBy });
  if (ctx.json) {
    return printJson({
      space,
      owner: space.createdBy,
      grants,
      ...(turnedOff.length > 0 ? { turnedOff } : {}),
      ...(swept ? { swept } : {}),
    });
  }
  printKeyValues({
    space: `${space.name} (${space.id})`,
    owner,
    canvases: space.canvasIds.length === 1 ? "1 canvas" : `${space.canvasIds.length} canvases`,
    link: "a space has no link of its own — `--link` sets every canvas's",
  });
  if (swept) console.log(sweptLine(swept));
  const label = await groupLabels(ctx, [...grants, ...turnedOff]);
  printTable([
    { subject: owner, rung: "owner, made this", granted: space.at.slice(0, 10), by: "" },
    ...[...grants.filter((g) => !isBar(g)), ...grants.filter(isBar)].map((g) => ({
      subject: label(g.subject),
      rung: isBar(g) ? "kept out" : capabilityWord.dialog[capabilityOf(g)],
      granted: g.at.slice(0, 10),
      by: g.grantedBy,
    })),
  ]);
  printTurnedOff(turnedOff, label, (who) => `isocan share --space ${space.name} ${who}`);
}

/**
 * **A space by name, or by id** (roles design, "Names"): the wire carries
 * ids, and a name is unique among the spaces one person owns — not across
 * the home — so a name this badge sees twice (yours and one shared with you)
 * is refused with both ids rather than guessed at.
 */
async function resolveSpace(ctx: Ctx, ref: string): Promise<Space> {
  const { spaces } = await ctx.client.spaces();
  const byId = spaces.find((space) => space.id === ref);
  if (byId) return byId;
  const named = spaces.filter((space) => sameSpaceName(space.name, ref));
  if (named.length === 1) return named[0]!;
  if (named.length === 0) {
    throw new Error(
      `no space called ${ref} that you may see — \`isocan space list\` shows them, ` +
        `\`isocan space new ${ref}\` makes one`,
    );
  }
  throw new Error(
    `${named.length} spaces are called ${ref}: ` +
      named.map((space) => `${space.id} (made by ${space.createdBy})`).join(", ") +
      " — name the one you mean by id",
  );
}

// ---------- spaces (roles phase 4) ----------
//
// A space is a named set of canvases access is set on once. These are the
// verbs behind the canvas list's headings, **New space**, **Move to space…**
// and the heading's Share: the same routes, at the home. A space is a private
// thing until it is shared, so anybody with a name may make one.

const spaceCommand = program
  .command("space")
  .description("A named set of canvases access is set on once — make one, put canvases in it, share it with `isocan share --space`");

spaceCommand
  .command("new <name>")
  .description("Make a space. You own it; it holds nothing until `space add`")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "space");
      const { space } = await writeCtx.client.createSpace(name, writeCtx.actor.id);
      if (ctx.json) return printJson(space);
      console.log(
        `made the space ${space.name} (${space.id}) — \`isocan space add ${space.name} <canvas>…\` puts ` +
          "canvases in it, `isocan share --space " + space.name + "` shares it",
      );
    }),
  );

spaceCommand
  .command("ls")
  .alias("list")
  .description("The spaces you may see — the ones you made, and the ones a row admits you to")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { spaces } = await ctx.client.spaces();
      if (ctx.json) return printJson(spaces);
      if (spaces.length === 0) return console.log("no spaces yet — `isocan space new <name>` makes one");
      const names = await ctx.client.actorNames();
      printTable(
        [...spaces]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((space) => ({
            id: space.id,
            name: space.name,
            canvases: String(space.canvasIds.length),
            owner: actorNameIn(names, { id: space.createdBy, name: space.createdBy }),
            made: space.at.slice(0, 10),
          })),
      );
    }),
  );

spaceCommand
  .command("add <name> <canvas...>")
  .description("Put canvases in a space — each by id or title. A canvas is in at most one space")
  .action(
    run(async (name: string, refs: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "space");
      const space = await resolveSpace(ctx, name);
      const canvases = await ctx.client.listCanvases();
      for (const ref of refs) {
        const canvas = matchRef(canvases, ref);
        const answer = await writeCtx.client.addToSpace(space.id, canvas.id, writeCtx.actor.id);
        if (ctx.json) printJson(answer);
        else console.log(`${canvas.title} (${canvas.id}) is in ${space.name}${answer.reached === 0 ? " — it already was" : ""}`);
      }
    }),
  );

spaceCommand
  .command("remove <name> <canvas...>")
  .description("Take canvases out of a space — each keeps its own sharing, and the space's rows stop reaching it")
  .action(
    run(async (name: string, refs: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "space");
      const space = await resolveSpace(ctx, name);
      const canvases = await ctx.client.listCanvases();
      for (const ref of refs) {
        const canvas = matchRef(canvases, ref);
        const answer = await writeCtx.client.removeFromSpace(space.id, canvas.id, writeCtx.actor.id);
        if (ctx.json) printJson(answer);
        else if (answer.reached === 0) console.log(`${canvas.title} (${canvas.id}) was not in ${space.name}`);
        else console.log(`${canvas.title} (${canvas.id}) is out of ${space.name} — ${sweptLine(answer.swept)}`);
      }
    }),
  );

spaceCommand
  .command("rm <name>")
  .alias("delete")
  .description("Delete a space — every canvas stays, with its own sharing; the space's rows stop reaching them")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "space");
      const space = await resolveSpace(ctx, name);
      const answer = await writeCtx.client.deleteSpace(space.id, writeCtx.actor.id);
      if (ctx.json) return printJson(answer);
      const reached = answer.reached === 1 ? "1 canvas" : `${answer.reached} canvases`;
      console.log(`deleted the space ${space.name} (${space.id}) — ${reached} kept, each with its own sharing; ${sweptLine(answer.swept)}`);
    }),
  );

// ---------- groups (roles phase 5) ----------
//
// A group is a named set of people access is given to once. These are the
// verbs behind the canvas list's **Groups…** panel and the Share dialog's
// group picker: the same routes, at the home. Membership is read at the door,
// so `group add` and `group remove` reach every canvas the group's rows reach.

/**
 * **A group by name, or by id** (roles design, "Names"): a name is unique
 * among the groups one person owns, and `isocan group list` is the owner's
 * list, so a name seen twice can only be two of your own — which the home
 * refuses at creation. Still refused with both ids rather than guessed at,
 * for `resolveSpace`'s reason.
 */
async function resolveGroup(ctx: Ctx, ref: string): Promise<GroupView> {
  const { groups } = await ctx.client.groups();
  const byId = groups.find((group) => group.id === ref);
  if (byId) return byId;
  const named = groups.filter((group) => sameGroupName(group.name, ref));
  if (named.length === 1) return named[0]!;
  if (named.length === 0) {
    throw new Error(
      `no group called ${ref} that you own — \`isocan group list\` shows them, ` +
        `\`isocan group new ${ref}\` makes one`,
    );
  }
  throw new Error(
    `${named.length} groups are called ${ref}: ` +
      named.map((group) => group.id).join(", ") +
      " — name the one you mean by id",
  );
}

/**
 * What somebody typed, as the subject the home is sent: an address or a
 * repo through `grantSubjectOf`, and `group:<name>` resolved through the
 * owner's list to `group:<id>` (roles phase 5). A `group:ppl_…` typed by id
 * passes through `resolveGroup`'s id branch unchanged.
 */
async function subjectOf(ctx: Ctx, who: string): Promise<GrantSubject> {
  const ref = groupIdOf(who.trim());
  if (ref !== null) return groupSubject((await resolveGroup(ctx, ref)).id);
  return normalizeSubject(grantSubjectOf(who));
}

/**
 * How a group row prints in a share table: `group <name> (<size>)`, from
 * `GET /api/groups/:id`, which answers name and size to anybody a row lets
 * see the group. One read per distinct group; a group the home will not
 * show — deleted, or the badge may not see it — prints as its subject.
 */
async function groupLabels(ctx: Ctx, grants: readonly Grant[]): Promise<(subject: string) => string> {
  const labels = new Map<string, string>();
  for (const grant of grants) {
    const groupId = groupIdOf(grant.subject);
    if (groupId === null || labels.has(grant.subject)) continue;
    try {
      const { group } = await ctx.client.group(groupId);
      labels.set(grant.subject, `group ${group.name} (${group.size})`);
    } catch {
      labels.set(grant.subject, grant.subject);
    }
  }
  return (subject) => labels.get(subject) ?? subject;
}

const groupCommand = program
  .command("group")
  .description("A named set of people access is given to once — make one, put addresses in it, share it with `isocan share group:<name>`");

groupCommand
  .command("new <name>")
  .description("Make a group. You own it and see its members; it holds nobody until `group add`")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "group");
      const { group } = await writeCtx.client.createGroup(name, writeCtx.actor.id);
      if (ctx.json) return printJson(group);
      console.log(
        `made the group ${group.name} (${group.id}) — \`isocan group add ${group.name} <address>…\` puts ` +
          "people in it, `isocan share group:" + group.name + "` shares a canvas with it",
      );
    }),
  );

groupCommand
  .command("ls")
  .alias("list")
  .description("The groups you made, with who is in each")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { groups } = await ctx.client.groups();
      if (ctx.json) return printJson(groups);
      if (groups.length === 0) return console.log("no groups yet — `isocan group new <name>` makes one");
      printTable(
        [...groups]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((group) => ({
            id: group.id,
            name: group.name,
            members: String(group.size),
            who: (group.members ?? []).map((member) => member.replace(/^email:/, "")).join(", "),
            made: group.at.slice(0, 10),
          })),
      );
    }),
  );

groupCommand
  .command("add <name> <address...>")
  .description("Put people in a group, by address — reaches every canvas the group is shared with")
  .action(
    run(async (name: string, addresses: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "group");
      const group = await resolveGroup(ctx, name);
      for (const address of addresses) {
        // Spelled as the home stores it, so the line names the row written.
        const member = normalizeSubject(grantSubjectOf(address));
        const answer = await writeCtx.client.addGroupMember(group.id, member, writeCtx.actor.id);
        if (ctx.json) printJson(answer);
        else if (answer.reached === 0 && answer.group.size === group.size) {
          console.log(`${member} was already in ${group.name}`);
        } else {
          console.log(
            `${member} is in ${group.name} (${answer.group.size})` +
              (answer.reached ? ` — reached ${answer.reached === 1 ? "1 canvas" : `${answer.reached} canvases`}; ${sweptLine(answer.swept!)}` : ""),
          );
        }
        group.size = answer.group.size;
      }
    }),
  );

groupCommand
  .command("remove <name> <address...>")
  .description("Take people out of a group — EXPELS them from every canvas the group's rows reach, unless another row still covers them")
  .action(
    run(async (name: string, addresses: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "group");
      const group = await resolveGroup(ctx, name);
      for (const address of addresses) {
        const member = normalizeSubject(grantSubjectOf(address));
        const answer = await writeCtx.client.removeGroupMember(group.id, member, writeCtx.actor.id);
        if (ctx.json) printJson(answer);
        else if (answer.reached === 0 && answer.group.size === group.size) {
          console.log(`${member} was not in ${group.name}`);
        } else {
          console.log(
            `${member} is out of ${group.name} (${answer.group.size})` +
              (answer.reached ? ` — reached ${answer.reached === 1 ? "1 canvas" : `${answer.reached} canvases`}; ${sweptLine(answer.swept!)}` : ""),
          );
        }
        group.size = answer.group.size;
      }
    }),
  );

groupCommand
  .command("rm <name>")
  .alias("delete")
  .description("Delete a group — its rows stop admitting anybody; the sweep puts its members out")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const writeCtx = await ownerCtx(ctx, "group");
      const group = await resolveGroup(ctx, name);
      const answer = await writeCtx.client.deleteGroup(group.id, writeCtx.actor.id);
      if (ctx.json) return printJson(answer);
      const reached = answer.reached === 1 ? "1 canvas" : `${answer.reached ?? 0} canvases`;
      console.log(`deleted the group ${group.name} (${group.id}) — reached ${reached}; ${sweptLine(answer.swept ?? { expelled: 0, rerooted: 0 })}`);
    }),
  );

/** The link's status line, per rung. `own` on a link is not offered by this
 * verb, but a home may hold one, and the line has to say something true. */
function linkLine(capability: Capability, at: string): string {
  const since = `(granted ${at.slice(0, 10)})`;
  switch (capability) {
    case "view":
      return `view-only — anyone with the address can look at the deck, and change nothing ${since}`;
    case "read":
      return `read-only — anyone with the address can see the canvas, and change nothing ${since}`;
    case "own":
      return `on, as owner — anyone with the address can enter and share it on ${since}`;
    case "edit":
      return `on — anyone with the address can enter ${since}`;
  }
}

/**
 * **`isocan pass` — the escalation credential, minted from a terminal.**
 *
 * The journey is explicit that Scene 5's dialog is not the only way to get
 * one: *"any admitted session can mint the same pass from the CLI — how Priya
 * would enroll her own second machine."* Isomorphism is a house rule here, not
 * a courtesy, and this is the verb half of the button stage 3 builds. Neither
 * surface spells the command: `setupCommand` in `@isocan/core` does, so the
 * string the dialog shows and the string this prints agree by construction
 * rather than by two people remembering the same thing.
 *
 * **It is named after the thing it makes.** Every other name considered read
 * as the wrong gesture: `isocan enroll` and `isocan escalate` are imperatives
 * about a machine, and the machine they name is the one being enrolled — which
 * is the machine running `setup`, not this one. `isocan invite` is `isocan
 * share`, which already exists and is a different act. "Pass" is the word the
 * design, the journey, the refusal codes and the desk all already use.
 *
 * **What it prints is the whole command, never a bare token**, for one reason:
 * a person holding a bare token has to be told what to do with it, and being
 * told what to do with a credential is how credentials end up in the wrong
 * place. A line that begins `npx` is a line you paste into a terminal.
 *
 * **Share versus pass — the distinction to keep straight.** `isocan share`
 * hands a PERSON an address; they arrive thin, in a browser, and the door
 * decides. `isocan pass` hands a MACHINE a credential; it arrives thick,
 * admitted whatever the link grant says, and — by default — being you. The
 * first is an invitation and the second is a key, so the second is
 * short-lived, single-use, and not something to post anywhere.
 */
program
  .command("pass")
  .description(
    "Mint a short-lived, single-use pass: the one command that puts another machine of yours on this canvas",
  )
  .option(
    "--admit-only",
    "admit the machine but hand over no identity — it names itself when it arrives",
  )
  .option(
    "--agent <name>",
    "mint for an agent this machine answers for, not for you — whoever redeems it answers for that agent",
  )
  .action(
    run(async (opts: { admitOnly?: boolean; agent?: string }, cmd: Command) => {
      if (opts.admitOnly && opts.agent !== undefined) {
        throw new Error(
          "`--admit-only` hands over no identity and `--agent` hands over an agent's — say one of them",
        );
      }
      const ctx = await ctxOf(cmd);
      const canvas = await resolveCanvas(ctx);
      // The one origin again, and per canvas: a pass is minted at the home
      // that holds this canvas and redeemed there, so the address it rides on
      // is that home's — not this machine's next one, which is all a birth
      // default ever knows.
      const origin = (await ctx.homeOf(canvas.id)) ?? ctx.client.base;
      if (opts.agent !== undefined) return passForAgent(ctx, canvas, origin, opts.agent);
      /**
       * **Two real shapes, and the default endows.**
       *
       * With a claim, the machine that redeems it arrives BEING you — Scene
       * 5's "the CLI arrives knowing who it speaks for", and the only honest
       * way to be the same person on a second surface, since self-claiming a
       * worn name is either refused or impersonation. That is the case this
       * verb exists for ("how Priya would enroll her own second machine"), so
       * it is what you get by typing nothing.
       *
       * `--admit-only` is not a stub. It is Scene 6's shape — Sonia claims her
       * OWN actor, never Inna's — and day-one `isocan open` before the human
       * has an actor to resume at all. The design says the claim slot is
       * optional and means it; a pass that always dragged an identity along
       * would make "let this machine in" impossible to say.
       *
       * The home refuses a claim this badge does not hold (`not-your-actor`,
       * mechanism 5's own check rather than a second spelling of it), so
       * "endow somebody else" is not reachable from here by construction.
       */
      const actor = opts.admitOnly ? null : ctx.actor;
      const { pass, token } = await ctx.client.mintPass(canvas.id, actor?.id);
      const command = setupCommand(origin, canvas.id, token);
      const minutes = Math.round(PASS_TTL_MS / 60_000);

      if (ctx.json) {
        return printJson({
          command,
          // The pass-bearing address, for a caller building its own line. The
          // clean address is `isocan share`'s, and that is the one to hand a
          // person — this one is a credential.
          address: canvasUrlWithPass(origin, canvas.id, token),
          canvas: canvasUrl(origin, canvas.id),
          expiresAt: pass.expiresAt,
          ...(actor ? { actor } : {}),
        });
      }
      printKeyValues({
        canvas: `${canvas.title} (${canvasUrl(origin, canvas.id)})`,
        identity: actor
          ? `${actor.name} (${actor.id}) — the machine that redeems this arrives as them`
          : "none — the machine that redeems this is admitted and names itself",
        expires: `in ${minutes} minutes (${pass.expiresAt})`,
      });
      console.log(`\nPaste this into a terminal on the other machine, in an empty directory:\n`);
      console.log(`  ${command}\n`);
      console.log(
        `That line is a credential — it works once, and only for the next ${minutes} minutes.\n` +
          "Do not post it on a thread and do not commit it. To invite a PERSON, hand them the\n" +
          "address from `isocan share` instead; they arrive in a browser with nothing installed.",
      );
    }),
  );

/**
 * **`isocan pass --agent <name>` — handing an agent's answering to another
 * host.**
 *
 * An agent this machine enrolled is claimed on this machine's badge, under
 * the key `mintAndEnrol` derives — which is the whole of what "this machine
 * answers for it" means at the desk. A pass minted for that actor carries the
 * claim to whoever redeems it: a hosted rc arrives BEING the agent, and
 * once it takes up the
 * agent's cursor this machine's `isocan rc` says *"another park adopted …'s
 * cursor — standing down for it"* and keeps answering for everyone else.
 *
 * **Nothing new at the desk.** `mintPass(canvasId, actorId)` is already
 * allowed for exactly an actor the minting badge holds, and refused with
 * `not-your-actor` otherwise — mechanism 5's sentence, spoken by the home, so
 * this verb does not pre-check the claim and cannot say it differently. What
 * it adds is the name → actor step on the canvas's roster, and the words.
 *
 * **It prints the address, not the `setup` command.** The line is for a host
 * that takes a pass at a prompt; `isocan setup` with it would make a
 * machine's person the agent, which is not what handing an agent over means.
 */
async function passForAgent(ctx: Ctx, canvas: Canvas, origin: string, name: string): Promise<void> {
  const snapshot = await ctx.client.snapshot(canvas.id);
  const agents = Object.values(snapshot.canvas.agents ?? {});
  const record = agents.find(
    (a) => a.actor.id === name || a.actor.name.toLowerCase() === name.toLowerCase(),
  );
  if (!record) {
    const standing = agents.map((a) => a.actor.name);
    throw new Error(
      `no standing agent "${name}" on "${canvas.title}"` +
        (standing.length > 0 ? ` — standing here: ${standing.join(", ")}` : " — nobody is enrolled here"),
    );
  }
  const agent = record.actor;
  let minted: MintPassResponse;
  try {
    minted = await ctx.client.mintPass(canvas.id, agent.id);
  } catch (err) {
    // The desk's own sentence goes out as it came; the line after it is the
    // one thing the home cannot know — which machine to run this on.
    if (err instanceof ApiError && err.code === "not-your-actor") {
      console.error(`error: ${err.message}`);
      console.error(
        `${agent.name} is not answered by this machine — \`--agent\` mints only for an agent ` +
          "this machine's badge holds; run it on the machine whose `isocan rc` enrolled them.",
      );
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  const { pass, token } = minted;
  const address = canvasUrlWithPass(origin, canvas.id, token);
  const minutes = Math.round(PASS_TTL_MS / 60_000);
  if (ctx.json) {
    return printJson({
      address,
      canvas: canvasUrl(origin, canvas.id),
      expiresAt: pass.expiresAt,
      actor: agent,
      agent: true,
    });
  }
  printKeyValues({
    canvas: `${canvas.title} (${canvasUrl(origin, canvas.id)})`,
    identity: `${agent.name} (${agent.id}) — an agent: whoever redeems this arrives as ${agent.name}, not as you`,
    expires: `in ${minutes} minutes (${pass.expiresAt})`,
  });
  console.log(`\nPaste this where ${agent.name}'s new host asks for a pass:\n`);
  console.log(`  ${address}\n`);
  console.log(
    `Whoever redeems it answers for ${agent.name} from then on; once it takes up ${agent.name}'s cursor,\n` +
      `this machine's \`isocan rc\` stands down for ${agent.name} and keeps answering for everyone else.\n` +
      `That address is a credential — it works once, and only for the next ${minutes} minutes.\n` +
      "Do not post it on a thread and do not commit it.",
  );
}

/**
 * **`isocan embed` — the address to paste into somebody else's window**
 * (#220, phase 1).
 *
 * A canvas opened in an agent manager's pane — Antigravity, an IDE webview, a
 * browser tab beside a conversation — arrives as a cross-site frame, and a
 * cross-site frame is a stranger. It cannot ride the badge cookie this
 * machine's browser holds, because that cookie lives in a jar keyed on the
 * TOP-LEVEL site and the top-level site is the manager's, not ours. So the
 * pane needs to be handed an identity on its first load, and a pass is
 * exactly the credential for that: short-lived, single-use, and endowing.
 *
 * **Three verbs, three acts, and the difference is who arrives.** `share`
 * hands a PERSON an address and the door decides. `pass` hands a MACHINE a
 * credential and prints a terminal line, because a machine is enrolled by
 * somebody typing. `embed` hands a WINDOW a URL, because a window is not
 * enrolled at all — it is opened, once, by being pasted into a pane. Same
 * credential underneath `pass`, different thing to do with it, and the output
 * differs accordingly: a URL, not a command, because a `npx` line pasted into
 * an address bar does nothing and a URL pasted into a terminal does worse.
 *
 * **It works once, and after that the pane keeps itself.** The redemption
 * mints a badge in the frame's own partitioned jar (`badgeCookie`), so a
 * reload is free and the pane's badge is isolated from this browser's — which
 * is the right posture for a credential handed to a window somebody else
 * owns. The exception is a local daemon over plain HTTP, where `Partitioned`
 * cannot be set at all: there the pane is admitted for the session it was
 * given and a reload starts over. That is the limit `badgeCookie` records,
 * and it is why this prints the expiry rather than pretending it is a
 * permalink.
 */
program
  .command("embed")
  .description(
    "Print the address to paste into an agent manager's pane or an IDE panel — the canvas, with an identity for the window",
  )
  .option(
    "--admit-only",
    "let the window in but hand it no identity — whoever opens it names themselves",
  )
  .option(
    "--chat",
    "keep the canvas's own Chat dock in the embedded frame (by default it is hidden so the host pane's chat owns the conversation)",
  )
  .action(
    run(async (opts: { admitOnly?: boolean; chat?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      // `--canvas` is how every verb here says which one; a positional would
      // be a second spelling of a question already answered.
      const canvas = await resolveCanvas(ctx);
      // A pass is minted at the home that holds the canvas and redeemed
      // there, so the address rides that home's origin — the same one-origin
      // rule `pass` follows, for the same reason.
      const origin = (await ctx.homeOf(canvas.id)) ?? ctx.client.base;
      const actor = opts.admitOnly ? null : ctx.actor;
      const { pass, token } = await ctx.client.mintPass(canvas.id, actor?.id);
      const address = embedCanvasUrl(origin, canvas.id, token, { chat: opts.chat });
      const minutes = Math.round(PASS_TTL_MS / 60_000);

      if (ctx.json) {
        return printJson({
          address,
          // The clean one too: a pane that has already been admitted once
          // should be pointed at this, never at a spent credential.
          canvas: splitPassFragment(address).address,
          expiresAt: pass.expiresAt,
          ...(actor ? { actor } : {}),
        });
      }
      printKeyValues({
        canvas: `${canvas.title} (${canvasUrl(origin, canvas.id)})`,
        identity: actor
          ? `${actor.name} (${actor.id}) — the window opens as them`
          : "none — whoever opens the window names themselves",
        expires: `in ${minutes} minutes (${pass.expiresAt})`,
      });
      console.log(`\nPaste this into the pane:\n`);
      console.log(`  ${address}\n`);
      console.log(
        `That address is a credential — it admits the window once, within ${minutes} minutes.\n` +
          "After it opens, the pane holds its own badge and the plain canvas address above is\n" +
          "the one to keep. To invite a PERSON, use `isocan share`; to enroll a MACHINE, `isocan pass`.",
      );
    }),
  );

/**
 * **`isocan badges` — your own surfaces, and ending one.**
 *
 * The verb half of kill-a-badge (identity desk, mechanism 1), and the agent's
 * hands for the gesture the design describes as *"the stolen-laptop case"*.
 * It is here rather than only in a browser for the reason every verb in this
 * file is here: a canvas for people AND agents, and an agent that cannot see
 * which machines carry its identity cannot end one.
 *
 * **A surface is a badge that shares an identity with yours** — a badge
 * holding a claim on an actor your badge also claims. That is the whole rule,
 * and it is what makes the listing small and the gesture safe: a stranger has
 * no claim in common with you, so nobody can use this to expel anybody.
 *
 * **It asks the HOME**, and that is the point rather than a detail. A laptop
 * holds two badges — one at its own daemon, one at the home — and the local
 * one is not a boundary against somebody sitting at that keyboard. What
 * actually stops a stolen machine is that its badge AT THE HOME is ended: its
 * ops are refused and replication goes stale. So this verb shows the home's
 * list, and `--kill` ends a badge there.
 *
 * **Which home, on a machine with several?** A badge is not about one canvas,
 * so there is no canvas to read the answer off, and phase 10.3 left that as a
 * named seam rather than a solved problem: the daemon asks the birth default
 * when there is one, else the single home it dials, else nothing
 * (`HomeLinks.homeScoped`). On the two rigs anybody has — a pure home and a
 * machine with one home — that is exactly what it always did. On a mixed rig
 * it means this verb reports one home's surfaces and not the other's, which
 * is a narrow answer rather than a wrong one, and the fix when a scene forces
 * it is for the question to name its home.
 *
 * `--kill` rather than a second command, following `share --link off`: the
 * destructive act names its target explicitly, so no invocation of the bare
 * verb can ever end anything. And killing your OWN row is allowed and warned
 * about — signing this surface out is a real thing to want, and doing it by
 * accident is not.
 */
program
  .command("badges")
  .description("Every surface that carries your identity — and end one that should not")
  .option("--kill <badgeId>", "end that surface's recognition: it can no longer speak as you")
  .action(
    run(async (opts: { kill?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.kill !== undefined) {
        const { killed, swept, reached } = await ctx.client.killBadge(opts.kill);
        if (ctx.json) return printJson({ killed, swept, ...(reached ? { reached } : {}) });
        printKeyValues({
          ended: `${killed.badgeId} (${surfaceKind(killed)})`,
          identity:
            killed.actors.map((a) => a.name || a.id).join(", ") ||
            "none — it spoke as nobody",
          canvases: `${killed.canvases} — ${sweptLine(swept)}`,
          // What the end reached at the moment it happened (operator phase 4):
          // the counts a person can check, not "it has been handled". Absent
          // from a home older than this CLI, and then not printed as zero.
          ...(reached
            ? {
                "tabs and daemons closed": `${reached.sockets} here`,
                "waits ended": String(reached.waits),
              }
            : {}),
        });
        console.log(
          "\nThat holder is not recognised here any more. It composes with the link:\n" +
            "if it knocks again it gets a NEW badge with none of these claims, and the\n" +
            "grant decides whether that stranger is let back in — `isocan share --link off`.",
        );
        return;
      }
      const { badges } = await ctx.client.badges();
      if (ctx.json) return printJson({ badges });
      const now = new Date().toISOString();
      printTable(
        badges.map((badge) => ({
          badge: badge.badgeId,
          what: surfaceKind(badge),
          identity: badge.actors.map((a) => a.name || a.id).join(", ") || "—",
          // What this surface has PROVED (phase 9 stage 2). An agent has no
          // inbox and cannot sign in — but "which of my surfaces has proved
          // what" is exactly the kind of fact it must not need a person to
          // read out to it, and it is the answer to why a machine gets into a
          // canvas that was shared with one address by name.
          proved: badge.attested?.map((a) => a.replace(/^email:/, "")).join(", ") || "—",
          canvases: String(badge.canvases),
          seen: badge.self ? "now (this one)" : `${elapsedLabel(badge.lastSeen, now)} ago`,
        })),
      );
      console.log(
        "\n`isocan badges --kill <badge>` ends one. The row marked (this one) is the surface\n" +
          "you are typing at, so ending it signs this machine out.",
      );
    }),
  );

// ---------- the operator: `registerOperator`, in operator.ts ----------
registerOperator(program, ctxOf);
registerHouseCommand(program, ctxOf);

/** A browser tab or a machine, in one word. The carrier IS the answer — a
 * cookie badge is a browser by construction, because nothing else has a
 * cookie jar at the home's origin. */
function surfaceKind(badge: BadgeSummary): string {
  return badge.kind === "cookie" ? "browser" : "machine";
}

// ---------- clone: a repo, and the canvas it was committed with ----------

/**
 * **Clone a repo and land on the canvas it was committed with.**
 *
 * `.isocan/project.json` has been committable since #60 precisely so that "a
 * clone arrives already knowing WHICH canvas this directory is". This is the
 * verb that spends that: one command instead of clone, cd, setup.
 *
 * **It clones and readies. It does not install dependencies and does not run
 * anything from the repo.** `clone` borrows git's verb, and `git clone` has
 * never meant "and then execute what you fetched". The distinction earns its
 * keep here rather than being pedantry: the whole input is a URL somebody sent
 * you, and `npm install` runs the cloned repo's own `prepare` and
 * `postinstall`. A command that turns a link into arbitrary code execution
 * should be one you typed on purpose, so the next two lines are PRINTED and
 * not run.
 *
 * **And it creates no canvas**, for the reason `setup` creates none: a
 * `project.create` is stamped with whoever typed the command, which at this
 * moment is quite possibly an agent acting for a person who has not said their
 * name yet. The marker names the canvas; the first thing anybody ADDS
 * materializes it under that id (`resolveCanvas`'s `create` path). So this
 * reports what the clone is bound to and gets out of the way.
 */
program
  .command("clone <repo> [dir]")
  .description(
    "Clone a repo and ready it for canvas work — the canvas its .isocan marker names, " +
      "or a fresh one. Installs nothing from the repo",
  )
  .option("--force", "refresh the skill even if the cloned repo already has one")
  .action(
    run(
      async (
        repo: string,
        dir: string | undefined,
        opts: { force?: boolean },
        cmd: Command,
      ) => {
        const globals = cmd.optsWithGlobals() as { json?: boolean };
        const remote = gitRemote(repo);
        const target = path.resolve(dir ?? defaultCloneDir(remote));
        if (await exists(target)) {
          throw new Error(
            `${target} already exists — \`isocan setup ${dir ?? defaultCloneDir(remote)}\` ` +
              "readies a directory you already have.",
          );
        }

        // Inherited stdio: git's progress is the only thing to look at while
        // this runs, and swallowing it to re-print a summary would be slower
        // AND less informative. A failure is git's message, not ours — it
        // knows far more about why a clone did not work than we could say.
        const cloned = spawnSync("git", ["clone", remote, target], { stdio: "inherit" });
        if (cloned.error) throw cloned.error;
        if (cloned.status !== 0) {
          throw new Error(`git clone failed (exit ${cloned.status}) — nothing was set up`);
        }

        const report: Record<string, string> = { repo: remote, directory: target };

        const skill = await installSkill(target, opts.force ?? false);
        report.skill =
          skill.state === "differs"
            ? `${path.relative(target, skill.path)} — differs from this build's copy; --force to refresh`
            : `${path.relative(target, skill.path)} (${skill.state})`;

        // The daemon has to be up for the next command to mean anything, and
        // whoever typed `isocan clone` has this build on their PATH by
        // definition — so unlike `setup` there is no CLI to install here.
        const home = paths.isocanHome();
        const port = daemonPort(cmd);
        const { base, direct } = await baseForCwd(home, port);
        const client = new DaemonClient(base, home);
        try {
          // A direct machine has nothing to ensure — the home is already up or
          // this clone has bigger problems, and `report.app` says which.
          if (!direct) await client.ensureDaemon();
          report.app = direct && !(await client.awaitHealth(5_000)) ? `${base} — not answering` : client.base;
        } catch (err) {
          report.app = `not running — \`isocan serve\` (${(err as Error).message})`;
        }

        // What the repo says this directory is. Read, never written: see the
        // doc above for why nothing is created here.
        const binding = await findBinding(target, home);
        if (!binding) {
          report.canvas =
            "none committed in this repo — `isocan use <canvas>` binds it to one, " +
            "or your agent's `isocan identity --session` makes one named after the directory";
        } else {
          const canvases = await client.listCanvases().catch(() => []);
          const here = canvases.find((p) => p.id === binding.canvasId);
          report.canvas = here
            ? `${here.title} (${binding.canvasId}) — already on this machine`
            : `${binding.title ?? "untitled"} (${binding.canvasId}) — not on this machine yet;` +
              " the first thing anyone adds materializes it under that id";
          if (binding.home) report.home = binding.home;
        }

        if (globals.json) return printJson(report);
        printKeyValues(report);
        // The two lines this deliberately did NOT run, if the repo looks like
        // it wants them. Printed, so the decision to execute the repo's code
        // stays the reader's.
        const node = await exists(path.join(target, "package.json"));
        const rel = path.relative(process.cwd(), target) || ".";
        console.log(
          `\ncd ${rel}` +
            (node ? "\nnpm install        # not run for you: it executes the repo's own scripts" : "") +
            "\n\nTell your agent to use the isocan-collab skill (or to run `isocan --agent-help`," +
            "\nwhich is the same instructions, shipped with this build).",
        );
      },
    ),
  );

// ---------- setup: one command, from any directory ----------

/** The skill this build ships, in the same relative place in a checkout and
 * in an `npm i -g github:…` install. */
const SKILL_NAME = "isocan-collab";
const skillSource = () => packagePath(".agents/skills", SKILL_NAME);
async function exists(target: string): Promise<boolean> {
  return fs.stat(target).then(() => true, () => false);
}

/**
 * Put the skill where agents look. `.agents/skills/<name>/` is the convention
 * pi, agy, Codex, Cursor, Gemini CLI and OpenCode discover on their own;
 * Claude Code reads the same directory through a relative symlink. One copy
 * per directory, several doorways to it — the arrangement this repo uses on
 * itself.
 */
async function installSkill(
  dir: string,
  force: boolean,
): Promise<{ path: string; state: "installed" | "refreshed" | "current" | "differs" }> {
  const source = skillSource();
  const dest = path.join(dir, ".agents", "skills", SKILL_NAME);
  const already = await exists(dest);
  let state: "installed" | "refreshed" | "current" | "differs" = "installed";
  if (already && !force) {
    const [theirs, ours] = await Promise.all([
      fs.readFile(path.join(dest, "SKILL.md"), "utf8").catch(() => ""),
      fs.readFile(path.join(source, "SKILL.md"), "utf8"),
    ]);
    state = theirs === ours ? "current" : "differs";
  } else {
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.rm(dest, { recursive: true, force: true });
    await fs.cp(source, dest, { recursive: true });
    state = already ? "refreshed" : "installed";
  }

  // The Claude Code doorway: a relative symlink, so it survives being moved
  // or cloned. Never overwrite a real directory someone put there.
  const doorway = path.join(dir, ".claude", "skills", SKILL_NAME);
  const link = await fs.lstat(doorway).catch(() => null);
  if (!link) {
    await fs.mkdir(path.dirname(doorway), { recursive: true });
    await fs
      .symlink(path.join("..", "..", ".agents", "skills", SKILL_NAME), doorway)
      .catch(() => {}); // Windows without developer mode: the .agents copy stands
  }
  return { path: dest, state };
}

/** Is this build a git checkout of isocan itself, rather than an install? */
async function runningFromCheckout(): Promise<boolean> {
  return exists(packagePath(".git"));
}

/**
 * **Which address a fresh machine gets pointed at, and whether it gets one at
 * all** — phase 14's default, and the two ways it is turned off.
 *
 * `ISOCAN_DEFAULT_HOME` set to an address REPLACES the shipped one; set to
 * empty it means "this build points fresh machines nowhere". It is not a
 * testing hatch bolted on: an innkeeper running isocan for their own
 * organisation ships the same CLI and wants their own home to be the default,
 * and the standing lesson applies — when a capability looks like it must be
 * compiled in, check whether what actually varies is an input the code already
 * needs. It grants no authority `ISOCAN_HOME_URL` does not already grant, and
 * far less: this one is consulted once, on a machine that has never held a
 * canvas, where that one wins over everything on every boot.
 *
 * **Unset in a checkout means no default**, which is the guard that matters
 * day to day. A checkout is a developer's machine — this repo's own
 * `npm run dev`, and every daemon the suite spawns — and pointing those at
 * production would be this project accidentally dogfooding the home strangers
 * are on. An EXPLICIT value still wins there, because somebody who exports it
 * in a checkout means it, and that is how the suite proves this flip works at
 * all (`setup-npx.test.ts`).
 */
async function defaultHomeUrl(): Promise<string | null> {
  const raw = process.env.ISOCAN_DEFAULT_HOME?.trim();
  return raw ? raw : null;
}

/**
 * **Has this machine ever held a canvas?** — the second half of who phase 14's
 * default may be written for.
 *
 * Asked of the DISK and not of the daemon, deliberately: `GET /api/projects`
 * is behind the door, and knocking on the door is what mints and stores a
 * badge. A plain `isocan setup` on a fresh machine must stay the command that
 * touches nothing — it creates no canvas, names nobody, and writes no
 * `identity.json` — and `setup.test.ts` asserts exactly that. Reading a
 * directory costs none of it.
 *
 * **Why "never held one" and not "has no birth default".** Somebody who has
 * been working locally for months also has no birth default, and silently
 * sending their next canvas to a hosted home would be the upgrade-day
 * behaviour change `DEFAULT_HOME_URL` refuses to ship at the resolver. Their
 * machine keeps birthing locally until they say otherwise, and `isocan home
 * https://isocan.io` is the whole of saying so.
 *
 * A missing directory is the fresh case and answers true; anything unreadable
 * answers false, which is the conservative direction — the cost of being
 * wrong here is a canvas born in the wrong place.
 */
async function neverHeldACanvas(isocanHome: string): Promise<boolean> {
  try {
    return (await fs.readdir(paths.canvasesDir(isocanHome))).length === 0;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "ENOENT";
  }
}

/** This copy's package root — the thing a daemon's `root` is compared against. */
const myRoot = () => packageRoot();

/**
 * **Is this argument a directory, or the address of a canvas to join?**
 *
 * `isocan setup [dir]` has meant "ready this directory" since #42, and Scene 5
 * gives the same word a second object: `setup isocan.io/p/7f3a…#<pass>`. An
 * argument that is *sometimes* a path and *sometimes* a URL is the kind of
 * thing that reads as obvious for a month and then bites, so the rule is
 * written down here rather than inferred at the call site, and it is decided
 * by the SHAPE of the string — never by what happens to exist on disk. A
 * disambiguation that asked the filesystem would mean `setup ./isocan.io` did
 * different things on two machines.
 *
 * In order, and the order is the whole rule:
 *
 * 1. **Anything that starts like a path is a path.** `.`, `..`, `/`, `~`, and
 *    a Windows drive letter. This is first so that a directory can always be
 *    named unambiguously — `setup ./whatever` is a directory even if somebody
 *    creates one called `isocan.io`.
 * 2. **Anything `parseCanvasAddress` accepts is an address**, pass and all.
 *    That is the same parser `@isocan/core` uses to spell the address in the
 *    first place, so "what setup accepts" and "what the dialog produces"
 *    cannot drift.
 * 3. **Anything that is trying to be an address is refused as one.** A scheme,
 *    or a first segment shaped like a hostname (a dot or a port, or
 *    `localhost`), means the person pasted an address — and a near-miss must
 *    say so, not go looking for a directory named `isocan.io/7f3a`. Phase 7's
 *    finding is that this system's default answer to a wrong address is a
 *    cheerful one; this is the same class of mistake at the one gesture where
 *    the person typing is a stranger who was thin thirty seconds ago.
 * 4. **Everything else is a directory**, exactly as before.
 *
 * Returns null for "this is a directory", so the caller reads as a branch
 * rather than as a catch.
 */
function setupAddress(raw: string): CanvasAddress | null {
  if (/^([.~]|\/|[a-zA-Z]:[\\/])/.test(raw)) return null;
  const parsed = parseCanvasAddress(raw);
  if (parsed) return parsed;
  const scheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw);
  const host = raw.split("/")[0] ?? "";
  const hostish = /^(localhost|[a-z0-9-]+(\.[a-z0-9-]+)+)(:\d+)?$/i.test(host);
  if (!scheme && !hostish) return null;
  throw new Error(
    `that is not a canvas address: "${raw}" — one looks like ` +
      "isocan.io/p/prj_7f3a, with the pass on the end when you were given one " +
      "(isocan.io/p/prj_7f3a#<pass>). `isocan share` on a machine that is " +
      "already on the canvas prints the address; `isocan pass` prints the whole command.",
  );
}

program
  .command("setup [target]")
  .description(
    "Ready a directory for canvas work — or, given a canvas address, put this machine on that canvas",
  )
  .option("--no-install", "don't install the isocan CLI when it isn't on PATH")
  .option("--open", "open the app in a browser (default when you're at a terminal)")
  .option("--no-open", "never open a browser")
  .option("--force", "refresh the skill even if this directory already has one")
  .option("--direct", "run no daemon here — speak to the home itself, keeping no local copy")
  .option("--daemon", "run a daemon here with a replica of its own, whatever this place looks like")
  .option("--antigravity", "link the Antigravity plugin into ~/.gemini/config/plugins/isocan")
  .action(
    run(
      async (
        target: string | undefined,
        opts: {
          install?: boolean;
          open?: boolean;
          force?: boolean;
          direct?: boolean;
          daemon?: boolean;
          antigravity?: boolean;
        },
        cmd: Command,
      ) => {
        const globals = cmd.optsWithGlobals() as { json?: boolean };
        /**
         * **Scene 5's one command, or the directory setup has always taken.**
         *
         * "One command — Priya's three steps collapsed to a line, because the
         * address carries everything setup would otherwise ask." What the
         * address carries is: which home to answer to (its origin), which
         * canvas this directory is (its path), and — in the fragment, which no
         * server ever sees — the credential that makes this machine's badge
         * welcome there and tells it whose it is.
         *
         * The joining form runs in the CWD, deliberately, and takes no
         * directory of its own. The scene is a person pasting into "a terminal
         * in an empty directory"; a `setup <address> <dir>` would be a second
         * argument nobody in the scene types, and the directory a person means
         * is the one they are standing in.
         */
        const arrival = target === undefined ? null : setupAddress(target);
        const work = arrival ? process.cwd() : path.resolve(target ?? process.cwd());
        if (!(await exists(work))) throw new Error(`no such directory: ${work}`);
        const report: Record<string, string> = {};

        /**
         * **Which way this machine works — decided here, once, and written
         * down** (phase 11).
         *
         * `setup` is the only command that guesses, and this is the whole of
         * the guessing. Everything after it reads `config.json`, so an agent
         * running fifty commands re-derives nothing and cannot find its canvas
         * moving between two replicas because a variable changed mid-session.
         * The shape is phase 14's birth default, deliberately: consulted at
         * setup, recorded with a receipt, and never applied to a machine that
         * has already made a decision.
         *
         * Precedence: the flags, then whatever was already declared
         * (environment or config), then the guess — and the guess can only
         * ever reach a machine ARRIVING at an address, because direct mode
         * with no home is a CLI with nothing to talk to.
         */
        const isocanHome = paths.isocanHome();
        if (opts.direct && opts.daemon) {
          throw new Error("`--direct` and `--daemon` are opposites — pick one");
        }
        if (opts.direct && !arrival) {
          throw new Error(
            "`isocan setup --direct` needs the canvas address to go direct TO: a machine with " +
              "no daemon and no home has nothing to talk to. Paste the address from the " +
              "canvas's own \"Run an agent in the cloud…\" dialog, or drop `--direct` to set " +
              "this directory up with a daemon of its own.",
          );
        }
        const declared = await resolveDeclared(isocanHome);
        const mode: "direct" | "daemon" = opts.direct
          ? "direct"
          : opts.daemon
            ? "daemon"
            : (declared?.mode ?? DEFAULT_MODE);
        const direct = mode === "direct" ? (arrival?.origin ?? declared?.at ?? null) : null;
        if (mode === "direct" && !direct) {
          throw new Error(
            `${DIRECT_VAR} says this machine runs no daemon, but nothing here says which ` +
              "home to speak to. Run `isocan setup <canvas address>`, or set the address " +
              `itself (${DIRECT_VAR}=https://isocan.io).`,
          );
        }
        // Said whenever it is not the ordinary answer, and it names the way
        // back in the same breath — the receipt rule `report.birth` follows.
        // It also names WHICH declaration decided it, because the two are
        // undone by different gestures and a report that conflated them would
        // name the wrong way out.
        if (direct) {
          const because = opts.direct
            ? "--direct"
            : declared?.from === "env"
              ? `${DIRECT_VAR} is set in this shell`
              : `already set in ${paths.configFile(isocanHome)}`;
          report.mode =
            `direct (${because}) — no daemon or local copy here; ` +
            `commands speak to ${direct} itself. \`isocan direct --clear\` for a daemon`;
        }

        const skill = await installSkill(work, opts.force ?? false);
        report.skill =
          skill.state === "differs"
            ? `${path.relative(work, skill.path)} — differs from this build's copy; --force to refresh`
            : `${path.relative(work, skill.path)} (${skill.state})`;

        // The skill's every instruction starts with `isocan`, so a setup that
        // leaves it unrunnable has set up nothing — and "runnable" means from
        // the NEXT command's shell, not from this one. `findOnPath` ignores
        // the npx cache this process may be running out of; `which` does not,
        // which is how setup used to report a CLI nobody could run (#48).
        let durableBin = findOnPath("isocan");
        if (durableBin) {
          report.cli = `already on PATH (${durableBin})`;
        } else if (await runningFromCheckout()) {
          report.cli = "running from a checkout — `npm link` to put it on PATH";
        } else if (opts.install === false) {
          report.cli = `not on PATH — \`npm i -g ${INSTALL_SPEC}\` when you want it`;
        } else {
          console.error(`isocan: installing the CLI (npm i -g ${INSTALL_SPEC})…`);
          const npm = process.platform === "win32" ? "npm.cmd" : "npm";
          const done = spawnSync(npm, ["install", "-g", INSTALL_SPEC], { stdio: "inherit" });
          durableBin = done.status === 0 ? findOnPath("isocan") : null;
          const bin = done.status === 0 && !durableBin ? globalBinDir() : null;
          if (durableBin) {
            report.cli = `installed globally (${durableBin})`;
          } else if (bin) {
            // Installed into a directory this shell cannot see. nvm, fnm, asdf
            // and volta all put binaries under a version they expect a shell
            // rc file to have exported — and an agent's subshell often sources
            // none. Say where it went, and the one line that reaches it.
            durableBin = path.join(bin, "isocan");
            report.cli = `installed at ${durableBin} — not on this PATH; export PATH="${bin}:$PATH"`;
          } else {
            report.cli = `install failed — run \`npm i -g ${INSTALL_SPEC}\` yourself`;
          }
        }

        // Setup with no address creates NO canvas, and so needs no identity of
        // its own. Making one here would stamp it with whoever typed the
        // command — often an agent, acting for a person who has not said their
        // name yet. The web app is where the human names themselves, and
        // making a canvas there is one click; a name picked in the browser is
        // the person's, which is the point.
        //
        // The JOINING form does not break that rule, it satisfies it from the
        // other side: it creates no canvas either — the canvas already exists
        // at the home and arrives here by replication — and the identity it
        // ends up holding was chosen by the person in a browser and HANDED
        // over, never minted here.
        const home = isocanHome;
        const port = daemonPort(cmd);
        const client = new DaemonClient(direct ?? `http://127.0.0.1:${port}`, home);
        // The daemon outlives the command that starts it, so it has to belong
        // to a copy that outlives it too. Run through npx, THIS copy is a
        // cache directory npm deletes — and every command from the CLI we just
        // installed would find that daemon and call it stale (#48). So when we
        // are the transient one, the installed copy is handed the daemon.
        const transient = (await whichInstall(path.resolve(myRoot()))).kind === "npx";
        const handOff = transient && !direct ? durableBin : null;
        if (opts.antigravity) {
          const pluginRoot = transient && durableBin ? rootOfBin(durableBin) : myRoot();
          const said = installAntigravityPlugin({
            sourceDir: path.join(pluginRoot, "plugins", "antigravity"),
            force: opts.force ?? false,
          });
          report.antigravity = `${said} — restart Antigravity so it loads hooks.json`;
        }
        /**
         * **The whole daemon paragraph, skipped** — this is what direct mode
         * IS, and every line of it is about a process this machine has decided
         * not to run: the npx hand-off, the staleness replacement, the restart
         * on the installed copy, and `ensureDaemon` itself.
         *
         * What replaces it is a reachability probe against the home, because
         * `daemonUp` is load-bearing three times below (the pass is redeemed
         * only when it is true, and a pass that goes unspent while the command
         * reports success is the bug the block below this one exists to
         * prevent). On a direct machine the question "is there something to
         * talk to" has the same shape and a different address.
         */
        if (direct) {
          const answering = await client.awaitHealth(5_000);
          report.app = answering
            ? client.base
            : `${client.base} — NOT ANSWERING; nothing on this machine works until it does`;
        } else {
          try {
          // Setup is what you run after an upgrade, so a daemon left over from
          // an older copy is replaced rather than reported: "make this
          // directory work" includes serving today's app, not yesterday's.
          const before = await client.healthz();
          if (handOff) {
            const owner = rootOfBin(handOff);
            if (!before || path.resolve(before.root ?? "") !== owner) {
              const done = spawnSync(handOff, ["restart", "--port", String(port)], {
                encoding: "utf8",
                shell: process.platform === "win32",
                env: { ...process.env, ISOCAN_HOME: home },
              });
              if (done.status === 0) {
                report.restarted = before
                  ? `the daemon was running ${before.root} — restarted on the installed copy`
                  : `started on the installed copy, not this temporary one (${myRoot()})`;
              } else {
                // Not fatal: a daemon from this copy is worth more than no
                // daemon at all — it just won't outlive the cache, and the
                // installed CLI will offer to restart it.
                report.restarted =
                  `could not start the daemon from ${handOff} ` +
                  `(${(done.stderr || done.error?.message || "").trim().split("\n").pop() ?? "no output"}) — ` +
                  "using this copy instead; `isocan restart` once it is on your PATH";
              }
            }
          } else if (before && stalenessOf(before).stale) {
            const { stopDaemons } = await import("@isocan/server/daemon");
            await stopDaemons(port, home);
            await fs.rm(path.join(home, ".stale-warned"), { force: true });
            report.restarted = `${stalenessOf(before).why} — restarted on this build`;
          }
          await client.ensureDaemon();
          report.app = client.base;
          } catch (err) {
            report.app = `not running — \`isocan serve\` (${(err as Error).message})`;
          }
        }

        /**
         * **"Is there something to talk to" — the one question, either way.**
         *
         * The name is now a slight lie on a direct machine, where nothing local
         * is up and what answered is the home. It kept the name deliberately:
         * three branches below gate on it (the pass, the marker, the record),
         * and each of them wants exactly this question. Renaming it to
         * `reachable` and leaving the branches identical would be churn; giving
         * direct mode its own flag would be two things to keep in step.
         */
        let daemonUp = report.app === client.base;

        /**
         * **Write the mode down — but only once the home has answered.**
         *
         * The order is the care. `config.direct` is what every later command
         * on this machine reads, and a machine recorded as direct against an
         * address that never answered is a machine where nothing works and
         * `isocan direct --clear` is the only way out — which the person would
         * have to know to type. So the probe comes first and this only runs
         * behind it, exactly as `isocan direct <url>` refuses an address that
         * does not answer.
         *
         * Written even when it is already written: the value can differ (a
         * second canvas at a different home), and an idempotent write of the
         * same string costs nothing.
         */
        if (direct && daemonUp) {
          const config = await readConfig(home);
          if (config.direct?.trim() !== direct) {
            config.direct = direct;
            await writeConfig(home, config);
            report.wrote = paths.configFile(home);
          }
        }

        /**
         * **Step one of the collapsed three: make this the machine's birth
         * default — but only if it has not got one.**
         *
         * This step used to be "answer to that home", and joining a canvas
         * meant repointing the whole machine. It does not any more: the home
         * is a property of the canvas, this key is only where the NEXT canvas
         * goes, and the refusal that used to stand here — *"this daemon
         * answers to X and that canvas lives at Y, joining it would repoint
         * this whole machine"* — defended a model phase 10.3 deleted. It is
         * gone with it.
         *
         * What replaced it is a narrower rule (ruling 4): **set the birth
         * default only when none is set, and say so.** Scene 5's one command
         * on a fresh machine behaves exactly as it always did — nothing is
         * configured, so the pasted address becomes where canvases are born,
         * which is what somebody joining their first team home wants. A
         * machine that already has one keeps it: joining a canvas at a second
         * home is now an ordinary thing to do, and silently moving where every
         * future canvas gets born would be a side effect nobody asked for.
         *
         * `isocan home`'s machinery, not a second copy of it — same refusals
         * (an `ISOCAN_HOME_URL` in the shell wins over the file and is refused
         * rather than silently ignored; a home that does not answer is named
         * rather than accepted), same write, same restart.
         *
         * `--force` is deliberately NOT passed through. On `isocan home` it is
         * the escape for somebody who knows their home is down and means it
         * anyway; here the very next thing we do is redeem a pass AT that
         * home, so an unreachable address is not a warning, it is the end of
         * the command — and the refusal says which address and why.
         */
        if (arrival && daemonUp && !direct) {
          const health = await client.healthz(2000);
          const configured = (await readConfig(home)).home?.trim() || null;
          const birth = health?.home ?? configured;
          if (!birth) {
            await pointDaemonAtHome({
              isocanHome: home,
              port,
              target: arrival.origin,
              configured,
              live: health?.home ?? null,
              force: false,
            });
            daemonUp = await client.awaitHealth();
            report.home = arrival.origin;
            report.birth =
              `new canvases here will be born at ${arrival.origin} — ` +
              "`isocan home --clear` if you would rather they stayed local";
          } else {
            report.home = birth;
            report.birth =
              birth === arrival.origin
                ? `${birth} — unchanged; that is already where canvases born here go`
                : `${birth} — unchanged. This canvas lives at ${arrival.origin} and stays ` +
                  `there; \`isocan home ${arrival.origin}\` if you want new ones born there too`;
          }
        }

        /**
         * **Phase 14's flip: a fresh machine is born answering to isocan.io.**
         *
         * The sibling of the block above, for the form with no address on it —
         * Scene 0 rather than Scene 5. Priya runs three steps, makes a canvas
         * in her browser a minute later, and it is at the hosted home; her
         * laptop and her desktop show the same canvas, "because multi-device
         * fell out before multi-user started." Without this line that canvas is
         * trapped on one machine, and the scene's last paragraph is false.
         *
         * `DEFAULT_HOME_URL` carries the argument for why the default is
         * consulted HERE and not as a fallback inside `resolveHomeUrl`. What
         * this block adds is the second half of the same care — **whose
         * machine may be flipped**, which is `neverHeldACanvas`, and:
         *
         * - **only when nothing is configured**, exactly as the arrival branch
         *   above. A machine with a birth default keeps it; that is somebody's
         *   answer and this is only a default.
         * - **only for an installed copy.** A checkout is a developer's
         *   machine — this repo's own `npm run dev`, and every daemon the suite
         *   spawns — and pointing those at production would be this project
         *   dogfooding somebody else's home by accident. `runningFromCheckout`
         *   is the same question setup already asks about the CLI on PATH.
         * - **never fatal.** `pointDaemonAtHome` refuses an address that does
         *   not answer, which is right for a person typing `isocan home` and
         *   wrong as the end of a first-run command: a fresh setup on a laptop
         *   with no network must still leave a working local daemon. So the
         *   refusal is caught and REPORTED — canvases stay local, and the line
         *   says why — rather than taking the whole command down with it.
         *
         * The report is the gesture's receipt, and it names the way back in
         * the same breath. This is the one place a person is told their next
         * canvas is going somewhere else.
         */
        const fresh = !arrival && daemonUp && !direct ? await defaultHomeUrl() : null;
        if (fresh) {
          const health = await client.healthz(2000);
          const configured = (await readConfig(home)).home?.trim() || null;
          const birth = health?.home ?? configured;
          if (!birth && (await neverHeldACanvas(home))) {
            try {
              await pointDaemonAtHome({
                isocanHome: home,
                port,
                target: fresh,
                configured,
                live: health?.home ?? null,
                force: false,
              });
              daemonUp = await client.awaitHealth();
              report.home = fresh;
              report.birth =
                `new canvases here will be born at ${fresh} — ` +
                "`isocan home --clear` if you would rather they stayed on this machine";
            } catch (err) {
              // Offline, or an `ISOCAN_HOME_URL` in this shell. Either way the
              // daemon is up and local, which is a working setup — so this is
              // a line in the report, not an exit code.
              report.birth =
                `canvases made here stay on this machine — could not set ${fresh} ` +
                `as the birth default (${(err as Error).message})`;
            }
          }
        }

        /**
         * **Step two: redeem the pass, so this machine is admitted and knows
         * whose it is.**
         *
         * The redemption forwards to the home (a pass is desk state; the row
         * lives where the door is), and what comes back is the ONLY
         * announcement of the endowed identity there will ever be — a handoff
         * claim carries no session key, and `GET /api/actors` answers by
         * session key, so nothing can ask again. It goes straight into
         * `identity.json`, this machine's person, which is the slot a human at
         * a fresh terminal resolves from before any daemon exists.
         *
         * The local daemon persists the answer in its badge-write queue; direct
         * setup uses the same helper in this process. `adoptIdentity` refuses
         * to overwrite a DIFFERENT person already on
         * this machine, and setup says so rather than papering over it: a
         * command pasted out of a chat window is not the gesture that renames
         * the human who owns a laptop. The badge still holds the handed claim
         * either way — what is lost is only the convenience of it being the
         * default identity here.
         *
         * A pass-less address is a real and supported form; see below.
         */
        /**
         * **A pass that was not redeemed is a failure, and must say so.**
         *
         * This branch used to be silent when `daemonUp` was false: the pass
         * went unspent, no identity was written, nobody was admitted, and
         * the command exited 0 reporting everything else it had managed. A
         * person pasted a line out of a chat window, was told it worked, and
         * was not on the canvas.
         *
         * The probe that decided it is fixed above — it waits now instead of
         * asking once. This is the other half: if the daemon is genuinely not
         * there, the one thing the address was FOR did not happen, and
         * saying so is the whole difference between a setup that failed and a
         * setup that lied.
         */
        if (arrival?.pass && !daemonUp) {
          report.identity =
            "NOT redeemed — the daemon did not come up, so this pass is unspent and this " +
            "machine is not admitted. Run `isocan setup` again with the same address.";
        }
        if (arrival?.pass && daemonUp) {
          const answer = await client.redeemPass(arrival.pass, arrival.origin, !direct);
          if (!answer.actor) {
            report.identity =
              "admitted — this pass carried no identity, so this machine has no person yet: " +
              "`isocan identity --home --name \"You\"` names one here, or redeem a pass minted as you " +
              "(the app's \"Bring your own agent\" line, or `isocan pass` on a machine that already is you)";
          } else {
            // The daemon owns replica setup's identity write alongside its
            // home badges. Direct setup's badge writer is this process.
            const saved = direct ? await adoptIdentity(home, answer.actor) : answer.identity;
            if (!saved) throw new Error("the daemon did not confirm saving the pass identity — restart it with this version of isocan");
            const { actor, adopted } = saved;
            report.identity = adopted
              ? `${actor.name} (${actor.id}) — handed over by the pass, saved to ${paths.identityFile(home)}`
              : `this machine already answers to ${actor.name} (${actor.id}); the pass's ` +
                `${answer.actor.name} (${answer.actor.id}) is admitted but not made default — ` +
                `\`isocan identity --home --as ${answer.actor.id}\` makes it this machine's person (reversible)`;
          }
        }

        /** Where a canvas made here would go — the health route's one field,
         * which is all it means now. The per-canvas answers come from the
         * record, and are read below, AFTER the join has had its chance to
         * write a row. */
        const birthHome = daemonUp ? ((await client.healthz(2000))?.home ?? null) : null;

        /**
         * **Step three: the marker, and the wait that proves the canvas is
         * really here.**
         *
         * The brief for this work said to verify that the canvas replicates
         * rather than to assume it, and the assumption is genuinely worth
         * distrusting: replication is a background sweep on the daemon, and
         * what makes the canvas appear in it is the badge's admission AT THE
         * HOME — written by the redemption for a pass, and by the canvas's
         * standing link grant when there is none. So this waits, briefly, for
         * the canvas to actually land, and says which of the two answers it
         * got. A setup that printed an address for a canvas that never arrived
         * would be the cheerful wrong address again, with a person's whole
         * first impression riding on it.
         *
         * The wait is bounded and its failure is not fatal: the marker is
         * written either way (it is the durable half — a clone carries it, and
         * the sweep keeps trying every couple of seconds), and the report says
         * plainly that nothing has arrived yet.
         */
        if (arrival && daemonUp) {
          const standing = await findBinding(work, home);
          // The same verdict `use` and the picker read (core's `bindVerdict`):
          // one directory, one canvas, and a marker naming somebody else is
          // not something to quietly rewrite. The SENTENCE stays this one —
          // arriving into a directory is a different moment from choosing to
          // bind one, and this is the moment where "run this somewhere else"
          // is the useful thing to say.
          if (standing && bindVerdict(standing, arrival.canvasId) === "taken") {
            // Not a merge and not a re-home: two canvases cannot share one
            // directory, and quietly rewriting the marker would orphan the
            // work the first one holds. `ctx.ts`'s `refuseHomeDisagreement`
            // makes a refusal about the same file in the same spirit. This one
            // is deliberately untouched by phase 10.3: it is about the
            // DIRECTORY holding two canvases, which no amount of many-homes
            // makes sensible, and it never had anything to do with which home
            // this machine answers to.
            throw new Error(
              `this directory is already this canvas: ${standing.canvasId} ` +
                `(${markerFile(standing.root)}). Joining ${arrival.canvasId} here would ` +
                "replace that binding — run this in an empty directory instead.",
            );
          }
          const root = standing?.root ?? (await bindableRoot(work, home));
          /**
           * **The pass-less arrival asks for its canvas by name.**
           *
           * With a pass, redemption already wrote the admission and the sweep
           * has the canvas in `?reach=admitted` before this line runs. Without
           * one, this machine holds nothing but the ADDRESS somebody pasted —
           * and since phase 8 stage 4 a replica no longer enumerates its home,
           * so nothing would ever offer it the canvas. `joinFromHome` is the
           * arrival saying which canvas it means; the home's own door decides,
           * exactly as it decided when the sweep used to dial it blind.
           *
           * Swallowed rather than thrown, because the report below already
           * says what happened and says it better: a refusal here means the
           * link is off, and `report.replicated` names the gesture that fixes
           * that (ask for a pass). Turning a legible report into a stack trace
           * would be a worse command.
           */
          if (!arrival.pass) {
            // **Naming the address is what makes it work on a machine that has
            // never been to that home** (phase 10.3). Before, the join went
            // wherever the daemon answered to and this call was only sensible
            // because setup had just pointed it there; now the arrival says
            // which home it came from, the daemon opens a link, and a machine
            // with a birth default somewhere else joins this canvas without
            // anything else moving.
            await client.joinFromHome(arrival.canvasId, arrival.origin).catch(() => null);
          }
          const landed = await canvasArrives(client, arrival.canvasId, 15_000);
          if (root) {
            report.marker = await writeMarker(
              root,
              {
                canvasId: arrival.canvasId,
                ...(landed?.title !== undefined ? { title: landed.title } : {}),
                home: arrival.origin,
              },
              home,
            );
            await recordDir(home, root, arrival.canvasId);
          } else {
            report.marker =
              "not written — this directory cannot hold one (your home directory, or the " +
              "filesystem root). Run this in a project directory.";
          }
          report.replicated = landed
            ? // Nothing replicated on a direct machine, and saying it did
              // would be the one sentence that makes somebody believe they
              // can close the lid and keep working. What the probe actually
              // proved here is admission: the home listed the canvas for this
              // badge, which is the useful half either way.
              direct
              ? `"${landed.title}" — admitted at ${direct}; nothing is copied here`
              : `"${landed.title}" is on this machine`
            : "not yet — the home has not offered this canvas to this machine. " +
              (arrival.pass
                ? "The pass was redeemed, so this should heal on the next sweep."
                : "Without a pass you arrive under the canvas's link grant; if that is off, " +
                  "ask for a pass (`isocan pass`) from a session that is already on it.");
        }

        /**
         * Phase 7.5: finish the walk.
         *
         * Setup still creates NO canvas — the paragraph above stands, and it is
         * the reason there is a branch here at all. What changed is only what
         * setup REPORTS. A directory that already has a marker gets its
         * canvas's address AT THE HOME, which is the thing that used to be read
         * out of `.isocan/project.json` by hand; a directory that has none is
         * told what makes one, rather than being handed a bare origin and left
         * to guess.
         */
        const bound = daemonUp ? await findBinding(work, home) : null;
        /**
         * **The record, read last, and read per canvas.**
         *
         * Last, because the join above is what writes the row for a canvas
         * this machine has just been let onto — reading before it would
         * describe the machine as it was a second ago. Per canvas, because
         * that is the only honest question now: this directory's canvas has a
         * home, and it is not necessarily the one the next canvas would be
         * born at. A daemon serves the pages for the canvases whose home it
         * is, so `null` here really does mean "open it right here".
         */
        //
        // Asked only when there is something it could change: a canvas in this
        // directory, an address just joined, or a birth default. A plain
        // `isocan setup` on a fresh machine must stay the one command that
        // touches NOTHING — it creates no canvas, names nobody, and (because
        // this route is behind the door, and knocking on the door is what
        // mints and stores a badge) it must not even write `identity.json`.
        // That is asserted in `setup.test.ts`, and it is the reason this is
        // conditional rather than unconditional.
        const record =
          daemonUp && (arrival || bound || birthHome)
            ? await readHomeRecord(client, birthHome).catch(() => null)
            : null;
        // Said only when it is not the sentence a plain local daemon would
        // give: "your daemon is at 127.0.0.1 — and it is a home" is a line
        // that costs a reader a second and tells them nothing.
        if (record && (record.birth || Object.values(record.rows).some((at) => at !== null))) {
          report.app = `${client.base} — ${roleLine({ birth: record.birth, rows: record.rows }, client.base)}`;
        }
        const origin =
          (bound && record ? homeAddressOf(record, bound.canvasId) : birthHome) ?? client.base;
        const where = bound ? canvasUrl(origin, bound.canvasId) : origin;
        if (bound) report.canvas = where;
        else if (birthHome) {
          report.canvas = `${birthHome} — none in this directory yet: make one there, or \`isocan identity --session\` here`;
        }

        // A person at a terminal gets the app opened for them; a script or an
        // agent gets the URL to hand over. Never with a pass on it: `isocan
        // open` is the verb that escalates a browser, and a bearer credential
        // in a line setup printed is one that ends up in a transcript.
        const open = opts.open ?? Boolean(process.stdout.isTTY);
        if (open && daemonUp) {
          openInBrowser(where);
        }

        if (globals.json) return printJson(report);
        printKeyValues(report);
        const agentLine =
          "\nTell your agent to use the isocan-collab skill (or to run `isocan --agent-help`," +
          "\nwhich is the same instructions, shipped with this build).";
        console.log(
          bound
            ? `\nThis directory's canvas: ${where}${agentLine}`
            : `\nOpen ${where} — pick your name, make a canvas.${agentLine}`,
        );
      },
    ),
  );

/**
 * Has the canvas actually replicated onto this machine yet?
 *
 * A poll and not a subscription, for the reason the home connection's own
 * sweep is one: what we are waiting for IS that sweep (every couple of
 * seconds), and there is no event to listen to from out here. Bounded, and a
 * null answer is a fact worth reporting rather than an error — the marker
 * stands, the sweep keeps trying, and the person is told the truth about what
 * is on their machine right now.
 */
async function canvasArrives(
  client: DaemonClient,
  canvasId: string,
  withinMs: number,
): Promise<Canvas | null> {
  const deadline = Date.now() + withinMs;
  for (;;) {
    const found = await client
      .listCanvases()
      .then((canvases) => canvases.find((canvas) => canvas.id === canvasId) ?? null)
      .catch(() => null);
    if (found) return found;
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

// ---------- canvases ----------

const canvas = program
  .command("canvas")
  .description("Create, list, edit, and delete canvases")
  // The verb agents and people typed for a year, kept working and kept out of
  // help (phase 13.5's rename): `isocan project list` still runs, nothing
  // scripted breaks, and the help and the agent guide advertise `canvas` only.
  .alias("project");

registerCanvasGroups(canvas, ctxOf);

/**
 * **A canvas placed on a canvas** (`docs/projects/inception/design.md`,
 * phase 0). An ordinary item whose blob is the other canvas's address and
 * whose properties say which canvas it is — `core/canvasitem.ts` is the one
 * spelling, so the app's popup and this verb cannot disagree. The card draws
 * the other canvas live; a screenshot is a later, optional version.
 */
/** A canvas as a card on this one — `canvas place`'s act, and `add <ref or address>`'s. */
async function placeCanvasItem(
  ctx: Ctx,
  ref: string,
  opts: { at?: string; anchor?: string; in?: string; cell?: string; size?: string; title?: string; inherit?: boolean },
): Promise<void> {
  let { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
  /**
   * Two doors, one item: an address names a canvas at some home and is
   * taken as written; anything else is a ref among the canvases this
   * machine knows — an id or a title prefix — and its address is the
   * home the canvas lives at, or this daemon when it lives here.
   */
  const address = parseCanvasAddress(ref);
  let target: { id: string; title: string };
  let origin: string;
  if (address) {
    origin = address.origin;
    const known = (await ctx.client.listCanvases()).find((one) => one.id === address.canvasId);
    target = known ?? { id: address.canvasId, title: opts.title ?? address.canvasId };
  } else {
    const known = matchRef(await ctx.client.listCanvases(), ref);
    target = known;
    origin = (await ctx.homeOf(known.id)) ?? ctx.client.base;
  }
  if (target.id === p.id) throw new Error("a canvas cannot be placed on itself — that is the canvas you are on");
  const access = await classifyAutomaticSource(ctx.client, { canvasId: target.id, home: (await ctx.homeOf(p.id)) ?? ctx.client.base, source: canvasUrl(origin, target.id) });
  if (opts.inherit && access.kind !== "ordinary") throw new Error(access.refused);
  if (access.kind !== "ordinary") target = { ...target, title: opts.title ?? "Canvas" };
  /**
   * **The Context sheet** (memory phase 3): a link placed with nowhere said
   * goes onto the sheet named Context — laid now, at the origin or to the
   * left of everything, if this is the first link — so every canvas has a
   * corner where its inheritance sits and a newcomer reads it first.
   */
  if (opts.inherit && !opts.at && !opts.anchor && !opts.in && !opts.cell) {
    if (!contextSheet(snapshot.canvas)) {
      const spot = contextSheetSpot(snapshot.canvas);
      if (snapshot.project.groupMode === "groups") {
        await new CanvasGroups(ctx.client, p.id, () => ctx.actor).new(CONTEXT_SHEET_TITLE, { at: spot, size: CONTEXT_SHEET_SIZE });
      } else {
      const upload = await ctx.client.uploadBlob(p.id, Buffer.from("\n", "utf8"), AREA_MIME, AREA_FILENAME);
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId: newItemId(),
        version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: AREA_MIME, filename: AREA_FILENAME, size: upload.size },
        ...CONTEXT_SHEET_SIZE,
        placement: { ...spot, chosen: true },
        title: CONTEXT_SHEET_TITLE,
        properties: { ...AREA_PROPERTIES },
      });
      }
      if (!ctx.json) console.log(`laid the "${CONTEXT_SHEET_TITLE}" sheet at ${spot.x},${spot.y} — where this canvas's inheritance sits`);
      snapshot = await ctx.client.snapshot(p.id);
    }
    opts = { ...opts, in: CONTEXT_SHEET_TITLE };
  }
  const made = canvasItemOf(origin, target.id);
  await narrate(ctx, p.id, { status: `placing ${truncate(target.title, 32)}…` });
  const upload = await ctx.client.uploadBlob(p.id, Buffer.from(made.blob), made.mimeType, made.filename);
  const { width, height } = sizeFor(opts.size, CANVAS_ITEM_SIZE);
  const itemId = newItemId();
  const result = await sendOp(ctx, p.id, {
    type: "item.add",
    itemId,
    version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: made.mimeType, filename: made.filename, size: upload.size },
    width,
    height,
    placement: placementFor(snapshot, opts, { width, height }),
    title: opts.title ?? target.title,
    // `--inherit` is memory phase 1: one more property on the card.
    properties: { ...made.properties, ...(opts.inherit ? { [MEMORY_PROP]: "inherit" } : {}) },
  });
  const placed = insertionReceiptPlacement(result.envelope.op, itemId);
  if (ctx.json) return printJson({ itemId, canvasId: target.id, address: made.properties.source, placement: placed, inherit: opts.inherit === true });
  console.log(
    `placed "${target.title}" (${target.id}) as ${itemId} at ${placed.x},${placed.y} — double-click it, or its ↗, to open ${made.properties.source}` +
      (opts.inherit ? "; its design system and pins are read here (`isocan context`)" : ""),
  );
}

canvas
  .command("place <canvas>")
  .description("Put a canvas on this canvas — the older spelling of `add <ref> --as canvas`, and the one with --inherit")
  .option("--at <x,y>", "place at world coordinates")
  .option("--anchor <item>", "place to the left of this item")
  .option("--in <group>", "insert into this group; legacy canvases use the existing area")
  .option("--cell <row,col>", "with --in: one cell of the sheet's grid, counted from 1 at the top-left")
  .option("--size <WxH>", `display size (default ${CANVAS_ITEM_SIZE.width}x${CANVAS_ITEM_SIZE.height})`)
  .option("--title <title>", "what it is called (default: the canvas's own title)")
  .option("--inherit", "read its design system and pins as part of this canvas's context (`isocan context inherit` later does the same)")
  .action(
    run(
      async (
        ref: string,
        opts: { at?: string; anchor?: string; in?: string; cell?: string; size?: string; title?: string; inherit?: boolean },
        cmd: Command,
      ) => placeCanvasItem(await ctxOf(cmd), ref, opts),
    ),
  );

/**
 * **A real screenshot of a canvas** (inception phase 2), through the headless
 * browser the graders run — `scripts/canvas-shot.mjs`, which needs Chrome; an
 * install carries it bundled (cleanup phase 4, DC-1). `--into` lands it as a
 * new version of a canvas item, the picture the card shows when its own live
 * pull is refused.
 */
canvas
  .command("shot <ref>")
  .description("Screenshot a canvas as the app renders it — a PNG, or with --into a version of a canvas item")
  .option("--out <file>", "where to write the PNG (default: a temp file, printed)")
  .option("--into <item>", "add the PNG as a new version of this canvas item on the current canvas")
  .option("--size <WxH>", "the browser's viewport (default 1600x1000)")
  .action(
    run(async (ref: string, opts: { out?: string; into?: string; size?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const target = matchRef(await ctx.client.listCanvases(), ref);
      const script = packagePath("scripts/canvas-shot.mjs");
      const { width, height } = sizeFor(opts.size, { width: 1600, height: 1000 });
      // The address, whole, built here by `canvasUrl` — so the script never
      // spells the one shape this repo refuses to write twice.
      const origin = (await ctx.homeOf(target.id)) ?? ctx.client.base;
      const access = await classifyAutomaticSource(ctx.client, { canvasId: target.id, home: origin, source: canvasUrl(origin, target.id) });
      let ownerInput: string | undefined;
      if (access.kind !== "ordinary") {
        if (access.kind !== "personal" || opts.into) throw new Error(access.refused);
        const { personalCaptureOwner } = await import("./personal-capture.ts");
        await personalCaptureOwner(ctx.home, origin, target.id, ctx.actor);
        ownerInput = JSON.stringify({ actor: ctx.actor });
      }
      const args = ["--url", canvasUrl(origin, target.id), "--width", String(width), "--height", String(height)];
      if (opts.out) args.push("--out", opts.out);
      if (opts.into) {
        const { canvas: p } = await canvasAndSnapshot(ctx);
        args.push("--into", opts.into, "--on", p.id);
      }
      if (ownerInput) args.push("--owner-from-stdin");
      // `--into` spawns `isocan edit` from inside the script, which cannot see
      // this command's `--port`: handed down as ISOCAN_PORT, or that edit
      // knocks on the default port — another daemon (DC-1's install walk).
      runPackageScript(script, args, { what: "the screenshot", input: ownerInput, env: { ISOCAN_PORT: String(daemonPort(cmd)) } });
    }),
  );

canvas
  .command("new <title>")
  .alias("create")
  .description("Create a canvas with groups (the writer's default)")
  .option("--space <name-or-id>", "create in this space, inheriting its access with no birth link grant; requires an owner")
  .option("-d, --description <text>")
  .option("--legacy", "create a deliberate compatibility canvas; group writes require migration")
  .option("--welcome", "seed the new canvas with a Welcome to Open Stitch guide card")
  .option("--prop <k=v>", "set a property (repeatable)", collectProp, {})
  .action(
    run(async (title: string, opts: { description?: string; prop: Record<string, string>; legacy?: boolean; welcome?: boolean; space?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const space = opts.space === undefined ? null : await resolveSpace(ctx, opts.space);
      const canvasId = newCanvasId();
      const writeCtx = await ownerCtx(ctx);
      await sendOp(writeCtx, null, {
        type: "project.create",
        canvasId,
        title,
        ...(opts.legacy ? { groupMode: "legacy" as const } : {}),
        ...(opts.description !== undefined ? { description: opts.description } : {}),
        ...(Object.keys(opts.prop).length > 0 ? { properties: opts.prop } : {}),
      }, undefined, space?.id);
      if (opts.welcome) {
        const { seedWelcomeItem } = await import("./welcome.ts");
        await seedWelcomeItem({ uploadBlob: (id, data, mime, name) => ctx.client.uploadBlob(id, Buffer.from(data), mime, name), sendOp: (id, op) => sendOp(ctx, id, op) }, canvasId);
      }
      if (ctx.json) return printJson({ canvasId, ...(space ? { spaceId: space.id } : {}) });
      console.log(`created canvas ${canvasId} — "${title}"${space ? ` in ${space.name}; access comes from the space` : ""}`);
      const config = await readConfig(ctx.home);
      if (!config.defaultProjectId) {
        await writeConfig(ctx.home, { ...config, defaultProjectId: canvasId });
        console.log(`(set as default canvas)`);
      }
    }),
  );

canvas
  .command("ls")
  .alias("list")
  .description("List canvases — in a bound directory, that directory's canvas (--all for every one)")
  .option("--all", "every canvas in the home, not just this directory's")
  .option("--archived", "the ones put away, instead of the ones in the list")
  .option("--with-archived", "both, with a column saying which")
  .option("--public", "this daemon's separate public catalogue, even in a bound directory; no working-canvas reads")
  .option("--home <url>", "with --public, ask this home's catalogue directly instead of this daemon")
  .option("--sort <order>", "recent (default), name, or created")
  .option("--filter <text>", "only canvases whose title or description matches every word")
  .action(
    run(async (opts: { all?: boolean; sort?: string; filter?: string; archived?: boolean; withArchived?: boolean; public?: boolean; home?: string }, cmd: Command) => {
      if (opts.home !== undefined && !opts.public) throw new Error("--home is for canvas list --public");
      if (opts.public) {
        if (opts.all || opts.archived || opts.withArchived || opts.sort !== undefined || opts.filter !== undefined) {
          throw new Error("--public lists a separate catalogue; do not combine it with --all, --archived, --with-archived, --sort or --filter");
        }
        // No context resolution: a catalogue reads no binding, actor or working list.
        const home = paths.isocanHome();
        const resolved = opts.home !== undefined
          ? { base: normalizeHomeUrl(opts.home), direct: true }
          : await resolveBase(home, daemonPort(cmd), null);
        const client = new DaemonClient(resolved.base, home);
        if (!resolved.direct) await client.ensureDaemon();
        const { canvases } = await client.publicCanvases();
        if (cmd.optsWithGlobals().json) return printJson(canvases);
        if (canvases.length === 0) return console.log(`No publicly listed canvases on ${resolved.base}.`);
        return printTable(canvases.map((row) => ({ id: row.id, title: row.title, home: row.home, access: capabilityWord.dialog[row.capability], address: canvasUrl(row.home, row.id) })));
      }
      const ctx = await ctxOf(cmd);
      const allEverything = await ctx.client.listCanvases();
      // A bound directory shows its own canvas: an agent that landed here
      // should not go wandering through every other canvas in the home.
      // Ergonomics, not a wall — same user, same home, --all opens it.
      /**
       * **The shelf is out of the way unless it is asked for** (#194), which
       * is the whole feature: a list that only grows stops meaning "my
       * canvases". Filtered before the directory narrowing so the counts
       * below talk about the same set the person is looking at.
       */
      const scope: ShelfScope = opts.archived ? "shelved" : opts.withArchived ? "all" : "live";
      const all = allEverything.filter((p) => inScope(p, scope));
      const canvases =
        !opts.all && ctx.binding ? all.filter((p) => p.id === ctx.binding!.canvasId) : all;
      if (canvases.length < all.length) {
        console.error(
          `(this directory's canvas only — --all for the other ${all.length - canvases.length})`,
        );
      }
      /**
       * The same ordering and the same matching the app uses (`core/
       * canvassort.ts`). A home screen and this command disagreeing about
       * which canvas is most recent is the drift core exists to prevent — and
       * at a hundred canvases the order is not a nicety, it is the feature.
       */
      if (opts.sort !== undefined && !isCanvasSort(opts.sort)) {
        throw new Error(`not an order: ${opts.sort} — ${CANVAS_SORTS.join(", ")}`);
      }
      const shown = sortCanvases(
        opts.filter ? filterCanvases(canvases, opts.filter) : canvases,
        opts.sort ?? "recent",
      );
      if (ctx.json) return printJson(shown);
      if (shown.length === 0 && opts.filter) {
        return console.log(`nothing matches "${opts.filter}"`);
      }
      const config = await readConfig(ctx.home);
      // Who touched it last, by the name they go by NOW — a canvas row has no
      // snapshot to carry the registry, so ask for it.
      const names = await ctx.client.actorNames();
      /* The same sentence the app's cards carry: who, what, how long ago.
         `updated` was a full ISO stamp, which is a machine's answer to a
         question a person asked — and it said nothing about WHAT happened. */
      const nowMs = Date.now();
      /**
       * **The column `--with-archived` promises** (#194). That flag's own
       * help says "both, with a column saying which", and for a while it
       * printed a table where the two were indistinguishable — a widened
       * view that answers the question it was widened to ask with a shrug.
       *
       * Only under `--with-archived`: with the default scope every row is
       * live and under `--archived` every row is archived, and a column of
       * one repeated value is a column that says nothing.
       */
      const rows = (list: Canvas[]) =>
        list.map((p) => ({
          id: p.id + (p.id === config.defaultProjectId ? " *" : ""),
          title: truncate(p.title, 30),
          ...(scope === "all" ? { shelf: isShelved(p) ? "archived" : "" } : {}),
          description: truncate(p.description, 30),
          last: `${actorNameIn(names, p.updatedBy)} ${opWords(p.lastOp) ?? "did something"}`,
          when: ago(p.updatedAt, nowMs) || "just now",
        }));
      /**
       * **Grouped by space when the home has any** (roles phase 4): the same
       * headings the app's canvas list draws — a space per heading, **No
       * space** last — from the spaces this badge may see, joined here on
       * the canvas id. A home with no spaces, or one from before them,
       * prints the flat table it always did.
       */
      const spaces = (await ctx.client.spaces().catch(() => ({ spaces: [] as Space[] }))).spaces;
      if (spaces.length === 0) return printTable(rows(shown));
      const held = new Map<string, Space>();
      for (const space of spaces) for (const id of space.canvasIds) held.set(id, space);
      for (const space of [...spaces].sort((a, b) => a.name.localeCompare(b.name))) {
        const inSpace = shown.filter((p) => held.get(p.id)?.id === space.id);
        console.log(`\n${space.name} (${space.id}) — ${inSpace.length === 1 ? "1 canvas" : `${inSpace.length} canvases`}`);
        if (inSpace.length > 0) printTable(rows(inSpace));
        else console.log("(nothing yet — `isocan space add` puts canvases here)");
      }
      const loose = shown.filter((p) => !held.has(p.id));
      console.log(`\nNo space — ${loose.length === 1 ? "1 canvas" : `${loose.length} canvases`}`);
      if (loose.length > 0) printTable(rows(loose));
    }),
  );

canvas
  .command("show [ref]")
  .description("Show canvas details")
  .action(
    run(async (ref: string | undefined, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (ref !== undefined) ctx.canvasRef = ref;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const dirs = await dirsOf(ctx.home, p.id);
      if (ctx.json) {
        return printJson({
          ...p,
          itemCount: Object.keys(snapshot.canvas.items).length,
          ...(dirs.length > 0 ? { directories: dirs } : {}),
          // Which ink the ground takes (smart contrast) — derived, never
          // stored; absent on the dot grid, whose tone is the app's. A
          // picture is its worst case: the CLI cannot see its pixels.
          ...(hasGround(p) ? { groundTone: toneOfGround(p, "dark") } : {}),
        });
      }
      printKeyValues({
        id: p.id,
        title: p.title,
        description: p.description || "(none)",
        properties: formatProps(p.properties) || "(none)",
        ...(dirs.length > 0 ? { directory: dirs.join(", ") } : {}),
        items: String(Object.keys(snapshot.canvas.items).length),
        threads: String(Object.keys(snapshot.canvas.threads).length),
        trash: String(snapshot.canvas.trash.length),
        created: `${p.createdAt} by ${actorNameIn(snapshot.names, p.createdBy)}`,
        updated: `${p.updatedAt} by ${actorNameIn(snapshot.names, p.updatedBy)}`,
      });
    }),
  );

canvas
  .command("edit [ref]")
  .description("Edit canvas details")
  .option("--title <title>")
  .option("-d, --description <text>")
  .option("--prop <k=v>", "set a property (repeatable)", collectProp, {})
  .option("--rm-prop <key>", "remove a property (repeatable)", (v: string, prev: string[]) => [...prev, v], [])
  .action(
    run(
      async (
        ref: string | undefined,
        opts: { title?: string; description?: string; prop: Record<string, string>; rmProp: string[] },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        if (ref !== undefined) ctx.canvasRef = ref;
        const p = await resolveCanvas(ctx);
        const patch = metaPatch(opts);
        if (Object.keys(patch).length === 0) throw new Error("nothing to change");
        await sendOp(ctx, p.id, { type: "project.update", patch });
        console.log(`updated canvas ${p.id}`);
      },
    ),
  );

/**
 * **What a ground means for the ink on it**, as the clause bare `canvas
 * background` ends with (smart contrast): core's `toneOfGround`, said the way
 * an agent about to write on the canvas needs it. A picture is described by
 * its worst case — the CLI cannot see its pixels, and under the scrim every
 * picture is dark — and Desert, where no ink reads, by what the app does
 * there instead.
 */
function toneClause(canvas: { properties?: Record<string, string> }): string {
  const tone = toneOfGround(canvas, "dark");
  const what = groundOf(canvas) !== null ? "a picture, dark under its scrim" : `a ${tone} ground`;
  if (tone === "mid") return `${what}: no ink reads on it alone, so names sit on a plate`;
  return `${what}: ink on it is ${tone === "dark" ? "light" : "dark"}`;
}

canvas
  .command("background [theme]")
  .description(
    `The ground this canvas stands on — ${THEMES.join(", ")}, a picture with --picture, or \`none\`. ` +
      `${LIVING.join(", ")} ${LIVING.length > 1 ? "are living grounds" : "is a living ground"}: each moves under every cursor on the canvas, agents' included, and settles when nothing moves`,
  )
  .option("--moves", "the ground travels with the canvas, so a place stays under what stands on it (default)")
  .option("--pinned", "the ground stays behind the glass and items move across it")
  .option("--picture <file>", "an image of your own to stand the canvas on — pinned, and darkened so cards still read")
  .option("--cursor <name>", `the pointer everyone wears on a canvas standing on a picture of its own — ${CURSORS.join(", ")}`)
  .action(
    run(async (theme: string | undefined, opts: { moves?: boolean; pinned?: boolean; picture?: string; cursor?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      if (opts.moves && opts.pinned) {
        throw new Error("--moves and --pinned are the two answers to one question: pick one");
      }
      /**
       * **The cursor half** (#204 phase 3). Chosen from a library, never
       * uploaded: every shape is filled with the viewer's own identity colour,
       * and an image cannot be tinted — six people would share one pointer,
       * which deletes the only signal saying who is who.
       *
       * Only where the ground is a picture, and that is #195's rule rather
       * than a limitation: a seeded ground NAMES its cursor, so a canvas
       * cannot be a galaxy with a fish.
       */
      if (opts.cursor !== undefined) {
        if (!isCursor(opts.cursor)) {
          throw new Error(`not a cursor: ${opts.cursor} — ${CURSORS.join(", ")}`);
        }
        if (groundOf(p) === null) {
          throw new Error(
            themeOf(p) !== null
              ? `"${p.title}" wears ${themeOf(p)}, and a seeded ground names its own cursor — set a picture first, or clear the ground`
              : `"${p.title}" has no ground of its own — \`--picture <file>\` first, then choose a cursor for it`,
          );
        }
        await sendOp(ctx, p.id, {
          type: "project.update",
          patch: opts.cursor === "arrow" ? noCursorPatch() : cursorPatch(opts.cursor),
        });
        console.log(`${p.id}'s pointer is ${opts.cursor}`);
        if (theme === undefined) return;
      }
      /**
       * **A ground of your own** (#204 phase 2), and the same op the app's
       * `Background > Picture…` sends — `groundPatch`, which pins it and drops
       * any seeded theme, so neither surface decides either of those for
       * itself.
       *
       * The size is REFUSED here rather than at the door, and the refusal says
       * the number: the generated grounds cost nothing, and a picture is
       * downloaded by everybody on this canvas on every cold load, forever.
       * That is a cost worth stating before taking the file.
       */
      if (opts.picture !== undefined) {
        if (theme !== undefined) {
          throw new Error(`--picture and \`${theme}\` are two answers to one question: pick one`);
        }
        const data = await fs.readFile(opts.picture);
        const filename = path.basename(opts.picture);
        const mimeType = mimeFor(filename);
        if (!mimeType.startsWith("image/")) {
          throw new Error(`a ground has to be an image; ${filename} is ${mimeType}`);
        }
        if (data.byteLength > GROUND_MAX_BYTES) {
          throw new Error(
            `${filename} is ${Math.round(data.byteLength / 1000)}kB — a ground may be ${GROUND_MAX_BYTES / 1_000_000}MB, ` +
              "because everybody on this canvas downloads it on every cold load",
          );
        }
        const upload = await ctx.client.uploadBlob(p.id, data, mimeType, filename);
        await sendOp(ctx, p.id, { type: "project.update", patch: groundPatch(upload.blobHash) });
        return console.log(
          `${p.id} stands on ${filename} (${Math.round(data.byteLength / 1000)}kB) — ` +
            "pinned so it cannot show a seam, and darkened so cards still read. " +
            "`isocan canvas background none` takes it off",
        );
      }
      /**
       * How the ground behaves is its own question, so it can be asked
       * without re-choosing the ground: `canvas background --pinned` on a
       * canvas already wearing one changes only that.
       */
      if (opts.moves || opts.pinned) {
        if (!hasGround(p)) throw new Error(`"${p.title}" has no background to pin — set one first`);
        // A picture is pinned because an unseamless one tiles into a grid of
        // its own edges, which is the one failure a person cannot debug.
        // Un-pinning it is phase 4, with that risk stated where it is chosen.
        if (groundOf(p) !== null && opts.moves) {
          throw new Error("a picture of your own stays pinned — a ground that repeats shows its own seams");
        }
        await sendOp(ctx, p.id, {
          type: "project.update",
          patch: anchorPatch(opts.pinned ? "window" : "world"),
        });
        console.log(opts.pinned ? `${p.id}'s ground stays put` : `${p.id}'s ground travels with the canvas`);
        if (theme === undefined) return;
      }
      // No argument is a question, not a change: `isocan canvas background`
      // says what it is wearing, which is what a person types first.
      if (theme === undefined) {
        const picture = groundOf(p);
        if (picture !== null) {
          const worn = cursorOf(p);
          return console.log(
            `a picture of yours (${picture.slice(0, 12)}…), pinned` +
              (worn ? `, everyone pointing with a ${worn}` : "") +
              ` — ${toneClause(p)}`,
          );
        }
        const now = themeOf(p);
        if (now === null) return console.log(`none — ${THEMES.join(", ")} are the grounds it can wear, or --picture <file>`);
        return console.log(`${now} (${anchorOf(p) === "window" ? "stays put" : "moves with the canvas"}) — ${toneClause(p)}`);
      }
      if (theme !== "none" && !isTheme(theme)) {
        throw new Error(`not a background: ${theme} — ${THEMES.join(", ")}, none, or --picture <file>`);
      }
      await sendOp(ctx, p.id, {
        type: "project.update",
        patch: theme === "none" ? noThemePatch() : themePatch(theme),
      });
      console.log(
        theme === "none"
          ? `${p.id} is back to the dot grid`
          : `${p.id} wears ${theme}` +
              (isLiving(theme) ? " — a living ground: it moves under every cursor and settles when nothing moves (a still picture under reduced motion)" : ""),
      );
    }),
  );

canvas
  .command("archive [ref]")
  .description("Put a canvas away — it leaves the list and stays exactly where it was")
  .option("--undo", "bring it back to the list")
  .action(
    run(async (ref: string | undefined, opts: { undo?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (ref !== undefined) ctx.canvasRef = ref;
      const p = await resolveCanvas(ctx);
      /**
       * **Visibility, and nothing else** (#194). An archived canvas still
       * takes ops, still answers at its address, still serves a `view` link
       * as the deck, and agents parked on it never notice. Anything more
       * would make this a second kind of delete, and a second kind of delete
       * needs a second kind of undo.
       *
       * The instant comes from here rather than from a clock inside the
       * patch, so a test can choose it and both surfaces can agree on it.
       */
      const already = isShelved(p);
      if (opts.undo && !already) throw new Error(`"${p.title}" is not archived`);
      if (!opts.undo && already) {
        return console.log(`already archived ${p.id} (${shelvedAt(p)?.slice(0, 10)})`);
      }
      await sendOp(ctx, p.id, {
        type: "project.update",
        patch: opts.undo ? unshelvePatch() : shelvePatch(new Date().toISOString()),
      });
      console.log(
        opts.undo
          ? `${p.id} is back in the list`
          : `archived ${p.id} — \`isocan canvas ls --archived\` finds it, \`--undo\` brings it back`,
      );
    }),
  );

/**
 * **Let go of a copy whose home no longer has the canvas** (14 Oct 2026). The
 * daemon refuses, in words, a canvas that lives here and one its home still
 * answers for (`HOME_FORGET_ROUTE` in core). Recoverable: the copy is moved
 * aside, and moving it back brings it back as this machine's own canvas.
 */
canvas
  .command("forget <ref>")
  .description("Drop this machine's copy of a canvas its home no longer has (recoverable)")
  .action(
    run(async (ref: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const target = matchRef(await ctx.client.listCanvases(), ref);
      const { keptAt, restoreTo } = await ctx.client.forgetCanvas(target.id);
      const config = await readConfig(ctx.home);
      if (config.defaultProjectId === target.id) await writeConfig(ctx.home, {});
      if (ctx.json) return printJson({ canvasId: target.id, keptAt, restoreTo });
      console.log(`forgot ${target.id} — "${target.title}" is no longer listed here`);
      if (keptAt && restoreTo) {
        console.log(`  the copy is kept, not erased; to bring the canvas back as this machine's own,`);
        console.log(`  stop the daemon (\`isocan stop\`) and move ${keptAt} back to ${restoreTo}`);
      }
    }),
  );

canvas
  .command("rm [ref]")
  .alias("delete")
  .description("Delete a canvas (requires --force; not undoable)")
  .option("--force", "confirm deletion")
  .action(
    run(async (ref: string | undefined, opts: { force?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (ref !== undefined) ctx.canvasRef = ref;
      const p = await resolveCanvas(ctx);
      if (!opts.force) {
        throw new Error(`deleting "${p.title}" is not undoable — re-run with --force`);
      }
      await sendOp(ctx, p.id, { type: "project.delete" });
      const config = await readConfig(ctx.home);
      if (config.defaultProjectId === p.id) {
        await writeConfig(ctx.home, {});
      }
      // A marker left standing would quietly re-materialize the canvas on
      // the next mutating command — deleting the canvas unbinds the dir too.
      if (ctx.binding?.canvasId === p.id) {
        const removed = await removeMarker(ctx.binding.root, ctx.home).catch(() =>
          markerFile(ctx.binding!.root),
        );
        console.log(`(unbound ${ctx.binding.root} — removed ${removed})`);
      }
      console.log(`deleted canvas ${p.id} (recoverable by hand in deleted-projects/)`);
    }),
  );

program
  .command("use <ref>")
  .description("Bind this directory to a canvas (--home: set the home-wide fallback instead)")
  .option(
    "--home",
    "set the home-wide default, consulted only in directories not bound to a canvas",
  )
  .option("--force", "rebind a directory that already belongs to another canvas")
  .action(
    run(async (ref: string, opts: { home?: boolean; force?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      ctx.canvasRef = ref;
      const p = await resolveCanvas(ctx);
      if (opts.home) {
        await writeConfig(ctx.home, { ...(await readConfig(ctx.home)), defaultProjectId: p.id });
        console.log(`home default canvas: ${p.id} — "${p.title}"`);
        return;
      }
      const root = await bindableRoot(process.cwd(), ctx.home);
      if (!root) {
        throw new Error(
          "this directory cannot hold a binding (a home directory binds everything under it) — " +
            "`isocan use <ref> --home` sets the home-wide default instead",
        );
      }
      // The address, beside the id — the same promise `bindFresh` and the
      // session handshake write (offline-birth.md). Found while walking phase
      // 7.5's own outcome: with a home configured, binding by hand was the one
      // path that produced a marker naming no home, so a teammate cloning the
      // repo got "wherever the daemon reading this lives" for a canvas that
      // demonstrably lives somewhere. Absent still means that, and still has
      // to — every marker written before phase 6 lacks the key.
      //
      // **THIS canvas's home** (phase 10.3), not the birth default. The marker
      // is the assertion everything else in the phase reads back, so writing
      // "wherever the next canvas goes" into it for a canvas that lives
      // somewhere else would commit the disagreement that
      // `refuseHomeDisagreement` exists to refuse — to git, where a teammate
      // would clone it.
      /**
       * **Rebinding somebody else's directory is a choice, not a keystroke.**
       *
       * This overwrote the marker without a word. The marker is COMMITTED —
       * run `isocan use` in a repo a teammate bound and the file changes
       * under both of you, with the only evidence a line in `git status`
       * nobody was expecting. The web has refused this since the picker
       * shipped; the two surfaces simply disagreed, and the surface that was
       * right is the one whose gesture is cheapest.
       *
       * Adoption is NOT this case and is not touched: a marker already
       * naming this canvas is a fresh clone, and rewriting it changes
       * nothing (`bindVerdict`).
       */
      const claim = await readMarker(root, ctx.home);
      if (!opts.force && bindVerdict(claim, p.id) === "taken") {
        throw new Error(
          `${takenSentence(root, claim!)} — \`isocan use ${ref} --force\` rebinds it anyway`,
        );
      }
      const livesAt = (await ctx.homeOf(p.id)) ?? (ctx.client.direct ? ctx.client.base : null);
      const file = await writeMarker(
        root,
        {
          canvasId: p.id,
          title: p.title,
          ...(livesAt ? { home: livesAt } : {}),
        },
        ctx.home,
      );
      await recordDir(ctx.home, root, p.id);
      // "Recognised" and "attached" are different facts about the world, so
      // the clone case says which one happened rather than claiming to have
      // changed a repo it did not touch.
      console.log(
        bindVerdict(claim, p.id) === "adopt"
          ? `this directory already meant "${p.title}" (${p.id}) — adopted via ${file}`
          : `this directory now means "${p.title}" (${p.id}) — bound via ${file}`,
      );
    }),
  );

// ---------- items ----------

/** Shared placement rule for new items: --at > --anchor > left of the
 * leftmost item > the origin. `--at` is a CHOSEN spot — naming coordinates
 * is pointing at them — and lands exactly there; the rest are computed and
 * may be tidied clear of what is already on the canvas (`Placement.chosen`). */
function placementFor(
  snapshot: CanvasSnapshotResponse,
  opts: { at?: string; anchor?: string; in?: string; cell?: string },
  /** The thing's size, when the caller knows it — what `--in` needs to find
   *  a spot inside the area that will hold it. */
  size?: { width: number; height: number },
): Placement {
  const grouped = groupPlacementFor(snapshot, opts);
  if (grouped) return grouped;
  if (opts.at) return { ...parseXY(opts.at), chosen: true };
  // `--in <area>`: the first clear spot inside the sheet, and CHOSEN, because
  // the search already found it clear and the daemon must not tidy it out
  // of the area (`core/area.ts`).
  if (opts.in) {
    const area = findArea(snapshot.canvas, opts.in);
    if (!area) throw new Error(`no area called "${opts.in}" — \`isocan area ls\` names them`);
    const want = size ?? { width: 0, height: 0 };
    // `--cell r,c`: one cell of the sheet's grid, counted from 1 at the
    // top-left — a note on Friday's test wall goes in the cell for that
    // person and that frame, and nowhere else.
    if (opts.cell) {
      const [row, col] = opts.cell.split(",").map((one) => Number(one.trim()));
      if (row === undefined || col === undefined || !Number.isInteger(row) || !Number.isInteger(col)) {
        throw new Error(`--cell wants row,col counted from 1, e.g. --cell 3,4 — got: ${opts.cell}`);
      }
      return { ...cellSpot(snapshot.canvas, area, row, col, want.width, want.height), chosen: true };
    }
    return { ...freeSpotIn(snapshot.canvas, area, want.width, want.height), chosen: true };
  }
  if (opts.cell) throw new Error("--cell needs --in <area>: a cell is a cell of a sheet's grid");
  if (opts.anchor) return { anchorItemId: resolveItem(snapshot, opts.anchor).id };
  const leftmost = Object.values(snapshot.canvas.items).reduce<Item | null>(
    (best, item) => (best === null || item.x < best.x ? item : best),
    null,
  );
  return leftmost ? { anchorItemId: leftmost.id } : { x: 0, y: 0 };
}

/**
 * One of a closed set, or a refusal that says what the set is.
 *
 * A typo must not silently become the default: `--style headin` quietly
 * rendering body text is a person believing they set something they did not,
 * and they will only find out by squinting at a canvas from far away — which
 * is the exact thing the ladder exists to fix.
 */
function pickOne<T extends string>(
  flag: string,
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  if (value === undefined) return fallback;
  const found = allowed.find((a) => a === value.toLowerCase());
  if (!found) throw new Error(`--${flag} must be one of: ${allowed.join(", ")} — got: ${value}`);
  return found;
}

/** A stored HTML write receives advisory evidence on both JSON and human paths. */
async function scoreScreenOnArrival(ctx: Ctx, canvasId: string, itemId: string, mimeType: string): Promise<DesignAuditEvidence | undefined> {
  if (mimeType !== "text/html") return undefined;
  return readDesignAuditAdvisory(() => readDesignAudit(ctx, canvasId, { itemIds: [itemId] }));
}

/** Output stays on stderr after the successful write's ordinary receipt. */
function printArrivalAudit(audit: DesignAuditEvidence | undefined): void {
  if (!audit) return;
  if (audit.status === "unavailable") { console.error(`note: saved; design audit unavailable: ${audit.reason}`); return; }
  if (designAuditFails(audit.report)) {
    console.error("note: saved; design audit is advisory:");
    printDesignAudit(audit.report, console.error);
  }
}

/**
 * **Past a point, the note stops asking and starts refusing** (8 Sep 2026).
 *
 * `noteMissingDesignSystem` below has printed a courtesy line since the
 * feature landed, and measured across six live canvases it changed nothing:
 * 37 of 61 screens sit on a canvas with no design system, one of them at 24
 * screens. That is the same failure the size gate had before it was split —
 * *"seven raises teach somebody to edit a number without reading it"* — and it
 * takes the same fix, in the same two halves: **a creep asks, a jump blocks.**
 *
 * The refusal is deliberately placed BEFORE `uploadBlob`. Refusing after the
 * bytes are stored would leave an orphan blob for a screen that was never
 * added, and a gate whose failure mode is litter is a gate somebody disables.
 *
 * Only screens, and only `text/html` — the one thing on a canvas a design
 * system governs. A note, a picture and a drawing are not designs to be
 * consistent with, and refusing them would make this a gate about uploading
 * rather than a gate about design.
 *
 * Three ways past it, and all three are the work rather than a way around it:
 * write one, derive one from what is already there, or say on the canvas that
 * this canvas does not want one. There is no flag: a flag leaves no trace, has
 * to be passed every time, and tells the next person nothing.
 */
async function refuseUnsystematisedScreen(
  ctx: Ctx, snapshot: CanvasSnapshotResponse,
  project: { id: string; title: string; properties?: Record<string, string> },
  placement: Placement, size: { width: number; height: number },
): Promise<void> {
  const canvas = snapshot.canvas;
  const point = resolvePlacement(canvas, placement, size.width, size.height, "chosen" in placement && !!placement.chosen);
  const containerId = (placement as Placement & { containerId?: string }).containerId;
  const scope = snapshot.project.groupMode === "groups" ? { groupId: containerId ?? null } : { at: { x: point.x + size.width / 2, y: point.y + size.height / 2 } };
  const linked = await linkedCanvasesOf(ctx, project.id, snapshot);
  const standing = designScopeStanding(canvas, Object.values(canvas.items).filter(item => itemKind(item) === "screen"), project, { ...scope, linked });
  if (standing.standing !== "overdue") return;
  throw new Error(
    `${project.title}: this target scope has ${standing.screenCount} screens without a governing design system, which is past ` +
      `${DESIGN_SYSTEM_LIMIT}. ${standing.selection.reason}\n` +
      "  ask for `/design-system`      derive one from the screens in this scope\n" +
      "  isocan design set <file>      write one you have (use --in for this scope)\n" +
      "  isocan design skip            record an exemption for this canvas",
  );
}

/**
 * **Say it at the moment it matters, not in a document.**
 *
 * The agent guide has always said to read the design system before building a
 * screen. A norm in a guide is a rule somebody has to remember, and an agent
 * that has just uploaded its second screen is exactly who has not.
 *
 * So the canvas says so, once, where the work happened — after the screen
 * lands, never instead of it. It does not refuse and it does not ask a
 * question: the screen is already made, and by the second one the choices are
 * already made too. What is missing is only the writing down, and the honest
 * version of that is derived from these screens rather than invented.
 *
 * On stderr, so a caller parsing stdout is unaffected, and silent under
 * `--json` for the same reason. Best-effort throughout — a canvas that cannot
 * be read is not a reason to fail an upload that already succeeded.
 */
async function noteMissingDesignSystem(ctx: Ctx, canvasId: string): Promise<void> {
  if (ctx.json) return;
  try {
    const snapshot = await ctx.client.snapshot(canvasId);
    const screens = Object.values(snapshot.canvas.items).filter(item => itemKind(item) === "screen");
    const standing = designScopeStanding(snapshot.canvas, screens, snapshot.project, { linked: await linkedCanvasesOf(ctx, canvasId, snapshot) });
    if (standing.standing === "fine") return;
    console.error(
      `note: ${standing.uncoveredIds.length} screens here have no governing design system. ` +
        "`/design-system` derives one from what these screens already do; " +
        "`isocan design set <file>` writes one you have.",
    );
  } catch {
    // Noticing is a courtesy. It must never be the reason a command fails.
  }
}

/** --size WxH, or the given default. */
function sizeFor(
  size: string | undefined,
  fallback: { width: number; height: number },
): { width: number; height: number } {
  if (!size) return fallback;
  const match = size.match(/^(\d+)x(\d+)$/);
  if (!match) throw new Error(`--size expects WxH, got: ${size}`);
  return { width: Number(match[1]), height: Number(match[2]) };
}

interface NamedFaceOptions {
  wireframe?: string;
  midFi?: string;
  hiFi?: string;
  prototype?: string;
}

function namedFacePaths(opts: NamedFaceOptions): Partial<Record<NamedFaceId, string>> {
  const out: Partial<Record<NamedFaceId, string>> = {};
  if (opts.wireframe) out.wireframe = opts.wireframe;
  if (opts.midFi) out["mid-fi"] = opts.midFi;
  if (opts.hiFi) out["hi-fi"] = opts.hiFi;
  if (opts.prototype) out.prototype = opts.prototype;
  return out;
}

async function uploadNamedFaces(
  ctx: Ctx,
  canvasId: string,
  opts: NamedFaceOptions,
): Promise<Partial<Record<NamedFaceId, VisualFace>> | undefined> {
  const pathsByFace = namedFacePaths(opts);
  const entries = NAMED_FACE_IDS.filter((id) => pathsByFace[id] !== undefined);
  if (!entries.length) return undefined;
  const faces: Partial<Record<NamedFaceId, VisualFace>> = {};
  for (const faceId of entries) {
    const filePath = pathsByFace[faceId]!;
    const raw = await fs.readFile(filePath);
    const filename = path.basename(filePath);
    const mimeType = mimeFor(filename);
    let data = raw;
    if (mimeType === "text/html") {
      const inlined = await inlineHtmlAssets(filePath, raw.toString("utf8"));
      data = Buffer.from(inlined, "utf8");
    } else if (mimeType === "text/markdown") {
      const inlined = await inlineMarkdownAssets(filePath, raw.toString("utf8"));
      data = Buffer.from(inlined, "utf8");
    }
    const uploaded = await ctx.client.uploadBlob(canvasId, data, mimeType, filename);
    faces[faceId] = {
      blobHash: uploaded.blobHash,
      mimeType,
      filename,
      size: uploaded.size,
    };
  }
  return faces;
}

function parseFaceChoice(raw: string): ItemFaceId {
  if (raw === "source" || raw === "visual" || isNamedFaceId(raw)) return raw;
  throw new Error(`--face expects wireframe, mid-fi, hi-fi, prototype, visual, or source — got: ${raw}`);
}

program
  .command("add <thing>")
  .description("Bring something onto the canvas — a file from disk, a live site, a Google Doc, or a canvas — read from what you give it")
  .option("--as <kind>", "read the thing as this kind: file, site, doc, or canvas (default: what it looks like)")
  .option("--at <x,y>", "place at world coordinates")
  .option("--anchor <item>", "place to the left of this item")
  .option("--in <group>", "insert into this group; legacy canvases use the existing area")
  .option("--cell <row,col>", "with --in: one cell of the sheet's grid, counted from 1 at the top-left")
  .option("--size <WxH>", "display size, e.g. 480x360")
  .option("--title <title>")
  .option("-d, --description <text>")
  .option("--prop <k=v>", "set a property (repeatable)", collectProp, {})
  .option(
    "--drawing",
    "an SVG you drew: lands as ink (no card, no titlebar) like the web app's Pen",
  )
  .option(
    "--visual <file>",
    "companion visualizer file to render on the canvas (e.g. design-system.html for design.md)",
  )
  .option("--wireframe <file>", "attach a wireframe face file to this item")
  .option("--mid-fi <file>", "attach a mid-fi face file to this item")
  .option("--hi-fi <file>", "attach a hi-fi face file to this item")
  .option("--prototype <file>", "attach a prototype face file to this item")
  .option("--face <face>", "initial active face (wireframe, mid-fi, hi-fi, prototype, visual, source)")
  .action(
    run(
      async (
        file: string,
        opts: {
          as?: string;
          at?: string;
          anchor?: string;
          in?: string;
          cell?: string;
          size?: string;
          title?: string;
          description?: string;
          prop: Record<string, string>;
          drawing?: boolean;
          visual?: string;
          wireframe?: string;
          midFi?: string;
          hiFi?: string;
          prototype?: string;
          face?: string;
        },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        /**
         * **One verb reads what it is given** — the terminal's half of the
         * one Add door (`web/components/AddPopover.tsx`), through the same
         * classifier (`core/addable.ts`) so the two cannot disagree about a
         * paste. A path that exists is a file; otherwise a Google Doc
         * address is a document, a canvas address or one of this home's
         * canvases is a card, any other address is a site. `--as` overrides
         * the guess. `browse`, `gdoc add` and `canvas place` remain as the
         * same acts by their older names.
         */
        const as = opts.as as AddKind | undefined;
        if (as !== undefined && !["file", "site", "doc", "canvas"].includes(as)) {
          throw new Error(`--as expects file, site, doc or canvas — not ${opts.as}`);
        }
        const isFile = as === "file" || (as === undefined && existsSync(file));
        if (!isFile) {
          const canvases = await ctx.client.listCanvases();
          const here = await resolveCanvas(ctx).catch(() => null);
          const read = classifyAddable(file, canvases, here?.id);
          const kind = as ?? (read.kind === "doc" || read.kind === "site" || read.kind === "canvas" ? read.kind : null);
          if (kind === "doc") {
            const id = googleDocId(file);
            if (!id) throw new Error(`not a Google Doc address: ${file}`);
            return addGoogleDocItem(ctx, id, opts);
          }
          if (kind === "site") return addSiteItem(ctx, file, opts);
          if (kind === "canvas") return placeCanvasItem(ctx, file, opts);
          throw new Error(
            `nothing to add: "${file}" is not a file here, not an address, and not one of this home's canvases` +
              (read.kind === "search" ? " (several canvases start with it — say more of the name, or its id)" : "") +
              ". `isocan add --as file|site|doc|canvas <thing>` says which you meant.",
          );
        }
        // `add` can start an empty canvas, so it may bind this directory to
        // a fresh canvas when nothing else answers (#60).
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
        const rawSource = await fs.readFile(file);
        const filename = path.basename(file);
        const mimeType = mimeFor(filename);
        if (opts.drawing && mimeType !== DRAWING_MIME) {
          throw new Error(`--drawing needs an SVG; ${filename} is ${mimeType}`);
        }
        const plannedSize = sizeFor(opts.size, defaultSize(mimeType));
        const plannedPlacement = mimeType === "text/html" ? placementFor(snapshot, opts, plannedSize) : undefined;
        if (plannedPlacement) await refuseUnsystematisedScreen(ctx, snapshot, p, plannedPlacement, plannedSize);
        await narrate(ctx, p.id, { status: `adding ${truncate(filename, 24)}…` });

        // Check if there is a distinct visual face (explicit --visual, or HTML with inlined assets)
        let visualFace: VisualFace | undefined;
        if (opts.visual) {
          const visRaw = await fs.readFile(opts.visual);
          const visFilename = path.basename(opts.visual);
          const visMime = mimeFor(visFilename);
          let visData = visRaw;
          if (visMime === "text/html") {
            const inlined = await inlineHtmlAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          } else if (visMime === "text/markdown") {
            const inlined = await inlineMarkdownAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          }
          const visUpload = await ctx.client.uploadBlob(p.id, visData, visMime, visFilename);
          visualFace = {
            blobHash: visUpload.blobHash,
            mimeType: visMime,
            filename: visFilename,
            size: visUpload.size,
          };
        } else if (mimeType === "text/html" || mimeType === "text/markdown") {
          const inlined = await (mimeType === "text/markdown" ? inlineMarkdownAssets : inlineHtmlAssets)(file, rawSource.toString("utf8"));
          if (inlined !== rawSource.toString("utf8")) {
            const inlinedData = Buffer.from(inlined, "utf8");
            const visUpload = await ctx.client.uploadBlob(p.id, inlinedData, mimeType, filename);
            visualFace = {
              blobHash: visUpload.blobHash,
              mimeType,
              filename,
              size: visUpload.size,
            };
          }
        }

        const upload = await ctx.client.uploadBlob(p.id, rawSource, mimeType, filename);
        const faces = await uploadNamedFaces(ctx, p.id, opts);
        const chosenFace = opts.face !== undefined ? parseFaceChoice(opts.face) : undefined;

        const visualFileProp = opts.visual ? cleanFilePath(opts.visual) ?? path.basename(opts.visual) : undefined;
        const sourcePath = cleanFilePath(path.relative(process.cwd(), path.resolve(file)));
        const fileProp = opts.visual ? cleanFilePath(file) ?? path.basename(file) : undefined;
        // `kind=drawing` is the convention the web app's Pen writes, and what
        // both clients read to render ink without a card (core/drawing.ts).
        const properties = {
          ...(sourcePath ? { [SOURCE_PATH_PROP]: sourcePath } : {}),
          ...opts.prop,
          ...(fileProp && !opts.prop[FILE_PROP] ? { [FILE_PROP]: fileProp } : {}),
          ...(visualFileProp ? { [VISUAL_FILE_PROP]: visualFileProp } : {}),
          ...(chosenFace ? { [FACE_PROP]: chosenFace } : {}),
          /** A drawing added from the terminal is handed an SVG rather than
           *  strokes, so the colour is read back out of the markup — see
           *  `inkFromSvg`. Ink this canvas did not draw reads as nothing and
           *  the drawing stays colourless, which is the honest answer. */
          ...(opts.drawing ? drawingProperties(inkFromSvg(rawSource.toString("utf8"))) : {}),
        };

        // Ink knows where it goes. A drawing's viewBox IS its world box — that
        // is the invariant the Pen writes and `merge` reads back — so unless
        // you say otherwise, ink lands on the coordinates it was drawn at
        // rather than at the next free slot in a default-sized card. Without
        // this, an agent's strokes appear somewhere other than where they say
        // they are, and two of them cannot be merged into one honest picture.
        const inkBox =
          opts.drawing && opts.at === undefined && opts.size === undefined
            ? drawingViewBox(rawSource.toString("utf8"))
            : null;
        const { width, height } = inkBox
          ? {
              width: Math.ceil(inkBox.maxX) - Math.floor(inkBox.minX),
              height: Math.ceil(inkBox.maxY) - Math.floor(inkBox.minY),
            }
          : sizeFor(opts.size, defaultSize(mimeType));
        // Ink is not `chosen` and needs no flag: it is where the pen drew
        // it, meaningful by kind (`positionIsMeaningful`). Everything else
        // goes through `placementFor`, where `--at` is the chosen case.
        const placement = inkBox
          ? (groupPlacementFor(snapshot, { ...opts, at: `${Math.floor(inkBox.minX)},${Math.floor(inkBox.minY)}` }) ?? { x: Math.floor(inkBox.minX), y: Math.floor(inkBox.minY) })
          : plannedPlacement ?? placementFor(snapshot, opts, { width, height });
        const itemId = newItemId();
        const versionId = newVersionId();
        const result = await sendOp(ctx, p.id, {
          type: "item.add",
          itemId,
          version: {
            id: versionId,
            blobHash: upload.blobHash,
            mimeType,
            filename,
            size: upload.size,
            ...(visualFace ? { visual: visualFace } : {}),
            ...(faces ? { faces } : {}),
          },
          width,
          height,
          placement,
          ...(opts.title !== undefined ? { title: opts.title } : opts.drawing ? { title: DRAWING_TITLE } : {}),
          ...(opts.description !== undefined ? { description: opts.description } : {}),
          ...(Object.keys(properties).length > 0 ? { properties } : {}),
        });
        const placed = insertionReceiptPlacement(result.envelope.op, itemId);
        const audit = await scoreScreenOnArrival(ctx, p.id, itemId, mimeType);
        if (ctx.json) return printJson({ itemId, versionId, blobHash: upload.blobHash, placement: placed, ...(audit ? { audit } : {}) });
        console.log(`added ${itemId} (${filename}) at ${placed.x},${placed.y}`);
        await noteMissingDesignSystem(ctx, p.id);
        printArrivalAudit(audit);
      },
    ),
  );

program
  .command("inline <file>")
  .description("Inline referenced local images in an HTML or Markdown file as base64 data URIs")
  .option("-o, --output <file>", "write to output file instead of stdout")
  .action(
    run(async (file: string, opts: { output?: string }) => {
      const raw = await fs.readFile(file, "utf8");
      const filename = path.basename(file);
      const mimeType = mimeFor(filename);
      const inlined =
        mimeType === "text/markdown"
          ? await inlineMarkdownAssets(file, raw)
          : await inlineHtmlAssets(file, raw);
      if (opts.output) {
        await fs.writeFile(opts.output, inlined, "utf8");
        console.error(`Wrote inlined file to ${opts.output}`);
      } else {
        process.stdout.on("error", (err: any) => {
          if (err?.code === "EPIPE") process.exit(0);
        });
        process.stdout.write(inlined);
      }
    }),
  );

/**
 * **Do the bytes agree with the ops?**
 *
 * An item replicates; the bytes it names do not follow on their own — they
 * are pushed by hand when the item is made. Anything that stops that push
 * leaves a teammate holding the item, its title and its version, with "blob
 * not found" where the screen should be, and it never heals, because nothing
 * ever looks.
 *
 * It was reported that way and could not be answered from either machine:
 * a local read is served from the local copy, so the one question that
 * mattered — are the bytes AT THE HOME — had no way to be asked. The fix was
 * a hand re-upload and the confirmation was somebody else's reload, which is
 * a guess that happened to work.
 */
/**
 * **Copy items — the durable act behind the app's ⌘C/⌘V.**
 *
 * The clipboard is a UI idea and stays one: it is local, it is per-tab, and
 * nothing about it belongs on the wire. What both surfaces share is what
 * actually happens when you paste — new items, made from the old ones,
 * arranged the way they were. So the CLI has the ACT, not the clipboard, and
 * the two produce the same ops.
 *
 * Across canvases the bytes have to travel: a blob is addressed per canvas,
 * so a copy into another canvas re-uploads it there. Content addressing makes
 * that cheap to be right about — the same bytes hash the same on both sides,
 * so a canvas that already holds them gains nothing new.
 */
/**
 * **Say something in the Chat, in one command.**
 *
 * The Chat is the canvas's own conversation and the channel every parked
 * agent hears — `wait` wakes on anything landing there with no @-mention —
 * and it is also, in the app, the thing that raises a toast on somebody's
 * screen. So "notify the human" and "post to the Chat" are the same act, and
 * this is that act with the ceremony removed.
 *
 * The ceremony was the problem. Posting to the Chat meant knowing the main
 * thread's id: `comment main` to find it, then `comment reply <thr>` to
 * speak. `comment reply main` does not resolve. So an agent with something to
 * announce reached for `comment add`, which is a PIN — a thing stuck to a
 * spot on the canvas — and a canvas collected pins for announcements that
 * were never about anywhere in particular.
 *
 * On a canvas with no Chat yet, the first message births it, exactly as the
 * app's own `postToMain` does. Its coordinates are only where the pin would
 * land if the channel were ever demoted, and this end has no viewport to
 * offer, so they are the origin and say so.
 */
program
  .command("notify <message...>")
  .alias("say")
  .description("Say something in the Chat — every parked agent hears it, and the human sees it")
  .option("--item <ref...>", "items this is about, carried so a reader can act on them")
  .option("--in <group>", "attach this group and its complete subtree as frozen context")
  .option("--include-excluded", "explicitly include excluded context in this request")
  .action(
    run(async (words: string[], opts: { item?: string[]; in?: string; includeExcluded?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const body = words.join(" ");
      const main = mainThread(snapshot.canvas);
      const comment = await newComment(ctx, p.id, snapshot, body, { items: opts.item, in: opts.in, includeExcluded: opts.includeExcluded });
      if (main) {
        const receipt = await sendOp(ctx, p.id, { type: "thread.reply", threadId: main.id, comment });
        if (ctx.json) return printJson({ threadId: main.id, commentId: comment.id, ...contextReceipt(receipt) });
        console.log(`said in the Chat: ${body}`);
        return;
      }
      const threadId = newThreadId();
      const receipt = await sendOp(ctx, p.id, {
        type: "thread.create",
        threadId,
        x: 0,
        y: 0,
        anchorItemId: null,
        main: true,
        comment,
      });
      if (ctx.json) return printJson({ threadId, commentId: comment.id, created: true, ...contextReceipt(receipt) });
      console.log(`started the Chat, and said: ${body}`);
    }),
  );

program
  .command("ask <question...>")
  .description("Ask the person a question and stop — the canvas shows you as waiting")
  .option("--item <item>", "pin the question to a thing, instead of the Chat")
  .option("--in <group>", "attach this group and its complete subtree as frozen context")
  .option("--include-excluded", "explicitly include excluded context in this request")
  .action(
    run(async (words: string[], opts: { item?: string; in?: string; includeExcluded?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const question = words.join(" ").trim();
      if (question === "") throw new Error("ask what?");

      /**
       * **`/ask` is the wire format, and it belongs to core.**
       *
       * `openAsk` reads a comment body for `^/ask`, and that derivation is
       * what puts an agent in the roster's `blocked` tier and prints *asked*
       * beside its name in the tray. Writing the prefix here rather than
       * asking the person to type it is the whole point of the verb: the
       * state is a consequence of the words, so the words must be exact.
       *
       * Left alone if it is already there, so `isocan ask "/ask …"` — which
       * somebody who has read the guide will type — does not become
       * `/ask /ask …` and fail to parse as anything.
       */
      const body = question.startsWith("/ask") ? question : `/ask ${question}`;
      const comment = await newComment(ctx, p.id, snapshot, body, { in: opts.in, includeExcluded: opts.includeExcluded });

      if (opts.item) {
        // A question about one thing belongs on that thing, where somebody
        // looking at it will find it — `itemThread` is the same rule ⇧C uses,
        // so this reopens the item's conversation rather than starting a
        // second one beside it.
        const item = resolveItem(snapshot, opts.item);
        const existing = itemThread(snapshot.canvas, item.id);
        if (existing) {
          const receipt = await sendOp(ctx, p.id, { type: "thread.reply", threadId: existing.id, comment });
          if (ctx.json) return printJson({ threadId: existing.id, commentId: comment.id, ...contextReceipt(receipt) });
          console.log(`asked on "${item.title}" — parked until somebody answers`);
          return;
        }
        const threadId = newThreadId();
        const { x, y } = anchorOffset(item);
        const receipt = await sendOp(ctx, p.id, {
          type: "thread.create",
          threadId,
          x,
          y,
          anchorItemId: item.id,
          comment,
        });
        if (ctx.json) return printJson({ threadId, commentId: comment.id, created: true, ...contextReceipt(receipt) });
        console.log(`asked on "${item.title}" — parked until somebody answers`);
        return;
      }

      const main = mainThread(snapshot.canvas);
      if (main) {
        const receipt = await sendOp(ctx, p.id, { type: "thread.reply", threadId: main.id, comment });
        if (ctx.json) return printJson({ threadId: main.id, commentId: comment.id, ...contextReceipt(receipt) });
        console.log("asked in the Chat — parked until somebody answers");
        return;
      }
      const threadId = newThreadId();
      const receipt = await sendOp(ctx, p.id, {
        type: "thread.create",
        threadId,
        x: 0,
        y: 0,
        anchorItemId: null,
        main: true,
        comment,
      });
      if (ctx.json) return printJson({ threadId, commentId: comment.id, created: true, ...contextReceipt(receipt) });
      console.log("asked in the Chat — parked until somebody answers");
    }),
  );

program
  .command("copy <items...>")
  .description("Copy items — beside themselves, or into another canvas with --to")
  .option("--to <canvas>", "copy into this canvas instead of beside the originals")
  .option("--at <x,y>", "where the copy goes (default: clear ground beside the originals)")
  .option("--in <group>", "destination group (or legacy sheet)")
  .option("--cell <row,column>", "place the complete copied arrangement in a destination grid cell")
  .option("--dry-run", "validate group copy and report geometry without uploads or writes")
  .option("--handin", "and hand them in for the phase running where they land — a desk's bell")
  .action(
    run(async (items: string[], opts: { to?: string; at?: string; in?: string; handin?: boolean; cell?: string; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: from, snapshot } = await canvasAndSnapshot(ctx);
      const sources = items.map((ref) => resolveItem(snapshot, ref));
      // `--to` names a canvas the way every other ref does; without it the
      // copies land beside their originals.
      const target = opts.to
        ? matchRef(await ctx.client.listCanvases(), opts.to)
        : from;
      const sameCanvas = target.id === from.id;
      // The arrangement is placed against the canvas the copies LAND on —
      // beside the originals when that is the same one, on clear ground when
      // it is not.
      const destinationSnapshot = sameCanvas ? snapshot : await ctx.client.snapshot(target.id);
      const into = destinationSnapshot.canvas;
      const groupMode = destinationSnapshot.project.groupMode === "groups";
      /**
       * `--in <sheet>`: each copy takes the first clear spot on the sheet,
       * the search seeing the ones before it land — a hand-in from a desk is
       * this, and a wall that arrives together needs every sketch on the
       * sheet, not one on it and five nudged off. `--handin` stamps them for
       * the phase running on the canvas they land on, so a desk's bell is
       * one command.
       */
      const sheet = opts.in === undefined ? null : groupMode ? resolveCanvasGroupRef(into, opts.in, true) : findArea(into, opts.in);
      if (opts.in !== undefined && !sheet) {
        throw new Error(`no area called "${opts.in}" on "${target.title}" — \`isocan area ls\` there names them`);
      }
      const running = opts.handin ? sprintState(into) : null;
      if (opts.handin && !running) {
        throw new Error(`no sprint is running on "${target.title}" — nothing to hand in for`);
      }
      if (groupMode) {
        const receipt = await new CanvasHandle(ctx, from).copy(items, {
          to: target.id, in: opts.in, ...(opts.at ? { at: parseXY(opts.at) } : {}),
          ...(opts.cell ? { cell: parseGroupCell(opts.cell) } : {}), dryRun: opts.dryRun,
          ...(running ? { properties: handInPatch(running.phase.name).properties as Record<string, string> } : {}),
        });
        if (ctx.json) return printJson({ ...receipt, items: receipt.changes.filter((row) => row.boxBefore === null && row.state === "live").map((row) => row.itemId), canvasId: target.id, ...(running ? { handedInFor: running.phase.name } : {}) });
        return reportCanvasGroup(ctx, receipt);
      }
      if (sources.some(isGroupItem)) throw new Error("a group hierarchy needs a group-enabled destination canvas");
      if (opts.dryRun || opts.cell) throw new Error("--dry-run and --cell copy require a group-enabled destination canvas");
      let placements: { item: Item; x: number; y: number }[];
      let targetAreaResize: { width: number; height: number } | null = null;
      if (sheet && !groupMode) {
        let occupied = into;
        placements = [];
        let currentSheet = sheet;
        for (const item of sources) {
          const spot = freeSpotIn(occupied, currentSheet, item.width, item.height);
          placements.push({ item, ...spot });
          if (spot.resizedArea) {
            currentSheet = { ...currentSheet, width: spot.resizedArea.width, height: spot.resizedArea.height };
            targetAreaResize = spot.resizedArea;
          }
          occupied = {
            ...occupied,
            items: {
              ...occupied.items,
              [sheet.id]: currentSheet,
              [`pending_${placements.length}`]: { ...item, ...spot },
            },
          };
        }
      } else {
        placements = duplicatePlacements(into, sources, opts.at ? parseXY(opts.at) : undefined);
      }
      // One copy is one act: eight items land as eight ops under one id, and
      // one ⌘Z takes them all back. See `LogEntry.group`.
      const group = newGroupId();
      if (sheet && targetAreaResize) {
        await sendOp(
          ctx,
          target.id,
          { type: "item.resize", itemId: sheet.id, width: targetAreaResize.width, height: targetAreaResize.height },
          group,
        );
      }
      const made: string[] = [];
      for (const { item, x, y } of placements) {
        const version = item.versions.find((v) => v.id === item.currentVersionId);
        if (!version) continue;
        let blobHash = version.blobHash;
        if (!sameCanvas) {
          // Blobs are addressed per canvas, so the bytes have to be put where
          // the new item will look for them.
          const bytes = await ctx.client.downloadBlob(from.id, version.blobHash);
          const up = await ctx.client.uploadBlob(target.id, bytes, version.mimeType, version.filename);
          blobHash = up.blobHash;
        }
        const itemId = newItemId();
        await sendOp(ctx, target.id, {
          type: "item.add",
          itemId,
          version: {
            id: newVersionId(),
            blobHash,
            mimeType: version.mimeType,
            filename: version.filename,
            size: version.size,
          },
          width: item.width,
          height: item.height,
          // `--at` chose the spot, and so did a sheet's search: the copies
          // stay where they were put.
          placement: { x, y, ...(opts.at || sheet ? { chosen: true } : {}) },
          ...(groupMode ? { containerId: sheet?.id ?? (sameCanvas ? item.containerId ?? null : null), groupPlacement: opts.at ? "exact" as const : "auto" as const } : {}),
          title: item.title,
          ...(item.description ? { description: item.description } : {}),
          properties: {
            ...copyProperties(item, { sameCanvas }),
            ...(running ? handInPatch(running.phase.name).properties : {}),
          },
        }, group);
        made.push(itemId);
      }
      if (ctx.json) return printJson({ items: made, canvasId: target.id, ...(running ? { handedInFor: running.phase.name } : {}) });
      const where = sheet
        ? `onto "${sheet.title}"${sameCanvas ? "" : ` in "${target.title}"`}`
        : sameCanvas
          ? "beside the originals"
          : `into "${target.title}"`;
      console.log(`copied ${made.length} item${made.length === 1 ? "" : "s"} ${where}${running ? `, handed in for ${running.phase.name}` : ""}`);
      for (const id of made) console.log(`  ${id}`);
    }),
  );

program
  .command("blobs")
  .description("Check that this canvas's bytes reached its home — and send the ones that did not")
  .option("--push", "upload the blobs the home is missing")
  .action(
    run(async (opts: { push?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p } = await canvasAndSnapshot(ctx);
      const report = await ctx.client.reconcileBlobs(p.id, opts.push === true);
      if (ctx.json) return printJson(report);
      if (report.home === null) {
        console.log("this canvas lives here — its bytes are already where they belong");
        return;
      }
      console.log(`home     ${report.home}`);
      console.log(`checked  ${report.checked} blob${report.checked === 1 ? "" : "s"}`);
      if (report.unknown.length > 0) {
        // Never counted as missing and never pushed: a home that cannot be
        // reached has not said these are absent.
        console.log(`unknown  ${report.unknown.length} — the home did not answer about these`);
      }
      if (report.missing.length === 0) {
        console.log("missing  none — every blob this canvas names is at its home");
        return;
      }
      console.log(`missing  ${report.missing.length}`);
      for (const hash of report.missing) console.log(`         ${hash}`);
      if (report.pushed.length > 0) {
        console.log(`pushed   ${report.pushed.length} — re-check to confirm they landed`);
      } else {
        console.log("         `isocan blobs --push` sends them");
      }
    }),
  );

program
  .command("text [words...]")
  .description("Type words onto the canvas as a text node — chromeless, editable, and a real .md")
  // Markdown starts lines with `-`, and so do options, so a bullet typed as
  // an argument is read as a flag. `--` is the shell's own answer to that and
  // works today; `-f -` is the better door for anything with more than one
  // line in it, since arguments join with spaces the way `echo` does.
  .addHelpText(
    "after",
    "\nMulti-line markdown goes in on stdin, where nothing has to be escaped:\n" +
      "  printf '## Standup\\n- shipped\\n' | isocan text -f -\n" +
      "Words are joined with spaces, so a bullet given as an argument needs `--`\n" +
      "first: isocan text -- '- shipped'\n",
  )
  .option("--at <x,y>", "place at world coordinates")
  .option("--anchor <item>", "place to the left of this item")
  .option("--in <group>", "insert into this group; legacy canvases use the existing area")
  .option("--cell <row,col>", "with --in: one cell of the sheet's grid, counted from 1 at the top-left")
  .option("--size <WxH>", "display size (default: measured from the words)")
  .option("--title <title>", "what it is called (default: its first line)")
  .option("-f, --file <path>", "take the words from a file, or `-` for stdin")
  .option(
    "--style <step>",
    "S | M | L | XL (or body | heading | title | display) — how far out it stays readable",
  )
  .option("--face <face>", "sans | mono | serif | hand")
  .option("--paper <colour>", "yellow | pink | blue | green | grey — a post-it rather than a caption")
  .option(
    "--color <colour>",
    `${TEXT_COLOURS.join(" | ")} | #rrggbb | auto — the words' colour; a name adapts to light and dark`,
  )
  .option("--font <name>", `a named font, which brings its face: ${TEXT_FONTS.map((f) => f.name).join(", ")}`)
  .action(
    run(
      async (
        words: string[],
        opts: {
          at?: string;
          anchor?: string;
          size?: string;
          title?: string;
          file?: string;
          style?: string;
          face?: string;
          paper?: string;
          color?: string;
          font?: string;
        },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
        /**
         * The same thing the web app's Text tool makes: an ordinary
         * `item.add` whose blob is markdown, marked `kind=text` so both
         * clients draw it as words on the canvas rather than as a card
         * (core/textnode.ts). No new op, and stripping the property leaves an
         * ordinary markdown item rather than something broken.
         *
         * Words as a rest argument so `isocan text ship on friday` works
         * without quoting, which is how anybody types it the first time;
         * `--file -` is the door for a paragraph an agent has already
         * composed, where shell quoting is the enemy.
         */
        const body =
          opts.file !== undefined
            ? (opts.file === "-"
                ? await new Promise<string>((resolve, reject) => {
                    let text = "";
                    process.stdin.setEncoding("utf8");
                    process.stdin.on("data", (chunk) => (text += chunk));
                    process.stdin.on("end", () => resolve(text));
                    process.stdin.on("error", reject);
                  })
                : await fs.readFile(opts.file, "utf8"))
            : words.join(" ");
        if (body.trim() === "") {
          throw new Error("nothing to say — pass words, or --file <path> (or `-` for stdin)");
        }
        await narrate(ctx, p.id, { status: `writing ${truncate(textTitle(body), 24)}…` });
        const upload = await ctx.client.uploadBlob(
          p.id,
          Buffer.from(body, "utf8"),
          TEXT_MIME,
          TEXT_FILENAME,
        );
        // Measured from the words when nobody said otherwise: a note that
        // lands in a default card is a note somebody has to resize before
        // they can read it.
        // The ladder step decides the world size of the words and the column
        // they wrap in; `--size` still overrides the box outright.
        // The bar says S / M / L / XL and the property says body / heading /
        // title / display; both are accepted here, resolved by the one map
        // in core, so what a person read on the screen is a word the
        // terminal takes.
        const style = pickOne(
          "style",
          opts.style === undefined ? undefined : (textStyleFrom(opts.style) ?? opts.style),
          TEXT_STYLES,
          "body",
        );
        const face = pickOne("face", opts.face, TEXT_FACES, "sans");
        /**
         * Paper starts SQUARE rather than measured, and that is the point of
         * it: a post-it will not hold an essay, so it holds an idea. A note
         * measured to its words is a text node with a background — the shape
         * would be doing no work. `--size` still overrides, like everywhere.
         */
        const paper = opts.paper === undefined ? null : pickOne("paper", opts.paper, PAPERS, "yellow");
        /**
         * Colour and font through core's doors, so the terminal takes exactly
         * the words the bar offers (`core/textcolour.ts`). A NAMED colour is
         * adapted per theme — per ground, on a canvas with a ground of its own —
         * and warns only where no shade of it can read; a hex is drawn exactly,
         * so it is measured here against the ground this canvas actually has
         * (both app grounds on the dot grid) and said out loud.
         * The font's width is in the box below — the estimate is all the CLI
         * has, and lesson #94 is what a font without one does.
         */
        const colour = opts.color === undefined ? null : textColourChoice(opts.color);
        const font = opts.font === undefined ? null : textFontChoice(opts.font);
        const warnings = textColourWarnings(colour, paper, p);
        const { width, height } = sizeFor(
          opts.size,
          paper === null ? textBox(body, style, face, font) : { width: PAPER_SIZE, height: PAPER_SIZE },
        );
        const itemId = newItemId();
        const result = await sendOp(ctx, p.id, {
          type: "item.add",
          itemId,
          version: {
            id: newVersionId(),
            blobHash: upload.blobHash,
            mimeType: TEXT_MIME,
            filename: TEXT_FILENAME,
            size: upload.size,
          },
          width,
          height,
          placement: placementFor(snapshot, opts, { width, height }),
          title: opts.title ?? textTitle(body),
          // Defaults are written as ABSENCE, so a plain `isocan text` makes
          // the byte-identical item the web's plain Text tool makes — by the
          // one spelling both surfaces call (`textLookProperties`).
          properties: textLookProperties({ style, face, paper, colour, font }),
        });
        const placed = insertionReceiptPlacement(result.envelope.op, itemId);
        if (ctx.json) {
          return printJson({
            itemId,
            placement: placed,
            title: opts.title ?? textTitle(body),
            ...(warnings.length ? { warnings } : {}),
          });
        }
        for (const warning of warnings) console.error(`warning: ${warning}`);
        console.log(`wrote ${itemId} ("${textTitle(body)}") at ${placed.x},${placed.y}`);
      },
    ),
  );

/**
 * **The modules this build carries hang their verbs here** — where the mind
 * map's family used to be, so `--help` reads in the same order it did. Each
 * module registers its core record as well, so `isocan context`'s rows and
 * the JSON Canvas export agree with what the verbs make
 * (`docs/projects/modules/design.md`). The host is the CLI's own helpers,
 * handed over rather than imported, which is what keeps a module a package
 * and not a file of this one in a different directory.
 */
const moduleHost: CliHost = {
  program,
  run,
  ctxOf,
  resolveCanvas,
  resolveItem,
  sendOp,
  insertionReceiptPlacement,
  printJson,
  sizeFor,
  placementFor,
  truncate,
  // Fenced or refused; there is no third answer, and no flag that makes one
  // (`sandbox.ts`, "A program that came from a canvas").
  runFenced: (request) => runFenced(paths.isocanHome(), request),
  // A script of this copy's own, by its path in the package — never a path
  // a module (or a canvas) could point outside `scripts/` with.
  runPackageScript: (script, args, opts) => {
    if (!/^scripts\/[a-z0-9-]+\.mjs$/.test(script)) throw new Error(`a module runs isocan's own scripts/*.mjs, not ${script}`);
    runPackageScript(packagePath(script), args, opts);
  },
  /**
   * `rc add`, promoted (proposed: `templates`): the claim, the enroll, the
   * cursor and the rc row — with the template's directory as the row's cwd
   * when one is named, so the agent's harness starts where its `AGENTS.md` is.
   */
  enrol: async (ctx, canvasId, ask) => {
    // `reuse` (critique phase 1): an agent already standing here with its rc
    // half on THIS machine is not enrolled again — its directory is written
    // afresh from the template and its budget refreshed, and that is all. No
    // op, so asking a critic twice is not two enrolments in the log.
    if (ask.reuse) {
      const snapshot = await ctx.client.snapshot(canvasId);
      const record = Object.values(snapshot.canvas.agents ?? {}).find((a) => a.actor.name.toLowerCase() === ask.name.toLowerCase());
      const row = record ? (await readRcAgents(ctx.home)).find((r) => r.canvasId === canvasId && r.actorId === record.actor.id) : undefined;
      if (record && row) {
        const prepared = ask.template ? await prepareFromTemplate(ctx.home, canvasId, ask.name, ask.template, ask.args ?? {}) : null;
        await upsertRcAgent(ctx.home, { ...row, ...(prepared ? { cwd: prepared.dir } : {}), ...(ask.budget ? { budget: ask.budget } : {}) });
        return { actorId: record.actor.id, dir: prepared?.dir ?? null, reused: true };
      }
    }
    const prepared = ask.template ? await prepareFromTemplate(ctx.home, canvasId, ask.name, ask.template, ask.args ?? {}) : null;
    const harness = ask.harness ?? prepared?.harness ?? ctx.harness ?? null;
    const agent = await mintAndEnrol(ctx, canvasId, ask.name, { cwd: prepared?.dir ?? process.cwd(), harness, ...(ask.budget ? { budget: ask.budget } : {}) });
    return { actorId: agent.id, dir: prepared?.dir ?? null, reused: false };
  },
  /** `rc remove`, promoted: the standing goes, the history and the directory stay. */
  withdraw: async (ctx, canvasId, actorId) => {
    await ctx.client.sendOp(canvasId, ctx.actor, { type: "agent.withdraw", actorId });
    await removeRcAgent(ctx.home, canvasId, actorId);
  },
};

/**
 * **A template by id, from any module loaded on THIS machine** — build-time
 * or runtime (proposed: `templates`). Read when asked rather than when the
 * host is built, because runtime modules load after it.
 */
function enrolTemplate(id: string): EnrolTemplate | null {
  for (const m of CLI_MODULES) {
    const hit = m.templates?.find((t) => t.id === id);
    if (hit) return hit;
  }
  for (const m of runtimeModules) {
    const hit = m.templates?.find((t) => t.id === id);
    if (hit) return hit;
  }
  return null;
}

/**
 * **Where a template writes, and the writing** — one directory per template,
 * canvas and agent, under the home: `~/.isocan/templates/<id>/<canvas>/<name>/`.
 * The template does not choose where; it is handed the directory. A template
 * this machine does not have is refused by id, which is the whole of the
 * "only code a person installed runs" rule: the canvas can name a template,
 * and only a module somebody added here can answer to the name.
 */
async function prepareFromTemplate(
  home: string,
  canvasId: string,
  name: string,
  id: string,
  args: Readonly<Record<string, string>>,
): Promise<{ dir: string; harness?: string; budget?: { turnsPerRun?: number; usdPerRun?: number }; color?: string }> {
  const template = enrolTemplate(id);
  if (!template) throw new Error(`no module on this machine offers the template ${id} — isocan module ls`);
  // Named by core's one title rule (cleanup DU-2, 27 Sep 2026): "Zoë" is
  // `zoe`, not `zo`, and "東京" is `東京`, not the `agent` every non-Latin
  // name used to share. `rc remove` leaves the directory for a re-enrol to
  // find, so one the old ASCII rule already made is kept rather than moved.
  const base = path.join(home, "templates", id, canvasId);
  const before = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); // DU-2: pre-rule names only
  const dir = path.join(base, before && existsSync(path.join(base, before)) ? before : titleSlug(name) || "agent");
  await fs.mkdir(dir, { recursive: true });
  const out = await template.prepare(args, dir);
  return { dir, ...(out?.harness ? { harness: out.harness } : {}), ...(out?.budget ? { budget: out.budget } : {}), ...(out?.color ? { color: out.color } : {}) };
}
for (const m of CLI_MODULES) {
  registerModule(m.core);
  m.register(moduleHost);
}
/**
 * **And the runtime ones** (modules phase 3): whatever `isocan module add`
 * put under `~/.isocan/modules/`, loaded through the same host before argv
 * is parsed, so their verbs, kinds and guide sections are indistinguishable
 * from a build-time module's. A module that will not load is a row with a
 * reason in `isocan module ls`, never a failure of every other verb.
 */
const runtimeModules = await loadRuntimeModules(paths.isocanHome(), moduleHost);

/** A live site as an item — `browse`'s act, and `add <address>`'s. */
async function addSiteItem(
  ctx: Ctx,
  url: string,
  opts: { at?: string; anchor?: string; in?: string; cell?: string; size?: string; title?: string },
): Promise<void> {
  const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
  const site = normalizeSiteUrl(url);
  const filename = siteFilename(site);
  await narrate(ctx, p.id, { status: `projecting ${truncate(siteLabel(site), 32)}…` });
  // The blob IS the URL: a text/uri-list, so this is an ordinary
  // item.add — undo, versions, and `isocan edit` need nothing new.
  const upload = await ctx.client.uploadBlob(p.id, Buffer.from(`${site}\n`), BROWSER_MIME, filename);
  const { width, height } = sizeFor(opts.size, { width: 800, height: 600 });
  const itemId = newItemId();
  const result = await sendOp(ctx, p.id, {
    type: "item.add",
    itemId,
    version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: BROWSER_MIME, filename, size: upload.size },
    width,
    height,
    placement: placementFor(snapshot, opts, { width, height }),
    title: opts.title ?? siteLabel(site),
  });
  const placed = insertionReceiptPlacement(result.envelope.op, itemId);
  if (ctx.json) return printJson({ itemId, url: site, placement: placed });
  console.log(`projected ${site} as ${itemId} at ${placed.x},${placed.y}`);
}

program
  .command("browse <url>")
  .description(
    "Put a live site onto the canvas as a mini-browser item — the older spelling of `add <url> --as site`",
  )
  .option("--at <x,y>", "place at world coordinates")
  .option("--anchor <item>", "place to the left of this item")
  .option("--in <group>", "insert into this group (or area on a legacy canvas)")
  .option("--cell <row,column>", "place in a 1-based group grid cell; requires --in")
  .option("--size <WxH>", "display size (default 800x600)")
  .option("--title <title>")
  .action(
    run(
      async (
        url: string,
        opts: { at?: string; anchor?: string; size?: string; title?: string },
        cmd: Command,
      ) => addSiteItem(await ctxOf(cmd), url, opts),
    ),
  );

program
  .command("present <item>")
  .description("Present a view to the room: a main-thread comment carrying the workbench address — after the desk check, which never blocks")
  .option("--say <note>", "a sentence about why, ahead of the address")
  .action(
    run(async (ref: string, opts: { say?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      // The desk check of what is about to be shown (proactive-agent phase 8): it reports, and the present goes ahead.
      const { deskCheck, printDeskCheck } = await import("./desk-check.ts");
      const desk = await deskCheck(ctx, deskCheckDeps(), p, snapshot, [item.id]);
      if (!ctx.json) printDeskCheck(desk);
      // A COMMENT, deliberately — an ephemeral "look here" channel was
      // designed for the workbench and rejected in review: everything it did,
      // a comment does better. Durable, attributed, it wakes the room (a
      // main-thread comment summons every parked agent), and "why did my tab
      // end up looking at X" has an answer in the record. The workbench and
      // the canvas both render the address as a link a person clicks — or
      // does not, which is the other half of the design: attention is
      // invited, never taken.
      const origin = (await ctx.homeOf(p.id)) ?? ctx.client.base;
      const address = workbenchUrl(origin, p.id, item.id);
      const body = opts.say ? `${opts.say} — ${address}` : address;
      // Read again: the desk check may have asked the lead in the Chat, and that may have started it.
      const main = mainThread((await ctx.client.snapshot(p.id)).canvas);
      if (main) {
        const comment = await newComment(ctx, p.id, snapshot, body);
        await sendOp(ctx, p.id, { type: "thread.reply", threadId: main.id, comment });
        if (ctx.json) return printJson({ threadId: main.id, commentId: comment.id, address, deskCheck: desk });
        console.log(`on the main thread: ${body}`);
      } else {
        // No main thread: the comment lands ON the item instead — a pin on
        // the thing itself is the next most honest place to say "look here".
        const threadId = newThreadId();
        const comment = await newComment(ctx, p.id, snapshot, body);
        await sendOp(ctx, p.id, {
          type: "thread.create",
          threadId,
          x: item.width + 12,
          y: 0,
          anchorItemId: item.id,
          comment,
        });
        if (ctx.json) return printJson({ threadId, commentId: comment.id, address, deskCheck: desk });
        console.log(`pinned to ${item.id}: ${body}`);
      }
    }),
  );

program
  .command("save <items...>")
  .description("Write backed items out to the directory bound to this canvas")
  .option("--force", "overwrite a file that changed on disk outside the canvas")
  .action(
    run(async (refs: string[], opts: { force?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      /**
       * The other direction from `＋`, and a GESTURE rather than a sync:
       * nothing watches, nothing writes on its own. An agent that has just
       * made a screen decides whether it is a file — `isocan set <item>
       * --file <path>` says where it belongs, this takes it there.
       *
       * The daemon owns every refusal (the jail, and drift), because the
       * daemon is the one with the filesystem. This verb only asks.
       */
      const written: string[] = [];
      for (const ref of refs) {
        const item = resolveItem(snapshot, ref);
        const where = fileOf(item);
        if (!where) {
          throw new Error(
            `"${item.title}" is not backed by a file — \`isocan set ${item.id} --file <path>\` first`,
          );
        }
        const out = await ctx.client.writeItem(p.id, item.id, opts.force ?? false);
        written.push(`${item.title} → ${out.path}`);
      }
      if (ctx.json) return printJson({ written });
      for (const line of written) console.log(line);
    }),
  );

program
  .command("teleport <canvas>")
  .description("Send a canvas to another home — its whole history, and the bytes with it")
  .option("--to <home>", "the home to send it to")
  .option("--dry-run", "say what would move, and move nothing")
  .action(
    run(async (ref: string, opts: { to?: string; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const canvas = await resolveCanvas({ ...ctx, canvasRef: ref });
      if (!opts.to) throw new Error("teleport needs somewhere to send it: --to <home url>");
      /**
       * `--dry-run` means what its name means: nothing moves. It is worth
       * having because moving a canvas is not undoable by any gesture this
       * tool has — afterwards the far home holds the log and this one
       * forwards to it — so seeing the shape of the thing first (how many
       * ops, how many blobs, how much of it) is most of the confidence.
       */
      const report = await ctx.client.teleport(canvas.id, opts.to, opts.dryRun === true);
      if (ctx.json) return printJson(report);
      printKeyValues({
        canvas: `${canvas.title} (${canvas.id})`,
        to: report.to,
        history: `${report.entries} operation${report.entries === 1 ? "" : "s"}`,
        bytes: `${report.blobs} blob${report.blobs === 1 ? "" : "s"} (${formatBytes(report.bytes)})`,
      });
      if (!report.moved) {
        console.log("");
        console.log("nothing moved — this was a dry run. Run it again without --dry-run to send it.");
      } else {
        console.log("");
        console.log(`moved. ${canvas.title} lives at ${report.to} now; this daemon forwards to it.`);
        if (report.behind > 0) {
          // The move is done and the bytes are a step behind it — the shape
          // the blob keeper exists for, and this daemon is a replica now, so
          // its next sweep sends them. Said here so nobody has to wait for it.
          console.log(
            `${report.behind} blob${report.behind === 1 ? "" : "s"} did not arrive with it — ` +
              "the items are there, their bytes are not yet. This daemon sends them on its " +
              "next blob check; `isocan blobs --push` sends them now.",
          );
        }
      }
      /**
       * Said whether it moved or not, because the answer does not change and
       * somebody deciding whether to move a canvas should know before, not
       * discover after.
       */
      console.log("");
      console.log("what does NOT travel:");
      console.log("  who may enter — invite them again at the new home, and set its link");
      console.log("  names, colours and face marks — those are the old home's, and people");
      console.log("  arrive under whatever name was stamped on their ops");
    }),
  );

program
  .command("export [target]")
  .description(
    "Back a canvas up — its whole history and every blob it names — to a directory, and to git",
  )
  .option("--to <dir>", "the directory to write into (default: ./isocan-backup)")
  .option("--item <ref>", "one item of the canvas rather than the whole canvas")
  .option("--all", "every canvas this daemon lists")
  .option("--dry-run", "say what would be written, and write nothing")
  .option("--commit", "commit the export into the git repository at --to (made if there is none)")
  .option("--git <remote>", "commit, set origin to this remote if there is none, and push")
  .option(
    "--jsoncanvas <file>",
    "write the canvas as a JSON Canvas file (jsoncanvas.org) instead — a format other tools read, NOT a backup",
  )
  .action(
    run(
      async (
        target: string | undefined,
        opts: {
          to?: string;
          item?: string;
          all?: boolean;
          dryRun?: boolean;
          commit?: boolean;
          git?: string;
          jsoncanvas?: string;
        },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        const out = path.resolve(process.cwd(), opts.to ?? "isocan-backup");
        const say = ctx.json ? () => {} : (line: string) => console.log(line);
        /**
         * The manifest names who ran it when somebody did. Reads never demand
         * an actor — `ctx.actor` is a getter that refuses when nobody has an
         * identity here — and a backup must not either.
         */
        let by: Actor | undefined;
        try {
          by = ctx.actor;
        } catch {
          by = undefined;
        }
        const common = { out, dryRun: opts.dryRun === true, ...(by ? { by } : {}), say };

        /**
         * **Three shapes of target, one verb.** A URL is read at the home it
         * names — a canvas, one item, or the home itself — on the badge the
         * door hands this machine, so a canvas you may see is a canvas you
         * may back up, replicated here or not. Anything else is a ref for
         * the ordinary resolution: this directory's canvas, an id, a title.
         */
        const parsed = target === undefined ? null : parseExportTarget(target);
        let report: ExportReport;
        if (parsed) {
          if (opts.all) {
            throw new Error("--all means every canvas at THIS daemon; a home address already means every canvas there");
          }
          const client: DaemonRoutes =
            parsed.origin === ctx.client.base ? ctx.client : new DaemonRoutes(parsed.origin, fileBadgeStore(ctx.home, parsed.origin));
          if (parsed.kind === "home") {
            const canvases = await client.listCanvases();
            if (canvases.length === 0) {
              throw new Error(
                `${parsed.origin} lists no canvases for this machine's badge — a home shows you the ` +
                  "canvases you have been admitted to; open one there first, or name it by address",
              );
            }
            report = await exportCanvases(client, canvases, common);
          } else {
            const snapshot = await client.snapshot(parsed.canvasId);
            const canvas = snapshot.project;
            if (opts.jsoncanvas) return writeJsonCanvas(ctx, client, canvas.id, snapshot, opts.jsoncanvas);
            const itemRef = parsed.kind === "item" ? parsed.itemId : opts.item;
            report = itemRef
              ? await exportItem(client, canvas, resolveItem(snapshot, itemRef), common)
              : await exportCanvases(client, [canvas], common);
          }
        } else if (opts.all) {
          if (opts.jsoncanvas) throw new Error("--jsoncanvas writes ONE canvas to one file; name the canvas");
          const canvases = await ctx.client.listCanvases();
          if (canvases.length === 0) throw new Error("this daemon lists no canvases — nothing to back up");
          report = await exportCanvases(ctx.client, canvases, common);
        } else {
          if (target !== undefined) ctx.canvasRef = target;
          const { canvas, snapshot } = await canvasAndSnapshot(ctx);
          if (opts.jsoncanvas) return writeJsonCanvas(ctx, ctx.client, canvas.id, snapshot, opts.jsoncanvas);
          report = opts.item
            ? await exportItem(ctx.client, canvas, resolveItem(snapshot, opts.item), common)
            : await exportCanvases(ctx.client, [canvas], common);
        }

        /**
         * What gets staged is the export's own directories, not just the
         * files this run wrote: a blob skipped because it was already on disk
         * from a run that was never committed still belongs in the commit.
         * Still never `-A` — `--to .` inside somebody's project must not
         * sweep their work into a commit about a backup.
         */
        let git: GitBackupReport | undefined;
        if ((opts.commit || opts.git) && !report.dryRun) {
          const candidates = [
            EXPORT_LAYOUT.manifest,
            EXPORT_LAYOUT.names,
            ...report.canvases.map((row) => path.join(EXPORT_LAYOUT.canvases, row.id)),
            ...report.items.map((row) => path.join(EXPORT_LAYOUT.items, row.canvasId, row.itemId)),
          ];
          const present: string[] = [];
          for (const rel of candidates) {
            try {
              await fs.access(path.join(out, rel));
              present.push(rel);
            } catch {
              /* not written this time — an item export has no names.json */
            }
          }
          const what = [...report.canvases.map((r) => r.title), ...report.items.map((r) => r.title)].join(", ");
          git = gitBackup({
            dir: out,
            paths: present,
            message: `isocan export: ${what}`,
            ...(opts.git ? { remote: opts.git } : {}),
            push: Boolean(opts.git),
          });
        }

        if (ctx.json) return printJson({ ...report, ...(git ? { git } : {}) });
        printKeyValues({ from: report.from, to: out });
        for (const row of report.canvases) {
          console.log(`  ${describeExportedCanvas(row)}`);
          for (const hash of row.missing) console.log(`    missing at the home: ${hash}`);
        }
        for (const row of report.items) {
          console.log(
            `  ${row.title} (${row.itemId}) — ${row.versions} version${row.versions === 1 ? "" : "s"}, ${row.ops} op${row.ops === 1 ? "" : "s"}`,
          );
          for (const hash of row.missing) console.log(`    missing at the home: ${hash}`);
        }
        if (report.dryRun) {
          console.log("");
          console.log("nothing written — this was a dry run. Run it again without --dry-run to write it.");
          return;
        }
        const missing = [...report.canvases, ...report.items].reduce((n, r) => n + r.missing.length, 0);
        if (missing > 0) {
          console.log("");
          console.log(
            `the home no longer has ${missing} blob${missing === 1 ? "" : "s"} the history names — ` +
              `listed under "missing" in ${EXPORT_LAYOUT.manifest}, so this backup says where its holes are`,
          );
        }
        if (git) {
          console.log("");
          if (git.initialized) console.log(`made a git repository at ${git.repo}`);
          console.log(
            git.committed
              ? `committed ${git.commit} in ${git.repo}`
              : "nothing to commit — the backup has not changed since the last one",
          );
          if (git.pushed) console.log(`pushed to ${git.pushed}`);
        }
        console.log("");
        console.log(`restore with: isocan import ${opts.to ?? "isocan-backup"}`);
      },
    ),
  );

program
  .command("import <dir>")
  .description("Restore a backup made by `isocan export` — its whole history, seqs and timestamps intact")
  .option("--to <home>", "restore to this home instead of this machine's daemon")
  .option("--only <canvasId>", "just this canvas from the export")
  .option("--dry-run", "say what would be restored, and restore nothing")
  .action(
    run(async (dir: string, opts: { to?: string; only?: string; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const client: DaemonRoutes = opts.to
        ? new DaemonRoutes(normalizeHomeUrl(opts.to), fileBadgeStore(ctx.home, normalizeHomeUrl(opts.to)))
        : ctx.client;
      const say = ctx.json ? () => {} : (line: string) => console.log(line);
      const report = await importExport(client, path.resolve(process.cwd(), dir), {
        dryRun: opts.dryRun === true,
        ...(opts.only ? { only: opts.only } : {}),
        say,
      });
      // A refusal is per canvas so the others still land, and it is still a
      // failure this command must not exit 0 from.
      if (report.refused.length > 0) process.exitCode = 1;
      if (ctx.json) return printJson(report);
      if (report.dryRun) {
        console.log("");
        console.log("nothing restored — this was a dry run. Run it again without --dry-run to restore it.");
        return;
      }
      const failed = report.restored.reduce((n, r) => n + r.failed.length, 0);
      if (failed > 0) {
        console.log("");
        console.log(`${failed} blob${failed === 1 ? "" : "s"} did not land — the bytes are still in ${report.dir}:`);
        for (const row of report.restored) {
          for (const f of row.failed) console.log(`  ${row.id} ${f.hash}: ${f.error}`);
        }
      }
      if (report.restored.length > 0) {
        console.log("");
        console.log("what does NOT come back with a canvas:");
        console.log("  who may enter — `isocan share` at the restored canvas sets its link and invites people");
        console.log("  names, colours and face marks — people appear under whatever name was stamped on their ops");
      }
    }),
  );

program
  .command("tree")
  .description("The directory bound to this canvas, as its home daemon lists it")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      // Owner-scoped by the daemon (loopback, local-home, bound) — this verb
      // only ASKS; the refusal names the remedy. The listing already hides
      // dotfiles, secret shapes and noise directories, so what prints is
      // what the workbench's files pane shows: one derivation, two surfaces.
      // The daemon states the fact; a terminal's remedy is a command, so
      // this surface is the one that names it (the app offers a field).
      const { roots } = await ctx.client.getTree(p.id).catch((err: Error) => {
        throw /no directory is bound/.test(err.message)
          ? new Error(`${err.message} — \`isocan use ${p.id}\` binds this one`)
          : err;
      });
      if (ctx.json) return printJson(roots);
      for (const root of roots) {
        console.log(root.root);
        for (const entry of root.entries) {
          const depth = entry.path.split("/").length - 1;
          const name = entry.path.split("/").pop()!;
          console.log(`${"  ".repeat(depth + 1)}${name}${entry.kind === "dir" ? "/" : ""}`);
        }
        if (root.truncated) console.log("  … truncated — the tree is larger than a listing");
      }
    }),
  );

/**
 * **Google Docs** (`docs/research/2026-09-02-google-docs-on-the-canvas.md`,
 * stages 2–3): one item per doc, the markdown export as its blob and the
 * doc's address as `source`, `synced` saying when. `gdoc add` fetches the
 * anonymous export (a doc shared by link; a private one answers a sign-in
 * page and is refused by its content type), `gdoc sync` re-exports every doc
 * item here and lands a new version only when the bytes changed — the
 * daemon's own hash says so, so an unchanged doc stacks nothing.
 */
/** The two doors, in order: anonymous, then this machine's Drive token
 *  (`isocan gdoc auth`). Stage 3 of the research note; `server/google.ts`
 *  is the one implementation, shared with the daemon's route. */
async function fetchGoogleDoc(ctx: Ctx, id: string): Promise<FetchedDoc> {
  return fetchDocThroughDoors(id, await readGoogleToken(ctx.home));
}

/** A Google Doc as a document item — `gdoc add`'s act, and `add <doc address>`'s. */
async function addGoogleDocItem(
  ctx: Ctx,
  id: string,
  opts: { at?: string; anchor?: string; in?: string; cell?: string; title?: string },
): Promise<void> {
  const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
  await narrate(ctx, p.id, { status: "fetching the document…" });
  const doc = await fetchGoogleDoc(ctx, id);
  const title = opts.title ?? doc.title;
  const filename = docFilenameFrom(title);
  const upload = await ctx.client.uploadBlob(p.id, Buffer.from(doc.markdown, "utf8"), DOC_MIME, filename);
  const size = { width: 640, height: 800 };
  const itemId = newItemId();
  const result = await sendOp(ctx, p.id, {
    type: "item.add",
    itemId,
    version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: DOC_MIME, filename, size: upload.size },
    ...size,
    placement: placementFor(snapshot, opts, size),
    title,
    properties: docProperties(doc.source, doc.fetchedAt),
  });
  const placed = insertionReceiptPlacement(result.envelope.op, itemId);
  if (ctx.json) return printJson({ itemId, title, source: doc.source, syncedAt: doc.fetchedAt, via: doc.via, placement: placed });
  console.log(`added "${title}" (${itemId}) at ${placed.x},${placed.y}${doc.via === "drive" ? " — read with this machine's Drive token" : ""} — its ↗ opens ${doc.source}; \`isocan gdoc sync\` refreshes it`);
  console.log("note: the words are on the canvas now, readable by everyone admitted to it");
}

const gdocCmd = program
  .command("gdoc")
  .description("Google Docs on the canvas — a doc's markdown as an item that keeps its link, and a sync that keeps it current");

gdocCmd
  .command("auth")
  .description("Save a Drive access token on this machine, for docs that are not shared by link — or show, or clear, the one saved")
  .option("--token <token>", "the access token (an OAuth playground, or `gcloud auth print-access-token`)")
  .option("--stdin", "read the token from standard input")
  .option("--clear", "forget the saved token")
  .addHelpText(
    "after",
    `
The token lives in ~/.isocan/google.json, mode 600, and never on a canvas. It
is an ACCESS token — Google's last about an hour — so save a fresh one when
Drive refuses: \`gcloud auth print-access-token | isocan gdoc auth --stdin\`.
A doc shared by link needs none; the token is spent only where the anonymous
export refused. The daemon on this machine reads the same file, so the app's
Add-site dialog can bring a private doc in too.`,
  )
  .action(
    run(async (opts: { token?: string; stdin?: boolean; clear?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.clear) {
        const gone = await clearGoogleToken(ctx.home);
        if (ctx.json) return printJson({ cleared: gone });
        return console.log(gone ? "forgotten — the Drive token is gone from this machine" : "nothing to clear");
      }
      let token = opts.token;
      if (opts.stdin) {
        const chunks: Buffer[] = [];
        for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
        token = Buffer.concat(chunks).toString("utf8");
      }
      if (token === undefined) {
        const saved = await readGoogleToken(ctx.home);
        if (ctx.json) return printJson(saved ? { savedAt: saved.savedAt, account: saved.account ?? null } : null);
        if (!saved) return console.log("no Drive token on this machine — `isocan gdoc auth --token <token>` saves one; docs shared by link need none");
        const age = Math.round((Date.now() - Date.parse(saved.savedAt)) / 60_000);
        return console.log(`a Drive token${saved.account ? ` for ${saved.account}` : ""}, saved ${age} minutes ago${age > 55 ? " — likely expired; Google's last about an hour" : ""}`);
      }
      if (!token.trim()) throw new Error("the token is empty");
      const account = await driveAccount(token).catch(() => null);
      if (!account) throw new Error("Drive did not accept that token — it must carry the Drive read-only scope, and be less than an hour old");
      const record = await writeGoogleToken(ctx.home, token, account);
      if (ctx.json) return printJson({ savedAt: record.savedAt, account });
      console.log(`saved — Drive opens for ${account} from this machine, for about an hour. \`isocan gdoc add\` and \`gdoc sync\` use it where a doc is not shared by link.`);
    }),
  );

gdocCmd
  .command("add <url>")
  .description("Put a Google Doc here as a document — the older spelling of `add <url> --as doc`")
  .option("--at <x,y>", "place at world coordinates")
  .option("--anchor <item>", "place to the left of this item")
  .option("--in <group>", "insert into this group; legacy canvases use the existing area")
  .option("--cell <row,col>", "with --in: one cell of the sheet's grid")
  .option("--title <title>", "what it is called (default: the doc's first heading)")
  .action(
    run(
      async (
        url: string,
        opts: { at?: string; anchor?: string; in?: string; cell?: string; title?: string },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        const id = googleDocId(url);
        if (!id) throw new Error(`not a Google Doc address: ${url} — it looks like https://docs.google.com/document/d/<id>/edit`);
        await addGoogleDocItem(ctx, id, opts);
      },
    ),
  );

gdocCmd
  .command("sync")
  .description("Re-export every Google Doc item here; a new version lands only where the document changed")
  .option("--in <group>", "only docs in this explicit subtree; legacy areas use item centres")
  .action(
    run(async (opts: { in?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const sheet = opts.in === undefined ? null : snapshot.project.groupMode === "groups" ? resolveCanvasGroupRef(snapshot.canvas, opts.in, true) : findArea(snapshot.canvas, opts.in);
      if (opts.in !== undefined && !sheet) throw new Error(`no area called "${opts.in}" — \`isocan area ls\` names them`);
      const docs = (sheet ? isGroupItem(sheet) ? groupDescendants(snapshot.canvas, sheet.id).filter((item) => !isGroupItem(item)) : itemsIn(snapshot.canvas, sheet) : Object.values(snapshot.canvas.items)).filter(isGoogleDocItem);
      if (docs.length === 0) {
        if (ctx.json) return printJson({ synced: [], unchanged: [], failed: [] });
        return console.log("no Google Doc items here — `isocan gdoc add <url>` puts one on the canvas");
      }
      const synced: string[] = [];
      const unchanged: string[] = [];
      const failed: { itemId: string; error: string }[] = [];
      const token = await readGoogleToken(ctx.home);
      for (const item of docs) {
        const id = googleDocId(sourceOf(item) ?? "")!;
        try {
          // With a token, one metadata call says whether the doc moved since
          // the snapshot — and a doc that has not is left alone without
          // reading its words again. Without one, the bytes decide, as before.
          const modified = await driveModifiedTime(id, token).catch(() => null);
          if (modified !== null && !docStale(docSyncedAt(item), modified)) {
            unchanged.push(item.id);
            continue;
          }
          const doc = await fetchGoogleDoc(ctx, id);
          const current = item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions[0]!;
          const upload = await ctx.client.uploadBlob(p.id, Buffer.from(doc.markdown, "utf8"), DOC_MIME, current.filename);
          if (upload.blobHash === current.blobHash) {
            unchanged.push(item.id);
            continue;
          }
          // The words changed: a new version, and the stamp moves with it.
          const group = newGroupId();
          await sendOp(
            ctx,
            p.id,
            {
              type: "item.addVersion",
              itemId: item.id,
              version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: DOC_MIME, filename: current.filename, size: upload.size },
            },
            group,
          );
          await sendOp(ctx, p.id, { type: "item.update", itemId: item.id, patch: { properties: { [DOC_SYNCED_PROP]: doc.fetchedAt } } }, group);
          synced.push(item.id);
        } catch (err) {
          failed.push({ itemId: item.id, error: (err as Error).message });
        }
      }
      if (ctx.json) return printJson({ synced, unchanged, failed });
      console.log(`${synced.length} changed, ${unchanged.length} unchanged${failed.length ? `, ${failed.length} failed` : ""}`);
      for (const f of failed) console.log(`  ${f.itemId}: ${f.error}`);
    }),
  );

registerAreaAliases(program, ctxOf);

program
  .command("ls")
  .alias("list")
  .description("List items on the canvas")
  .option("--kind <kind>", `only this kind: ${itemKinds().join(", ")}`)
  .option("--filter <text>", "only items whose title or filename contains this")
  .option("--reaction <emoji>", "only items wearing this mark")
  .option("--in <group>", "direct group members; legacy areas use item centres")
  .option("--recursive", "with --in, include every explicit descendant")
  .option("--summaries", "add a column with each text node's, group's and area's Semantic Zoom summary, where one is cached (≈, approximate; never makes one)")
  .action(
    run(async (opts: { kind?: string; filter?: string; reaction?: string; in?: string; recursive?: boolean; summaries?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      await narrate(ctx, p.id, { status: "surveying the canvas…" });
      if (opts.kind && !itemKinds().includes(opts.kind)) {
        throw new Error(`--kind expects one of ${itemKinds().join(", ")}, got: ${opts.kind}`);
      }
      const needle = opts.filter?.trim().toLowerCase();
      // `--in`: membership is geometry, read now — the same answer the app
      // gives when it drags a sheet and takes its contents along.
      const grouped = snapshot.project.groupMode === "groups";
      const area = opts.in === undefined ? null : grouped ? resolveCanvasGroupRef(snapshot.canvas, opts.in, true) : findArea(snapshot.canvas, opts.in);
      if (opts.in !== undefined && !area) throw new Error(`no area called "${opts.in}" — isocan area ls names them`);
      if (opts.recursive && !opts.in) throw new Error("--recursive needs --in <group>");
      const held = area ? new Set((grouped ? (opts.recursive ? groupDescendants(snapshot.canvas, area.id) : groupChildren(snapshot.canvas, area.id)) : itemsIn(snapshot.canvas, area)).map((one) => one.id)) : null;
      // The same two questions the web's files panel answers, so a canvas
      // reads the same way from either side.
      const items = Object.values(snapshot.canvas.items).filter((item) => {
        if (held && !held.has(item.id)) return false;
        if (opts.reaction && !(item.reactions?.[opts.reaction]?.length)) return false;
        if (opts.kind && itemKind(item) !== opts.kind) return false;
        if (!needle) return true;
        const current = item.versions.find((v) => v.id === item.currentVersionId);
        return (
          item.title.toLowerCase().includes(needle) ||
          (current?.filename ?? "").toLowerCase().includes(needle)
        );
      });
      // `--summaries` reads what is cached and never asks for one to be made (semantic zoom phase 4).
      const summaries = opts.summaries ? await summaryColumn(ctx, p.id, snapshot.canvas, items) : null;
      if (ctx.json) {
        return printJson(items.map((item) => ({ ...item, kind: itemKind(item), ...(summaries ? { summary: summaries.get(item.id)?.json ?? null } : {}) })));
      }
      printTable(
        items.map((i) => ({
          id: i.id,
          // The marks it wears, ahead of the name — the same thing the bar
          // groups by, in the place a star used to sit.
          title: `${Object.keys(i.reactions ?? {}).join("")}${
            i.reactions ? " " : ""
          }${truncate(i.title, 22)}`,
          kind: itemKind(i),
          file: truncate(i.versions.find((v) => v.id === i.currentVersionId)?.filename ?? "?", 22),
          pos: `${i.x},${i.y}`,
          size: `${i.width}x${i.height}`,
          vers: String(i.versions.length),
          "updated by": actorNameIn(snapshot.names, i.updatedBy),
          ...(summaries ? { summary: truncate(summaries.get(i.id)?.text ?? "", 48) } : {}),
        })),
      );
    }),
  );

/**
 * **`isocan summary`** — Semantic Zoom's summary of a text node, a group or
 * an area, and whether it is current (design §8, phase 4). The body is
 * `summary.ts`, loaded only when this runs.
 */
program
  .command("summary [item]")
  .description("A text node's, group's or area's Semantic Zoom summary (≈, approximate) and whether it is current, stale, short, excluded or missing")
  .option("--refresh", "ask the home to make one, under the same rules as the app: edit access, the key's own spend rules, rate, the canvas's hourly budget, and a quiet period after a change")
  .option("--stats", "what this canvas's summaries have cost: calls, tokens, the hour's budget, the cache (editors only)")
  .option("--days <n>", "with --stats: how many days back (default 30, at most 90)")
  .action(
    run(async (ref: string | undefined, opts: { refresh?: boolean; stats?: boolean; days?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.stats) {
        if (ref !== undefined || opts.refresh) throw new Error("--stats is about the whole canvas: drop the item and --refresh");
        const days = opts.days === undefined ? undefined : Number(opts.days);
        if (days !== undefined && !(Number.isInteger(days) && days > 0)) throw new Error(`--days wants a whole number of days, got: ${opts.days}`);
        const p = await resolveCanvas(ctx);
        const report = await summaryStatsReport(ctx, p.id, days);
        if (ctx.json) return printJson(report.json);
        for (const line of report.lines) console.log(line);
        return;
      }
      if (ref === undefined) throw new Error("which item, group or area? isocan summary <item> — or --stats for the canvas");
      if (opts.days !== undefined) throw new Error("--days goes with --stats");
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const report = await summaryReport(ctx, p.id, snapshot.canvas, item, {
        ...opts,
        ago: (iso) => { const words = ago(iso, Date.now(), true); return words ? `${words} ago` : "moments ago"; },
      });
      if (ctx.json) return printJson(report.json);
      for (const line of report.lines) console.log(line);
    }),
  );

program
  .command("get <item> [out]")
  .description("Write an item's file to a path, or to stdout — reading is half of acting")
  // NOT --version: that is the program's own flag, and a subcommand that
  // borrows it prints the CLI's version instead of your file.
  .option("--rev <ref>", "a version id or its number in the stack (default: the current one)")
  .option("--visual", "get the visual face instead of the source face")
  .option("--face <face>", "get a specific named face (wireframe, mid-fi, hi-fi, prototype, visual, or source)")
  .action(
    run(async (ref: string, out: string | undefined, opts: { rev?: string; visual?: boolean; face?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      await narrate(ctx, p.id, {
        activity: { kind: "working", itemId: item.id },
        cursor: itemCenter(item),
        status: `reading "${truncate(item.title || item.id, 24)}"…`,
      });
      const version =
        opts.rev === undefined
          ? item.versions.find((v) => v.id === item.currentVersionId)
          : item.versions.find((v) => v.id === opts.rev) ?? item.versions[Number(opts.rev) - 1];
      if (!version) throw new Error(`no version ${opts.rev} on ${item.id}`);
      const face = opts.face
        ? visualFaceOf(version, parseFaceChoice(opts.face))
        : opts.visual
          ? visualFaceOf(version)
          : sourceFaceOf(version);
      const data = await ctx.client.downloadBlob(p.id, face.blobHash);
      if (out) {
        await fs.writeFile(out, data);
        if (ctx.json) return printJson({ itemId: item.id, versionId: version.id, path: out, bytes: data.length });
        return console.log(`wrote ${out} (${formatBytes(data.length)} — ${face.filename})`);
      }
      // No path: the bytes themselves, so it pipes.
      process.stdout.write(data);
    }),
  );

program
  .command("show <item>")
  .description("Show an item's full metadata and version stack")
  .action(
    run(async (ref: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      await narrate(ctx, p.id, {
        activity: { kind: "working", itemId: item.id },
        cursor: itemCenter(item),
        status: `looking at "${truncate(item.title || item.id, 24)}"`,
      });
      if (ctx.json) return printJson(item);
      const current = item.versions.find((v) => v.id === item.currentVersionId);
      printKeyValues({
        id: item.id,
        title: item.title,
        description: item.description || "(none)",
        filename: current?.filename ?? "?",
        mime: current?.mimeType ?? "?",
        position: `${item.x},${item.y}`,
        size: `${item.width}x${item.height}`,
        properties: formatProps(item.properties) || "(none)",
        versions: `${item.versions.length} (current: ${item.currentVersionId})`,
        created: `${item.createdAt} by ${actorNameIn(snapshot.names, item.createdBy)}`,
        updated: `${item.updatedAt} by ${actorNameIn(snapshot.names, item.updatedBy)}`,
      });
    }),
  );

program
  .command("mv <item> [x] [y] [more...]")
  .description("Move an item — to x y (or x,y), by a delta with --by, or next to another with --beside; several at once as item x y item x y …")
  .option("--by <dx,dy>", "move relative to where it is now, e.g. --by 0,-40")
  .option("--beside <item>", "put it next to this item, clear of it by the standard gap")
  .option("--side <side>", "with --beside: left | right | above | below (default: right)")
  .option("--in <group>", "move into a canvas group atomically, or into an area on a legacy canvas")
  .option("--out", "take it out of its canvas group, to that group's parent; where it is stays put")
  .option("--to-root", "take it out of every group, straight to the canvas (implies --out)")
  .option("--dry-run", "with group --in or --out: report resolved membership and placement without writing")
  .option("--cell <row,col>", "with --in: into one cell of the sheet's grid, counted from 1")
  .option("--make-room", "push colliding neighbours aside cleanly in the same undo step")
  .allowUnknownOption() // lets negative coordinates through: isocan mv itm -80 420
  .action(
    run(
      async (
        ref: string,
        x: string | undefined,
        y: string | undefined,
        more: string[],
        opts: { by?: string; in?: string; out?: boolean; toRoot?: boolean; cell?: string; dryRun?: boolean; beside?: string; side?: string; makeRoom?: boolean },
        cmd: Command,
      ) => {
        // `x,y` is how `--at` and `--by` say a point, so `mv itm 300,200`
        // means what it looks like; every positional pair may be either form.
        [x, y, ...more] = splitCommaPairs([x, y, ...more].filter((one): one is string => one !== undefined));
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        /**
         * **Several items, one act.** Separate `mv` calls on one group each
         * plan against the group as they read it, so the second to land finds
         * its plan stale ("canvas group changed since planning"), and each
         * call pays a process start. Triples are the same absolute moves sent
         * as one transform: one plan, one undo.
         */
        if (more.length > 0) {
          if (more.length % 3 !== 0 || opts.by !== undefined || opts.beside !== undefined || opts.in !== undefined || opts.cell !== undefined || opts.out || opts.toRoot) {
            throw new Error("several items move as item x y triples and nothing else, e.g. `isocan mv itm_a 0 0 itm_b 400 0`");
          }
          const triples = [[ref, x, y], ...Array.from({ length: more.length / 3 }, (_, i) => more.slice(i * 3, i * 3 + 3))];
          const targets = triples.map(([one, tx, ty]) => ({ ref: one!, at: positionalXY(tx, ty) }));
          if (snapshot.project.groupMode === "groups") {
            return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).moveMany(targets, opts));
          }
          if (opts.dryRun) throw new Error("mv --dry-run requires a group-enabled canvas");
          const moves = targets.flatMap(({ ref: one, at }) => {
            const item = resolveItem(snapshot, one);
            return [
              { itemId: item.id, ...at },
              ...annotationsOf(snapshot.canvas, item.id).map((mark) => ({ itemId: mark.id, x: mark.x + at.x - item.x, y: mark.y + at.y - item.y })),
            ];
          });
          await sendOp(ctx, p.id, { type: "items.move", moves });
          console.log(`moved ${targets.length} items`);
          return;
        }
        /**
         * **"Next to", from the terminal** — the same second referent the
         * voice tool got in #337, resolved here the same way.
         *
         * `besideBox` is core's, so both surfaces compute the identical spot,
         * and the OPERATION is an ordinary `item.move` with coordinates — a
         * voice session resolves "next to" and deletes its own `besideRef`
         * before sending for exactly this reason. Nothing here grows the
         * vocabulary; "beside" is a way of SAYING where, not a new kind of
         * where.
         *
         * Deliberately not dodging an occupied spot, which `--in` does and
         * this must not: landing somewhere else because the place was busy is
         * how "put it next to that" stops being trustworthy. If the answer is
         * covered, that is visible and one more `mv` away.
         */
        const beside = opts.beside === undefined ? null : (() => {
          // Two answers to one question. Saying both is a mistake worth
          // naming rather than a precedence rule worth remembering.
          if (x !== undefined || y !== undefined || opts.by !== undefined || opts.in !== undefined) {
            throw new Error("--beside chooses where; omit x y, --by and --in");
          }
          const side = opts.side === undefined ? "right" : opts.side.trim().toLowerCase();
          if (!isBesideSide(side)) {
            throw new Error(`--side wants left, right, above or below — got: ${opts.side}`);
          }
          const moving = resolveItem(snapshot, ref);
          const anchor = resolveItem(snapshot, opts.beside!);
          if (anchor.id === moving.id) {
            throw new Error("--beside wants a different item: nothing can be put next to itself");
          }
          return besideBox({ width: moving.width, height: moving.height }, anchor, side);
        })();
        if (beside && snapshot.project.groupMode === "groups") {
          if (opts.makeRoom) return reportCanvasGroup(ctx, await moveWithMakeRoomGroup(ctx, p.id, snapshot.canvas, resolveItem(snapshot, ref), beside, opts));
          return reportCanvasGroup(
            ctx,
            await new CanvasGroups(ctx.client, p.id, () => ctx.actor).move(ref, { at: beside }, opts),
          );
        }
        /**
         * **Out, the twin of `--in`** (groups-by-hand phase 2): one level up,
         * or with `--to-root` straight to the canvas. The web's ⌘-drag,
         * ⌘⇧G and *Move to canvas* are the same act; `group remove` does it.
         */
        if (opts.out || opts.toRoot) {
          if (opts.in !== undefined || opts.beside !== undefined || opts.by !== undefined || x !== undefined || y !== undefined || opts.cell) throw new Error("--out keeps the item where it is; omit coordinates, --by, --beside, --in and --cell");
          if (snapshot.project.groupMode !== "groups") throw new Error("--out needs a canvas with groups — `isocan canvas group migrate --dry-run` previews converting this one");
          return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).remove([ref], { toRoot: !!opts.toRoot, dryRun: !!opts.dryRun }));
        }
        if (opts.in !== undefined && snapshot.project.groupMode === "groups") {
          if (opts.by !== undefined || x !== undefined || y !== undefined) throw new Error("--in chooses placement; omit coordinates and --by");
          return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).add(opts.in, [ref], { place: true, dryRun: !!opts.dryRun, ...(opts.cell ? { cell: parseGroupCell(opts.cell) } : {}) }));
        }
        if (snapshot.project.groupMode === "groups") {
          if (opts.cell) throw new Error("--cell requires --in <group>");
          if (opts.by && (x !== undefined || y !== undefined)) throw new Error("choose positional x y or --by, not both");
          if (!opts.by && (x === undefined || y === undefined)) throw new Error("give x and y, or a delta with --by");
          const destination = opts.by ? { by: parseXY(opts.by) } : { at: parseXY(`${x},${y}`) };
          if (opts.makeRoom) {
            const item = resolveItem(snapshot, ref);
            const target = "by" in destination ? { x: item.x + destination.by.x, y: item.y + destination.by.y } : destination.at;
            return reportCanvasGroup(ctx, await moveWithMakeRoomGroup(ctx, p.id, snapshot.canvas, item, target, opts));
          }
          return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).move(ref, destination, opts));
        }
        if (opts.dryRun) throw new Error("mv --dry-run requires a group-enabled canvas");
        const item = resolveItem(snapshot, ref);
        // `--in`: the sheet's first clear spot, the search not counting the
        // item itself as in the way.
        const into = opts.in === undefined ? null : findArea(snapshot.canvas, opts.in);
        if (opts.in !== undefined && !into) {
          throw new Error(`no area called "${opts.in}" — \`isocan area ls\` names them`);
        }
        const without = { ...snapshot.canvas, items: { ...snapshot.canvas.items } };
        delete without.items[item.id];
        // Relative is what an agent usually means: nudging a thing clear of a
        // neighbour, the same gesture the arrow keys make in the web app.
        const cell =
          opts.cell === undefined ? null : opts.cell.split(",").map((one) => Number(one.trim()));
        if (cell && (cell.length !== 2 || !cell.every((one) => Number.isInteger(one)))) {
          throw new Error(`--cell wants row,col counted from 1, e.g. --cell 3,4 — got: ${opts.cell}`);
        }
        if (cell && !into) throw new Error("--cell needs --in <area>: a cell is a cell of a sheet's grid");
        const target =
          beside !== null
            ? beside
            : into !== null
            ? cell
              ? cellSpot(without, into, cell[0]!, cell[1]!, item.width, item.height)
              : freeSpotIn(without, into, item.width, item.height)
            : opts.by !== undefined
            ? (() => {
                const delta = parseXY(opts.by);
                return { x: item.x + delta.x, y: item.y + delta.y };
              })()
            : (() => {
                if (x === undefined || y === undefined) {
                  throw new Error("give x and y, or a delta with --by");
                }
                return positionalXY(x, y);
              })();
        // What is drawn on a thing travels with it — the same rule the web app's
        // drag follows, so a move from either side keeps the marks in place.
        const dx = target.x - item.x;
        const dy = target.y - item.y;
        const marks = annotationsOf(snapshot.canvas, item.id);
        const pushed = opts.makeRoom ? planMakeRoomDisplacements(snapshot.canvas, item, target, marks) : [];
        const moves = [
          { itemId: item.id, ...target },
          ...marks.map((mark) => ({ itemId: mark.id, x: mark.x + dx, y: mark.y + dy })),
          ...pushed,
        ];
        const targetSpot = target as { x: number; y: number; resizedArea?: { width: number; height: number }; shifts?: Array<{ itemId: string; x: number; y: number }> };
        const group = (into && targetSpot.resizedArea) ? newGroupId() : undefined;
        if (targetSpot.shifts && targetSpot.shifts.length > 0) {
          await sendOp(ctx, p.id, { type: "items.move", moves: targetSpot.shifts }, group);
        }
        if (into && targetSpot.resizedArea) {
          await sendOp(
            ctx,
            p.id,
            { type: "item.resize", itemId: into.id, width: targetSpot.resizedArea.width, height: targetSpot.resizedArea.height },
            group,
          );
        }
        await sendOp(
          ctx,
          p.id,
          moves.length === 1 ? { type: "item.move", ...moves[0]! } : { type: "items.move", moves },
          group,
        );
        console.log(
          `moved ${item.id} to ${target.x},${target.y}` +
            (marks.length > 0 ? ` (with ${marks.length} annotation${marks.length === 1 ? "" : "s"})` : ""),
        );
      },
    ),
  );

/**
 * `allowUnknownOption` is what lets `mv itm -80 420` through with a negative
 * x — and the same permission hands us the FLAG as an operand when somebody
 * writes `mv itm --to 300,200` (an invention: the coordinates are
 * positional). Unchecked, `Number("--to")` is NaN, and NaN serializes to
 * null, so the item's position was permanently `null,null`. Say what was
 * wrong with what they typed.
 */
/**
 * `mv`'s positionals with every `x,y` token opened into two, so a comma pair
 * and two numbers are one grammar. Only a token that is exactly two numbers
 * splits; anything else (an item ref, a typo) passes through to be refused
 * where it was always refused.
 */
function splitCommaPairs(args: string[]): string[] {
  return args.flatMap((one) => (/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(one) ? one.split(",") : [one]));
}

function positionalXY(x: string | undefined, y: string | undefined): { x: number; y: number } {
  const at = { x: Number(x), y: Number(y) };
  if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) {
    const bad = [!Number.isFinite(at.x) ? x : null, !Number.isFinite(at.y) ? y : null]
      .filter((one) => one !== null)
      .join(" ");
    throw new Error(`x and y are positional numbers, e.g. \`isocan mv <item> 300 200\` — got: ${bad}`);
  }
  return at;
}

/** Send a tidy as ONE op, so undo takes the whole gesture back. */
async function applyMoves(
  ctx: Ctx,
  canvasId: string,
  moves: Array<{ itemId: string; x: number; y: number }>,
  done: string,
  group?: string,
): Promise<void> {
  if (moves.length === 0) {
    console.log("already there — nothing moved");
    return;
  }
  await sendOp(
    ctx,
    canvasId,
    moves.length === 1 ? { type: "item.move", ...moves[0]! } : { type: "items.move", moves },
    group,
  );
  console.log(done);
}

program
  .command("react <emoji> <items...>")
  .description(
    "Wear an emoji on items — the same marks the canvas shows as chips; --off takes yours back",
  )
  .option("--off", "take your reaction back")
  .option("--who", "say who else is wearing it, rather than the count")
  .option("--at <x,y>", "place it on a part of the item — fractions of its box, 0..1 each, e.g. 0.4,0.6 (a heat-map dot)")
  .action(
    run(async (emoji: string, refs: string[], opts: { off?: boolean; who?: boolean; at?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const items = refs.map((ref) => resolveItem(snapshot, ref));
      // A dot is a point ON the item: fractions, so the same part of the
      // sketch at every size, and the same op the app writes when you click.
      const at = opts.at === undefined ? undefined : parseXY(opts.at);
      if (at && !(at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1)) {
        throw new Error(`--at is a point on the item as fractions of its box, 0..1 each — got: ${opts.at}`);
      }
      if (at && opts.off) throw new Error("--at places a mark; --off takes one back — one or the other");
      // Reactions store ids and nothing else, so a name has to be looked up
      // NOW — which is the point: a rename reaches what somebody reacted to
      // before it (`lib/names.ts`, and the same rule mentions live by).
      const names = opts.who ? await ctx.client.actorNames() : undefined;
      const lines: string[] = [];
      for (const item of items) {
        // The op says what should be TRUE, not "flip it" — so running this
        // twice is not a way to react twice, and the inverse is exact.
        await sendOp(ctx, p.id, {
          type: "item.react",
          itemId: item.id,
          emoji,
          on: !opts.off,
          ...(at ? { at } : {}),
        });
        const worn = (item.reactions?.[emoji] ?? []).filter((id) => id !== ctx.actor.id);
        const after = opts.off ? worn : [...worn, ctx.actor.id];
        lines.push(
          opts.who
            ? `${emoji} ${item.title} — ${after.length === 0 ? "nobody" : after.map((id) => names?.[id] ?? id).join(", ")}`
            : `${emoji} ${item.title} — ${after.length}`,
        );
      }
      if (ctx.json) {
        return printJson(
          items.map((item) => ({ itemId: item.id, emoji, on: !opts.off })),
        );
      }
      for (const line of lines) console.log(line);
    }),
  );

program
  .command("align <items...>")
  .description("Line items up on an edge — what the canvas's guides do, as a verb")
  .requiredOption(
    "--to <edge>",
    `left | hcenter | right | top | vcenter | bottom`,
  )
  .option("--dry-run", "report geometry without writing on a group canvas")
  .action(
    run(async (refs: string[], opts: { to: string; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const edge = opts.to.toLowerCase();
      if (!ALIGN_EDGES.includes(edge as never)) {
        throw new Error(`--to expects one of ${ALIGN_EDGES.join(", ")}, got: ${opts.to}`);
      }
      if (snapshot.project.groupMode === "groups") return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).arrange(refs, { kind: "align", edge: (edge === "hcenter" ? "center" : edge === "vcenter" ? "middle" : edge) as never }, opts));
      if (opts.dryRun) throw new Error("align --dry-run requires a group-enabled canvas");
      const items = refs.map((ref) => resolveItem(snapshot, ref));
      const moves = alignMoves(items, edge as never);
      await applyMoves(ctx, p.id, moves, `aligned ${items.length} items to ${edge}`);
    }),
  );

program
  .command("fit <items...>")
  .description("Grow items to the size their content wants, and settle them so nothing overlaps")
  .option("--size <WxH>", "the size to grow to, when the file cannot say")
  .option("--dry-run", "report final frames without writing on a group canvas")
  .action(
    run(async (refs: string[], opts: { size?: string; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const items = refs.map((ref) => resolveItem(snapshot, ref));
      const asked = opts.size ? sizeFor(opts.size, { width: 0, height: 0 }) : null;

      const targets: FitTarget[] = [];
      const unmeasurable: string[] = [];
      for (const item of items) {
        if (snapshot.project.groupMode === "groups" && isGroupItem(item)) continue;
        if (asked) {
          targets.push({ itemId: item.id, ...asked });
          continue;
        }
        // What the file itself says. An SVG carries a viewBox and a PNG or
        // JPEG carries its dimensions in the header; an HTML page carries
        // nothing, because its size is whatever a browser decides when it lays
        // it out. So the CLI asks for one rather than inventing it.
        // A caption's content is its words at its look, which core can size
        // without a browser — the same answer `⇧F` gets on the canvas.
        const size = isTextItem(item)
          ? textNodeFit(item, await currentText(ctx, p.id, item))
          : await intrinsicSize(ctx, p.id, item);
        if (size) targets.push({ itemId: item.id, ...size });
        else unmeasurable.push(item.title || item.id);
      }
      if (unmeasurable.length > 0 && targets.length === 0 && !items.some(isGroupItem)) {
        throw new Error(
          `only a browser can measure a page: pass --size WxH for ${unmeasurable.join(", ")} ` +
            `(or press Shift F on the canvas, which measures it)`,
        );
      }
      if (snapshot.project.groupMode === "groups") {
        if (unmeasurable.length) throw new Error(`pass --size WxH for ${unmeasurable.join(", ")}; no part of the fit was written`);
        const requested = [...targets, ...items.filter(isGroupItem).map((item) => ({ itemId: item.id, ...(asked ?? {}) }))];
        return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).fit(requested, opts));
      }
      const { resizes, moves } = fitMoves(snapshot.canvas, targets);
      if (opts.dryRun) throw new Error("fit --dry-run requires a group-enabled canvas");
      for (const r of resizes) {
        await sendOp(ctx, p.id, { type: "item.resize", itemId: r.itemId, width: r.width, height: r.height });
      }
      if (moves.length > 0) await applyMoves(ctx, p.id, moves, `fitted ${targets.length} items`);
      else console.log(`fitted ${targets.length} items`);
      for (const name of unmeasurable) {
        console.log(`  skipped ${name} — only a browser can measure a page; pass --size`);
      }
    }),
  );

program
  .command("distribute <items...>")
  .description("Even out the gaps between items — the canvas's spacing measures, as a verb")
  .requiredOption("--axis <h|v>", "h across, v down")
  .option("--dry-run", "report geometry without writing on a group canvas")
  .action(
    run(async (refs: string[], opts: { axis: string; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const axis = opts.axis.toLowerCase();
      if (axis !== "h" && axis !== "v") throw new Error(`--axis expects h or v, got: ${opts.axis}`);
      if (snapshot.project.groupMode === "groups") return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).arrange(refs, { kind: "distribute", axis }, opts));
      if (opts.dryRun) throw new Error("distribute --dry-run requires a group-enabled canvas");
      const items = refs.map((ref) => resolveItem(snapshot, ref));
      const moves = distributeMoves(items, axis);
      await applyMoves(ctx, p.id, moves, `spaced ${items.length} items ${axis === "h" ? "across" : "down"}`);
    }),
  );

program
  .command("merge <items...>")
  .description("Several drawings into one — what holding P does, as a verb")
  .option("--title <title>", "name for the merged drawing")
  .option("--keep", "leave the originals on the canvas instead of trashing them")
  .action(
    run(async (refs: string[], opts: { title?: string; keep?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      if (refs.length < 2) throw new Error("merge wants at least two drawings");
      const items = refs.map((ref) => resolveItem(snapshot, ref));
      const notInk = items.filter((item) => !isDrawingItem(item));
      if (notInk.length > 0) {
        throw new Error(
          `not ink: ${notInk.map((i) => i.title).join(", ")} — merge is for drawings (isocan ls --kind drawing)`,
        );
      }

      // Read every part before writing anything: a merge that half-happens
      // leaves a canvas nobody can put back by hand.
      const parts = [];
      for (const item of items) {
        const version = item.versions.find((v) => v.id === item.currentVersionId);
        if (!version) throw new Error(`${item.title} has no current version`);
        const blob = await ctx.client.downloadBlob(p.id, version.blobHash);
        parts.push({ id: item.title, svg: blob.toString("utf8") });
      }
      const { svg, bounds } = mergeDrawings(parts);

      await narrate(ctx, p.id, { status: `merging ${items.length} drawings…` });
      const upload = await ctx.client.uploadBlob(
        p.id,
        Buffer.from(svg, "utf8"),
        DRAWING_MIME,
        DRAWING_FILENAME,
      );
      const itemId = newItemId();
      // Whole world units, the way the Pen places ink: the item box and the
      // SVG viewBox must be the same box or the strokes land somewhere else.
      const x = Math.floor(bounds.minX);
      const y = Math.floor(bounds.minY);
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId,
        version: {
          id: newVersionId(),
          blobHash: upload.blobHash,
          mimeType: DRAWING_MIME,
          filename: DRAWING_FILENAME,
          size: upload.size,
        },
        width: Math.ceil(bounds.maxX) - x,
        height: Math.ceil(bounds.maxY) - y,
        // Not `chosen`: ink is where the pen drew it, meaningful by kind
        // (`positionIsMeaningful`), so it needs no flag to stay put.
        placement: { x, y },
        title: opts.title ?? DRAWING_TITLE,
        /** The merged ink is the only thing that knows what the merge is
         *  made of: the parts' own recorded colours would have to be weighed
         *  by length to combine, and that weighing is exactly what
         *  `inkColour` does once the strokes are back. */
        properties: drawingProperties(inkFromSvg(svg)),
      });
      // Two ops, so two undos — said out loud rather than discovered. The
      // originals go to the TRASH, not the void: a merge you disagree with is
      // one `isocan restore` from being reversed.
      if (!opts.keep) {
        await sendOp(ctx, p.id, { type: "items.delete", itemIds: items.map((i) => i.id) });
      }
      if (ctx.json) return printJson({ itemId, merged: items.map((i) => i.id) });
      console.error(
        `${itemId} — ${items.length} drawings in one` +
          (opts.keep ? " (originals kept)" : `, originals in the trash (isocan restore ${items[0]!.id})`) +
          (opts.keep ? "" : "\nthat was two ops: undo twice to put it all back"),
      );
    }),
  );

program
  .command("shortcuts")
  .description("Every key the canvas answers to — the same list the app's ? panel shows")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      // The list is core's, not the app's: an agent telling somebody which key
      // to press must be reading the same page they are looking at.
      if (ctx.json) return printJson([...SHORTCUTS, ...markShortcuts()]);
      console.log(shortcutsAsText());
    }),
  );

program
  /**
   * **`tidy`, and `format` is what it used to be called** (7 Sep 2026).
   *
   * The verb was `format` and its own description began "Tidy the canvas" —
   * so the operation had two names before anybody tried to use it. The web
   * menu said Tidy, its separator said Format, and the agent guide carried a
   * tool example labelled "Tidy" whose `does` was `/format`: three words for
   * two operations, disagreeing with each other on screen.
   *
   * Dion named the distinction that settles it. **Tidy is where there is room
   * to move things**; align is "align to what — vertical? horizontal?" and is
   * incomplete until you say. Two operations, and now two words.
   *
   * `format` stays as an alias rather than a deprecation, because it is named
   * in `agent-guide.md` and agents have it in their habits — a contract, and
   * the cost of keeping it is one line.
   */
  .command("tidy [mode] [items...]")
  .alias("format")
  .description(
    "Tidy — name items to line them up where they are (`in-place`, the default with items); the canvas: `grid` re-deals onto a lattice (default), `smart` reads it",
  )
  .option("--dry-run", "say what would move, move nothing")
  .option("--per-row <n>", "how many per row")
  .option("--in <group>", "tidy direct group members; legacy areas use item centres")
  .action(
    run(async (
      mode: string | undefined,
      refs: string[],
      opts: { dryRun?: boolean; perRow?: string; in?: string },
      cmd: Command,
    ) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const perRow = opts.perRow === undefined ? undefined : Number(opts.perRow);
      /**
       * **`isocan tidy <items...>` lines THOSE up where they are** (14 Oct
       * 2026). The mode is optional, so a first word that is not one is the
       * first item — and named items with no mode get `in-place`, the same
       * default the app's Tidy row has: the arrangement kept, its lines
       * straightened. `grid <items...>` still re-deals them onto a lattice.
       */
      if (mode !== undefined && !isFormatMode(mode) && (refs.length > 0 || snapshot.canvas.items[mode] || /^itm_/.test(mode))) {
        refs = [mode, ...refs];
        mode = undefined;
      }
      if (snapshot.project.groupMode === "groups") {
        if (perRow !== undefined && (!Number.isInteger(perRow) || perRow < 1)) throw new Error("--per-row expects a positive integer");
        if (mode !== undefined && !isFormatMode(mode)) throw new Error(`not a format: ${mode}`);
        if (refs.length && opts.in) throw new Error("choose named items or --in <group>");
        const groups = new CanvasGroups(ctx.client, p.id, () => ctx.actor);
        if (opts.in && perRow === undefined && mode !== "smart" && mode !== "in-place") return reportCanvasGroup(ctx, await groups.layout(opts.in, {}, { tidy: true, dryRun: !!opts.dryRun }));
        const ids = refs.length ? refs : opts.in ? groupChildren(snapshot.canvas, resolveCanvasGroupRef(snapshot.canvas, opts.in, true).id).map((item) => item.id) : groupSelectionRoots(snapshot.canvas, Object.keys(snapshot.canvas.items));
        return reportCanvasGroup(ctx, await groups.arrange(ids, { kind: "tidy", mode: mode ?? (refs.length ? "in-place" : "grid"), ...(opts.in ? { containerId: resolveCanvasGroupRef(snapshot.canvas, opts.in, true).id } : {}), ...(perRow !== undefined ? { perRow } : {}) }, opts));
      }
      /**
       * `--in <area>`: the same arrangement over the sheet's contents only,
       * starting at the sheet's inner corner — a wall formatted as a wall.
       * The rest of the canvas is not in the fold, so it does not move.
       */
      const area = opts.in === undefined ? null : findArea(snapshot.canvas, opts.in);
      if (opts.in !== undefined && !area) {
        throw new Error(`no area called "${opts.in}" — \`isocan area ls\` names them`);
      }
      /**
       * Naming items tidies THOSE, in the box they already occupy (#196) —
       * the same fold the app's Format menu reads, so a tidy of the same
       * selection lands on the same coordinates from either surface.
       */
      const picked = refs.length > 0 ? formatScope(snapshot.canvas, refs.map((ref) => resolveItem(snapshot, ref).id)) : null;
      if (refs.length > 0 && picked === null) {
        throw new Error("name at least two items to tidy — one is already arranged with respect to itself");
      }
      if (picked && area) {
        throw new Error("--in and named items are two answers to the same question: pick one");
      }
      const scope = picked
        ? picked.scope
        : area
          ? {
              ...snapshot.canvas,
              items: Object.fromEntries(itemsIn(snapshot.canvas, area).map((one) => [one.id, one])),
            }
          : snapshot.canvas;
      const origin = picked ? picked.origin : area ? { x: areaInner(area).x, y: areaInner(area).y } : undefined;
      if (perRow !== undefined && (!Number.isFinite(perRow) || perRow < 1)) {
        throw new Error(`--per-row wants a number: ${opts.perRow}`);
      }
      /**
       * **A bare `format` is a `grid`**, which is the arrangement that reads
       * nothing into the canvas. `smart` interprets — lineage, kinds, what
       * belongs under what — and moving somebody's work on an interpretation
       * should be asked for by name.
       */
      if (mode !== undefined && !isFormatMode(mode)) {
        throw new Error(`not a format: ${mode} — ${FORMAT_MODES.join(", ")}`);
      }
      const chosen: FormatMode | undefined = mode ?? (picked ? "in-place" : undefined);
      // In place over named items reads the WHOLE canvas, so what was not
      // named is something to keep clear of rather than something to move.
      const moves = picked && chosen === "in-place"
        ? tidyMoves(snapshot.canvas, Object.keys(picked.scope.items))
        : formatMoves(scope, {
          ...(chosen ? { mode: chosen } : {}),
          ...(perRow === undefined ? {} : { perRow }),
          ...(origin ? { origin } : {}),
        });
      let areaResize: { width: number; height: number } | null = null;
      if (area) {
        const movesMap = new Map(moves.map((m) => [m.itemId, m]));
        const itemsWithMoves = itemsIn(snapshot.canvas, area).map((it) => {
          const m = movesMap.get(it.id);
          return m ? { ...it, x: m.x, y: m.y } : it;
        });
        areaResize = areaEnclosing(area, itemsWithMoves);
      }
      if (opts.dryRun) {
        if (ctx.json) return printJson(areaResize ? { moves, areaResize } : moves);
        if (moves.length === 0 && !areaResize) return console.error("already formatted — nothing would move");
        if (moves.length > 0) {
          printTable(
            moves.map((m) => ({
              item: m.itemId,
              title: truncate(snapshot.canvas.items[m.itemId]?.title ?? "?", 28),
              from: `${snapshot.canvas.items[m.itemId]?.x},${snapshot.canvas.items[m.itemId]?.y}`,
              to: `${m.x},${m.y}`,
            })),
          );
        }
        if (area && areaResize) {
          console.log(`area "${area.title}" will resize from ${area.width}x${area.height} to ${areaResize.width}x${areaResize.height}`);
        }
        return;
      }
      const group = (area && areaResize && moves.length > 0) ? newGroupId() : undefined;
      if (area && areaResize) {
        await sendOp(
          ctx,
          p.id,
          { type: "item.resize", itemId: area.id, width: areaResize.width, height: areaResize.height },
          group,
        );
      }
      // One items.move, so the whole tidy is one undo. A tidy you cannot take
      // back in one press is a tidy nobody dares run.
      await applyMoves(
        ctx,
        p.id,
        moves,
        `formatted ${moves.length} items${areaResize ? ` and expanded "${area!.title}" to ${areaResize.width}x${areaResize.height}` : ""}`,
        group,
      );
    }),
  );

program
  .command("set <item>")
  .description("Update an item's title/description/properties; --size resizes it")
  .option("--title <title>")
  .option("-d, --description <text>")
  .option("--prop <k=v>", "set a property (repeatable)", collectProp, {})
  .option("--rm-prop <key>", "remove a property (repeatable)", (v: string, prev: string[]) => [...prev, v], [])
  .option("--size <WxH>", "resize, e.g. 480x360; groups scale their contents")
  .option("--actual-size", "reset to 100% natural or kind-calibrated size")
  .option("--source <source>", "with --title: title provenance for CAS (user | agent | auto)")
  .option("--dry-run", "preview a metadata/size update without writing on a group canvas")
  .option(
    "--file <path>",
    "back this item with a file at <path>, relative to the bound directory (--file '' unbacks it)",
  )
  .option(
    "--visual-file <path>",
    "back this item's visualizer with a file at <path> (--visual-file '' unbacks it)",
  )
  .option(
    "--visual <file>",
    "attach or update companion visualizer blob with <file>",
  )
  .option("--wireframe <file>", "attach or update wireframe face in-place on the current version")
  .option("--mid-fi <file>", "attach or update mid-fi face in-place on the current version")
  .option("--hi-fi <file>", "attach or update hi-fi face in-place on the current version")
  .option("--prototype <file>", "attach or update prototype face in-place on the current version")
  .option("--face <face>", "set active face (wireframe, mid-fi, hi-fi, prototype, visual, source, or auto)")
  .option(
    "--keep-filename",
    "rename the item but leave the file under its old name (default: the file follows the title)",
  )
  .action(
    run(
      async (
        ref: string,
        opts: {
          title?: string;
          description?: string;
          prop: Record<string, string>;
          rmProp: string[];
          size?: string;
          actualSize?: boolean;
          source?: string;
          dryRun?: boolean;
          keepFilename?: boolean;
          file?: string;
          visualFile?: string;
          visual?: string;
          wireframe?: string;
          midFi?: string;
          hiFi?: string;
          prototype?: string;
          face?: string;
        },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const item = resolveItem(snapshot, ref);
        await narrate(ctx, p.id, {
          activity: { kind: "working", itemId: item.id },
          cursor: itemCenter(item),
          status: `updating "${truncate(item.title || item.id, 24)}"…`,
        });
        const patch = metaPatch(opts);
        const titleCas = applyTitleSourceOption(item, opts, patch);
        if (titleCas.blocked) {
          console.log(`kept title on ${item.id} (titleSource "${titleCas.currentSource}" outranks "${titleCas.incoming}")`);
          if (!Object.keys(patch).length && !opts.size && !opts.actualSize && !opts.visual && !opts.file && !opts.visualFile && !opts.face && !opts.wireframe && !opts.midFi && !opts.hiFi && !opts.prototype) return;
        }
        if (opts.size && opts.actualSize) throw new Error("choose --size or --actual-size, not both");
        if (opts.face !== undefined) {
          const trimmedFace = opts.face.trim();
          if (trimmedFace === "" || trimmedFace === "auto" || trimmedFace === "clear") {
            patch.removeProperties = [...(patch.removeProperties ?? []), FACE_PROP];
          } else {
            patch.properties = { ...(patch.properties ?? {}), [FACE_PROP]: parseFaceChoice(trimmedFace) };
          }
        }
        const faces = await uploadNamedFaces(ctx, p.id, opts);
        /**
         * **Where this item belongs on disk** — a canvas fact, so it rides
         * as a property on the same op every other property rides
         * (`docs/projects/workbench/files-on-disk.md`). `--file ''` unbacks
         * it: the item stays, it simply stops claiming a place.
         *
         * Nothing is written here. Backing an item says where it goes;
         * `isocan save` is the gesture that takes it there, and keeping the
         * two apart is the whole point — an agent decides for itself whether
         * a screen it just made is a file.
         */
        if (opts.file !== undefined) {
          if (opts.file.trim() === "") {
            patch.removeProperties = [...(patch.removeProperties ?? []), FILE_PROP];
          } else {
            const clean = cleanFilePath(opts.file);
            if (!clean) {
              throw new Error(
                `${opts.file} is not a path this canvas can name — relative to the bound directory, no dot segments`,
              );
            }
            patch.properties = { ...(patch.properties ?? {}), [FILE_PROP]: clean };
          }
        }
        if (opts.visualFile !== undefined) {
          if (opts.visualFile.trim() === "") {
            patch.removeProperties = [...(patch.removeProperties ?? []), VISUAL_FILE_PROP];
          } else {
            const clean = cleanFilePath(opts.visualFile);
            if (!clean) {
              throw new Error(
                `${opts.visualFile} is not a path this canvas can name — relative to the bound directory, no dot segments`,
              );
            }
            patch.properties = { ...(patch.properties ?? {}), [VISUAL_FILE_PROP]: clean };
          }
        }
        /**
         * **A caption restyled by property takes the box its words need at
         * the new look.** `--prop textStyle=heading` on a note measured at
         * body size drew 32px type in a 16px box, and the second line was cut
         * in half (23 Sep 2026). Core's `textNodeRefit` answers, grow-only,
         * and the resize rides in the same act; `--size` still wins outright.
         */
        /**
         * **A text node's colour and font, read through the bar's doors** —
         * `textColor=Red` lands as `red`, `textFont=fraunces` as `Fraunces`
         * with its face beside it, `auto`/`none` as a removal, anything else
         * refused with the list (core `textPropsPatch`). A hex that will not
         * read in one theme is said here and set anyway: it was chosen
         * exactly.
         */
        if (isTextItem(item) && patch.properties) {
          const { warnings, ...normalised } = textPropsPatch(item, patch, p);
          delete patch.properties;
          delete patch.removeProperties;
          Object.assign(patch, normalised);
          for (const warning of warnings) console.error(`warning: ${warning}`);
        }
        const refit =
          !opts.size && !opts.actualSize && (patch.properties || patch.removeProperties) && isTextItem(item)
            ? textNodeRefit(item, await currentText(ctx, p.id, item), patch)
            : null;
        const actual = opts.actualSize ? await resolveActualSize(ctx, p.id, item) : undefined;
        const requestedSize = opts.size ? sizeFor(opts.size, { width: 0, height: 0 }) : (actual ?? refit ?? undefined);
        if (snapshot.project.groupMode === "groups" && !opts.visual) {
          if (!Object.keys(patch).length && !requestedSize && !faces) throw new Error("nothing to change");
          if (!Object.keys(patch).length && !faces && requestedSize) return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).resize(item.id, requestedSize, opts));
          const current = item.versions.find((version) => version.id === item.currentVersionId);
          const filename = opts.title !== undefined && !opts.keepFilename && current ? renamedFilename(snapshot.canvas, item.id, opts.title, current.filename) : undefined;
          return reportCanvasGroup(ctx, await new CanvasGroups(ctx.client, p.id, () => ctx.actor).update(item.id, { patch, ...(faces ? { faces } : {}), ...(filename && filename !== current?.filename ? { filename } : {}), ...(requestedSize ? { size: requestedSize } : {}) }, opts));
        }
        if (opts.dryRun) throw new Error("set --dry-run requires a group-enabled canvas and a metadata/size edit");
        if (snapshot.project.groupMode === "groups" && opts.visual && (Object.keys(patch).length || requestedSize || faces)) throw new Error("a visual version and metadata/size edits are separate acts; issue set --visual on its own");
        let did = false;
        if (opts.visual) {
          const visRaw = await fs.readFile(opts.visual);
          const visFilename = path.basename(opts.visual);
          const visMime = mimeFor(visFilename);
          let visData = visRaw;
          if (visMime === "text/html") {
            const inlined = await inlineHtmlAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          } else if (visMime === "text/markdown") {
            const inlined = await inlineMarkdownAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          }
          const visUpload = await ctx.client.uploadBlob(p.id, visData, visMime, visFilename);
          const current = item.versions.find((v) => v.id === item.currentVersionId)!;
          const versionId = newVersionId();
          await sendOp(ctx, p.id, {
            type: "item.addVersion",
            itemId: item.id,
            version: {
              id: versionId,
              blobHash: current.blobHash,
              mimeType: current.mimeType,
              filename: current.filename,
              size: current.size,
              visual: {
                blobHash: visUpload.blobHash,
                mimeType: visMime,
                filename: visFilename,
                size: visUpload.size,
              },
              ...(current.faces ? { faces: current.faces } : {}),
            },
          });
          console.log(`updated visual face on ${item.id} (${visFilename})`);
          did = true;
        }
        if (Object.keys(patch).length > 0 || faces) {
          // Renaming an item renames its file — the same act the web app
          // performs, through the same op, or the two would disagree about
          // what `isocan get` hands you after a rename.
          const current = item.versions.find((v) => v.id === item.currentVersionId);
          const filename =
            opts.title !== undefined && !opts.keepFilename && current
              ? renamedFilename(snapshot.canvas, item.id, opts.title, current.filename)
              : undefined;
          await sendOp(ctx, p.id, {
            type: "item.update",
            itemId: item.id,
            patch,
            ...(faces ? { faces } : {}),
            ...(filename && filename !== current?.filename ? { filename } : {}),
          });
          if (filename && filename !== current?.filename) {
            console.log(`file renamed to ${filename}`);
          }
          did = true;
        }
        if (opts.size) {
          const match = opts.size.match(/^(\d+)x(\d+)$/);
          if (!match) throw new Error(`--size expects WxH, got: ${opts.size}`);
          await sendOp(ctx, p.id, {
            type: "item.resize",
            itemId: item.id,
            width: Number(match[1]),
            height: Number(match[2]),
          });
          did = true;
        } else if (actual) {
          await sendOp(ctx, p.id, { type: "item.resize", itemId: item.id, ...actual });
          did = true;
        } else if (refit) {
          await sendOp(ctx, p.id, { type: "item.resize", itemId: item.id, ...refit });
        }
        if (!did) throw new Error("nothing to change");
        console.log(`updated ${item.id}`);
      },
    ),
  );

program
  .command("edit <item> [file]")
  .description("Create a new version — from a file, or in $EDITOR; with --if-version, only if nobody changed the item first")
  .option("--visual <file>", "companion visualizer file to render on the canvas")
  .option("--wireframe <file>", "attach or update wireframe face on the new version")
  .option("--mid-fi <file>", "attach or update mid-fi face on the new version")
  .option("--hi-fi <file>", "attach or update hi-fi face on the new version")
  .option("--prototype <file>", "attach or update prototype face on the new version")
  .option("--face <face>", "set active face (wireframe, mid-fi, hi-fi, prototype, visual, source)")
  .option("--if-version <versionId>", "edit only if this is still the item's current version — otherwise write nothing and exit 4")
  .option("--expect <ver>", "require this version id or content hash before applying (409 conflict on mismatch)")
  .option("--if-meta <json>", `with --if-version: also require this exact {"title","properties"} — what the last --json answer printed`)
  .option("--title <title>", "with --if-version: retitle in the same act")
  .option("--prop <k=v>", "with --if-version: set a property in the same act (repeatable)", collectProp, {})
  .option("--rm-prop <key>", "with --if-version: remove a property in the same act (repeatable)", (v: string, prev: string[]) => [...prev, v], [])
  .option("--op-id <id>", "with --if-version: this edit's own id (op_…), the same on every retry — a repeat answers with what already landed")
  .addHelpText(
    "after",
    `
A conditional edit is one act: the new content and any --title/--prop land
together, or nothing does.

  isocan --json edit "Pulse" pulse.md --if-version ver_abc --op-id op_week41pulse
  # → {"status":"applied","versionId":"ver_def","title":…,"properties":…}   exit 0
  # → {"status":"replayed", …}  the same op id had already landed            exit 0
  # → {"status":"conflict","currentVersionId":"ver_xyz", …}  nothing written  exit ${EXIT_CONFLICT}
  # → {"status":"unsupported", …}  the home predates conditional edits       exit ${EXIT_UNSUPPORTED}

Pass the last answer's title and properties back as --if-meta to also refuse
when a person renamed or re-tagged the card. It never falls back to an
unconditional edit.`,
  )
  .action(
    run(async (ref: string, file: string | undefined, opts: { visual?: string; wireframe?: string; midFi?: string; hiFi?: string; prototype?: string; face?: string; ifVersion?: string; expect?: string; ifMeta?: string; title?: string; prop: Record<string, string>; rmProp: string[]; opId?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const patch = metaPatch(opts);
      const chosenFace = opts.face !== undefined ? parseFaceChoice(opts.face) : undefined;
      if (chosenFace && opts.ifVersion) {
        patch.properties = { ...(patch.properties ?? {}), [FACE_PROP]: chosenFace };
      }
      if (!opts.ifVersion && (opts.ifMeta || opts.opId || Object.keys(patch).length > 0)) {
        throw new Error("--if-meta, --op-id, --title, --prop and --rm-prop travel with a conditional edit — add --if-version <versionId> (`isocan --json versions <item>` prints the current one)");
      }
      const expectedMeta = opts.ifMeta ? parseExpectedMeta(opts.ifMeta) : undefined;
      const callerOpId = opts.opId ? parseOpId(opts.opId) : undefined;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const settle = (result: ConditionalEditResult) => {
        if (result.status === "conflict") process.exitCode = EXIT_CONFLICT;
        if (result.status === "unsupported") process.exitCode = EXIT_UNSUPPORTED;
        if (ctx.json) printJson(result);
        else (result.status === "applied" || result.status === "replayed" ? console.log : console.error)(conditionalEditSentence(result));
      };
      // Stale already, and not a retry: say so before anything is uploaded.
      if (opts.ifVersion && !callerOpId) {
        const stale = staleBeforeSending(item, opts.ifVersion, expectedMeta);
        if (stale) return settle(conflictResult(item, opts.ifVersion, stale));
      }
      const current = item.versions.find((v) => v.id === item.currentVersionId)!;
      // Announce the edit BEFORE the slow part (upload, or a human in
      // $EDITOR) — the applied op will resolve this back into "done".
      await narrate(ctx, p.id, {
        activity: { kind: "working", itemId: item.id },
        cursor: itemCenter(item),
        status: `editing "${truncate(item.title || item.id, 24)}"…`,
      });

      const uploadedFaces = await uploadNamedFaces(ctx, p.id, opts);
      const mergedFaces =
        current.faces || uploadedFaces
          ? { ...(current.faces ?? {}), ...(uploadedFaces ?? {}) }
          : undefined;

      let visualFace: VisualFace | undefined;
      let data: Buffer;
      let filename: string;
      let mimeType: string;
      if (file) {
        const raw = await fs.readFile(file);
        // A new version of the SAME item: a file whose name says nothing about
        // its type (`/tmp/itm_x`, a mktemp) keeps the item's own name and type
        // rather than becoming `application/octet-stream`. Thirteen slides of a
        // talk turned into raw bytes that way on 14 Oct 2026 (lessons.md #122).
        const given = path.basename(file);
        const typed = mimeFromName(given) !== undefined;
        filename = typed ? given : current.filename;
        mimeType = typed ? mimeFor(given) : current.mimeType;
        data = raw;
        if (opts.visual) {
          const visRaw = await fs.readFile(opts.visual);
          const visFilename = path.basename(opts.visual);
          const visMime = mimeFor(visFilename);
          let visData = visRaw;
          if (visMime === "text/html") {
            const inlined = await inlineHtmlAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          } else if (visMime === "text/markdown") {
            const inlined = await inlineMarkdownAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          }
          const visUpload = await ctx.client.uploadBlob(p.id, visData, visMime, visFilename);
          visualFace = {
            blobHash: visUpload.blobHash,
            mimeType: visMime,
            filename: visFilename,
            size: visUpload.size,
          };
        } else if (mimeType === "text/html" || (mimeType === "text/markdown" && (!current.visual || (current.visual.mimeType === mimeType && !item.properties[VISUAL_FILE_PROP])))) {
          const inlined = await (mimeType === "text/markdown" ? inlineMarkdownAssets : inlineHtmlAssets)(file, raw.toString("utf8"));
          if (inlined !== raw.toString("utf8")) {
            const inlinedData = Buffer.from(inlined, "utf8");
            const visUpload = await ctx.client.uploadBlob(p.id, inlinedData, mimeType, filename);
            visualFace = {
              blobHash: visUpload.blobHash,
              mimeType,
              filename,
              size: visUpload.size,
            };
          }
        } else if (current.visual) {
          visualFace = current.visual;
        }
      } else if (opts.visual || uploadedFaces) {
        data = await ctx.client.downloadBlob(p.id, current.blobHash);
        filename = current.filename;
        mimeType = current.mimeType;
        if (opts.visual) {
          const visRaw = await fs.readFile(opts.visual);
          const visFilename = path.basename(opts.visual);
          const visMime = mimeFor(visFilename);
          let visData = visRaw;
          if (visMime === "text/html") {
            const inlined = await inlineHtmlAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          } else if (visMime === "text/markdown") {
            const inlined = await inlineMarkdownAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          }
          const visUpload = await ctx.client.uploadBlob(p.id, visData, visMime, visFilename);
          visualFace = {
            blobHash: visUpload.blobHash,
            mimeType: visMime,
            filename: visFilename,
            size: visUpload.size,
          };
        } else if (current.visual) {
          visualFace = current.visual;
        }
      } else {
        const editor = process.env.EDITOR ?? process.env.VISUAL;
        if (!editor) throw new Error("no $EDITOR set — pass a file instead");
        const original = await ctx.client.downloadBlob(p.id, current.blobHash);
        const tmp = path.join(await fs.mkdtemp(path.join(os.tmpdir(), "isocan-edit-")), current.filename);
        await fs.writeFile(tmp, original);
        const status = spawnSync(editor, [tmp], { stdio: "inherit", shell: false });
        if (status.status !== 0) throw new Error(`${editor} exited with ${status.status}`);
        data = await fs.readFile(tmp);
        if (data.equals(original) && !opts.visual) {
          console.log("no changes — no new version created");
          return;
        }
        filename = current.filename;
        mimeType = current.mimeType;
        if (opts.visual) {
          const visRaw = await fs.readFile(opts.visual);
          const visFilename = path.basename(opts.visual);
          const visMime = mimeFor(visFilename);
          let visData = visRaw;
          if (visMime === "text/html") {
            const inlined = await inlineHtmlAssets(opts.visual, visRaw.toString("utf8"));
            visData = Buffer.from(inlined, "utf8");
          }
          const visUpload = await ctx.client.uploadBlob(p.id, visData, visMime, visFilename);
          visualFace = {
            blobHash: visUpload.blobHash,
            mimeType: visMime,
            filename: visFilename,
            size: visUpload.size,
          };
        } else if ((mimeType === "text/html" && current.visual) || (mimeType === "text/markdown" && (!current.visual || (current.visual.mimeType === mimeType && !item.properties[VISUAL_FILE_PROP])))) {
          const assetBase = mimeType === "text/markdown" ? path.resolve(item.properties[FILE_PROP] ?? item.properties[SOURCE_PATH_PROP] ?? current.filename) : tmp;
          const inlined = await (mimeType === "text/markdown" ? inlineMarkdownAssets : inlineHtmlAssets)(assetBase, data.toString("utf8"));
          const inlinedData = Buffer.from(inlined, "utf8");
          const visUpload = await ctx.client.uploadBlob(p.id, inlinedData, mimeType, filename);
          visualFace = {
            blobHash: visUpload.blobHash,
            mimeType,
            filename,
            size: visUpload.size,
          };
        } else if (current.visual) {
          visualFace = current.visual;
        }
      }

      const upload = await ctx.client.uploadBlob(p.id, data, mimeType, filename);
      const versionId = newVersionId();
      const version = {
        id: versionId,
        blobHash: upload.blobHash,
        mimeType,
        filename,
        size: upload.size,
        ...(visualFace ? { visual: visualFace } : {}),
        ...(mergedFaces ? { faces: mergedFaces } : {}),
      };
      if (opts.ifVersion) {
        // One op, sent once under its own id, and never an unconditional
        // write behind it: the home's refusal is the answer.
        const opId = callerOpId ?? newOpId();
        const reread = async () => resolveItem(await ctx.client.snapshot(p.id), item.id);
        try {
          const response = await ctx.client.sendOp(p.id, ctx.actor, conditionalEditOp(item.id, version, opts.ifVersion, patch, expectedMeta), undefined, undefined, undefined, undefined, undefined, opId);
          return settle(appliedResult(response, await reread(), versionId, opId));
        } catch (err) {
          if (err instanceof ApiError && err.code === "edit-conflict") return settle(conflictResult(await reread(), opts.ifVersion, "it changed while this edit was on its way"));
          if (err instanceof ApiError && err.code === "unknown-op") return settle({ status: "unsupported", itemId: item.id, reason: "this home does not know conditional edits (`item.edit`) — it is older than the CLI" });
          throw err;
        }
      }
      const expectPrecondition = opts.expect ? parseExpectFlag(opts.expect) : undefined;
      try {
        await sendOp(ctx, p.id, { type: "item.addVersion", itemId: item.id, version, ...(expectPrecondition ? { expect: expectPrecondition } : {}) });
      } catch (err) {
        if (handlePreconditionConflict(ctx, err)) return;
        throw err;
      }
      if (chosenFace) {
        const facePatch: MetaPatch = { properties: { [FACE_PROP]: chosenFace } };
        if (snapshot.project.groupMode === "groups") await new CanvasGroups(ctx.client, p.id, () => ctx.actor).update(item.id, { patch: facePatch });
        else await sendOp(ctx, p.id, { type: "item.update", itemId: item.id, patch: facePatch });
      }
      // New words in a caption's old box: grow it to hold them, the same
      // question `set` asks of a new look (core `textNodeRefit`). A short
      // label re-worded into a sentence otherwise shows its first line.
      const refit = mimeType === TEXT_MIME ? textNodeRefit(item, data.toString("utf8")) : null;
      if (refit) {
        if (snapshot.project.groupMode === "groups") await new CanvasGroups(ctx.client, p.id, () => ctx.actor).resize(item.id, refit);
        else await sendOp(ctx, p.id, { type: "item.resize", itemId: item.id, ...refit });
      }
      const audit = await scoreScreenOnArrival(ctx, p.id, item.id, mimeType);
      if (ctx.json) return printJson({ itemId: item.id, versionId, blobHash: upload.blobHash, versions: item.versions.length + 1, ...(audit ? { audit } : {}) });
      console.log(`new version ${versionId} of ${item.id} (${item.versions.length + 1} total)`);
      printArrivalAudit(audit);
    }),
  );

program
  .command("face <face> [items...]")
  .description("Switch the active face (wireframe, mid-fi, hi-fi, prototype, visual, source, or auto) on items or a group")
  .option("--in <group>", "switch the active face for an entire group")
  .action(
    run(async (faceArg: string, refs: string[], opts: { in?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const clear = faceArg === "auto" || faceArg === "clear" || faceArg === "";
      const chosen = clear ? null : parseFaceChoice(faceArg);
      const targets: Item[] = [];
      if (refs.length > 0) {
        for (const ref of refs) targets.push(resolveItem(snapshot, ref));
      } else if (opts.in) {
        const groupItem = resolveCanvasGroupRef(snapshot.canvas, opts.in, true);
        targets.push(groupItem, ...groupChildren(snapshot.canvas, groupItem.id));
      } else {
        throw new Error("pass one or more items, or --in <group>");
      }
      const patch: MetaPatch = chosen
        ? { properties: { [FACE_PROP]: chosen } }
        : { removeProperties: [FACE_PROP] };
      const groups = snapshot.project.groupMode === "groups" ? new CanvasGroups(ctx.client, p.id, () => ctx.actor) : null;
      for (const target of targets) {
        if (groups) {
          await groups.update(target.id, { patch });
        } else {
          await sendOp(ctx, p.id, { type: "item.update", itemId: target.id, patch });
        }
      }
      const ids = targets.map((t) => t.id);
      if (ctx.json) return printJson({ face: chosen, itemIds: ids });
      console.log(`set face=${chosen ?? "auto"} on ${ids.join(", ")}`);
    }),
  );

/**
 * **A screen's words, as data** — `isocan words <item>` (copy-edit phase 1).
 *
 * The copy deck (`@isocan/core/copy-deck`): every string in reading order
 * with its role and address, so an agent edits STRINGS and never the file.
 * `--apply <deck.json>` takes the deck back with a `to` beside each string
 * that changes and lands ONE new version: plain HTML is spliced here — only
 * those words' bytes change — and a wireframe goes to the module that
 * renders it (its words are its spec's), the writer `wire copy --apply` uses.
 * A string whose `text` no longer matches is refused by address, never
 * guessed. Named `words` because `copy` already copies items.
 */
const wordsCommand = program
  .command("words <item>")
  .description("A screen's words as a copy deck — each string's role, address and text in reading order; --apply <deck.json> writes edited strings (a `to` beside each) as one version, words only")
  .option("--apply <file>", "the deck as `words --json` printed it, with \"to\" beside each string to change")
  .option("--by <name>", "who wrote the words — recorded on a wireframe's spec, and in the receipt", "agent")
  .action(
    run(async (ref: string, opts: { apply?: string; by: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const current = item.versions.find((v) => v.id === item.currentVersionId);
      if (!current || current.mimeType !== "text/html") {
        throw new Error(`"${item.title || item.id}" is ${current ? current.mimeType : "empty"} — \`words\` reads HTML screens`);
      }
      const { applyCopyDeck, copyDeck, parseCopyEdits } = await import("@isocan/core/copy-deck");
      const html = (await ctx.client.downloadBlob(p.id, current.blobHash)).toString("utf8");
      const deck = copyDeck(html);
      const label = truncate(item.title || item.id, 24);

      if (!opts.apply) {
        if (ctx.json) return printJson({ itemId: item.id, versionId: current.id, ...deck });
        if (deck.unfleshed) {
          console.log(`"${label}" is a wireframe drawing bars — \`isocan wire flesh ${item.id}\` gives it words first`);
          return;
        }
        if (deck.strings.length === 0) {
          console.log(`"${label}" has no words`);
          return;
        }
        printTable(deck.strings.map((s) => ({ address: s.address, role: s.role, text: truncate(s.text.replace(/\s+/g, " "), 60) })));
        console.log(`${deck.strings.length} string${deck.strings.length === 1 ? "" : "s"} — \`isocan --json words ${item.id}\` prints the deck to edit; add "to" beside a string and \`--apply\` it`);
        return;
      }

      let edits;
      try {
        edits = parseCopyEdits(JSON.parse(await fs.readFile(opts.apply, "utf8")));
      } catch (error) {
        throw new Error(`${opts.apply}: ${(error as Error).message}`);
      }
      await narrate(ctx, p.id, {
        activity: { kind: "working", itemId: item.id },
        cursor: itemCenter(item),
        status: `rewording "${label}"…`,
      });

      if (deck.kind !== "html") {
        const writer = CLI_MODULES.find((m) => m.copy?.kind === deck.kind)?.copy;
        if (!writer) throw new Error(`"${label}" is a ${deck.kind} screen and no loaded module writes its words`);
        const r = await writer.apply(moduleHost, ctx, p.id, item.id, edits, opts.by);
        if (ctx.json) return printJson({ itemId: item.id, kind: deck.kind, changed: r.changed, ...(r.versionId ? { versionId: r.versionId } : {}), ...(r.group ? { group: r.group } : {}) });
        if (r.changed.length === 0) return void console.log(`"${label}" already says that — nothing written`);
        console.log(`${r.changed.length} string${r.changed.length === 1 ? "" : "s"} reworded on ${item.id}${r.note ? ` — ${r.note}` : ""}, one version — \`isocan undo\` takes it back`);
        return;
      }

      const out = applyCopyDeck(html, edits);
      if (!out.ok) {
        if (out.reason === "nothing changed") {
          if (ctx.json) return printJson({ itemId: item.id, kind: deck.kind, changed: [] });
          return void console.log(`"${label}" already says that — nothing written`);
        }
        throw new Error(out.reason);
      }
      const visualFace = await rewordVisualFace(ctx, p.id, current, deck, edits, label);
      const upload = await ctx.client.uploadBlob(p.id, Buffer.from(out.html, "utf8"), "text/html", current.filename);
      const versionId = newVersionId();
      await sendOp(ctx, p.id, {
        type: "item.addVersion",
        itemId: item.id,
        version: {
          id: versionId,
          blobHash: upload.blobHash,
          mimeType: "text/html",
          filename: current.filename,
          size: upload.size,
          ...(visualFace ? { visual: visualFace } : {}),
        },
      });
      if (ctx.json) return printJson({ itemId: item.id, kind: deck.kind, changed: out.changed, versionId, by: opts.by });
      console.log(`${out.changed.length} string${out.changed.length === 1 ? "" : "s"} reworded on ${item.id} by ${opts.by}, words only — new version ${versionId} (${item.versions.length + 1} total); \`isocan undo\` takes it back`);
    }),
  );

/**
 * **The visual face, reworded with its source** (copy-edit phases 1 and 2).
 * An HTML item whose current version has a visual face apart from its source
 * (assets inlined at add/edit) carries the same words in the same order: the
 * same edits land on it (`applyCopyDeckToFace`), or nothing lands. Returns
 * the face the new version should carry — the old one when there is none to
 * reword.
 */
async function rewordVisualFace(
  ctx: Ctx,
  canvasId: string,
  current: ItemVersion,
  deck: CopyDeck,
  edits: readonly CopyEdit[],
  label: string,
): Promise<ItemVersion["visual"]> {
  if (!current.visual || current.visual.blobHash === current.blobHash || current.visual.mimeType !== "text/html") return current.visual;
  const { applyCopyDeckToFace } = await import("@isocan/core/copy-deck");
  const visualHtml = (await ctx.client.downloadBlob(canvasId, current.visual.blobHash)).toString("utf8");
  const visualOut = applyCopyDeckToFace(deck, visualHtml, edits);
  if (!visualOut.ok) throw new Error(`"${label}": ${visualOut.reason}`);
  const filename = current.visual.filename ?? current.filename;
  const up = await ctx.client.uploadBlob(canvasId, Buffer.from(visualOut.html, "utf8"), "text/html", filename);
  return { blobHash: up.blobHash, mimeType: "text/html", filename, size: up.size };
}

/**
 * **N voices for a screen's words** — `isocan words vary <item>` (copy-edit
 * phase 2, journey scenes 1 and 6).
 *
 * Each voice is a whole-screen set of string edits with a stance and a why,
 * and lands as a `/variation` child: an `item.add` with `parent=<item>`,
 * titled "<title> — <stance>", whose file is the screen with only those words
 * changed (spliced here for plain HTML; rendered by the module that owns a
 * wireframe). All N in one op group, so one undo takes them back, and
 * `isocan choose <variant>` folds the winner home. `--from` takes voices an
 * agent wrote itself, in the same shape, and generates nothing; otherwise ONE
 * text-model call asks for all N (`copyVariantsRequest`), and without a key on
 * this machine the voices are placeholder words, said as such. Either way the
 * answer is held to `checkCopyVariants` before anything lands.
 */
wordsCommand
  .command("vary <item>")
  .description("N copy variants of a screen — each a parent= variation titled with its stance and carrying its why, words only; --from voices.json takes ones you wrote")
  .option("--n <n>", "how many voices (default 3; with --from, the file's count)")
  .option("--brief <text>", "what the voices are for — \"shorter, for a first-time buyer\"")
  .option("--from <file>", "voices you wrote: { \"variants\": [{ \"stance\", \"why\", \"edits\": [{ \"address\", \"to\" }] }] } — nothing is generated")
  .option("--by <name>", "who wrote the words, with --from (recorded on a wireframe's spec; default agent)")
  .action(
    run(async (ref: string, opts: { n?: string; brief?: string; from?: string; by?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const current = item.versions.find((v) => v.id === item.currentVersionId);
      if (!current || current.mimeType !== "text/html") {
        throw new Error(`"${item.title || item.id}" is ${current ? current.mimeType : "empty"} — \`words vary\` varies HTML screens`);
      }
      const { applyCopyDeck, copyDeck } = await import("@isocan/core/copy-deck");
      const { MAX_COPY_VARIANTS, checkCopyVariants, copyVariantOps, copyVariantsRequest, placeholderCopyVariants } = await import("@isocan/core/copy-variants");
      const n = opts.n === undefined ? undefined : Number(opts.n);
      if (n !== undefined && (!Number.isInteger(n) || n < 1 || n > MAX_COPY_VARIANTS)) throw new Error(`--n must be a whole number from 1 to ${MAX_COPY_VARIANTS} — got: ${opts.n}`);
      const html = (await ctx.client.downloadBlob(p.id, current.blobHash)).toString("utf8");
      const deck = copyDeck(html);
      const label = truncate(item.title || item.id, 24);
      if (deck.unfleshed) throw new Error(`"${label}" is a wireframe drawing bars — \`isocan wire flesh ${item.id}\` gives it words first`);
      if (deck.strings.length === 0) throw new Error(`"${label}" has no words to vary`);
      const writer = deck.kind === "html" ? null : CLI_MODULES.find((m) => m.copy?.kind === deck.kind)?.copy?.variant;
      if (deck.kind !== "html" && !writer) throw new Error(`"${label}" is a ${deck.kind} screen and no loaded module writes its variants`);
      // The product's voice — the governing DESIGN.md's Voice section — in the question and in the check (phase 4).
      const voice = await copyVoiceFor(ctx, p.id, item.id);

      // The voices: an agent's own file, else ONE call for all N, else placeholder words said as such.
      let raw: unknown;
      // `words` has a `--by` of its own and commander hands it a `--by` written after `vary`.
      let by = opts.by ?? (cmd.parent?.opts() as { by?: string } | undefined)?.by ?? "agent";
      let placeholder = false;
      if (opts.from) {
        try {
          raw = JSON.parse(await fs.readFile(opts.from, "utf8"));
        } catch (error) {
          throw new Error(`${opts.from}: ${(error as Error).message}`);
        }
      } else {
        const asked = n ?? 3;
        await narrate(ctx, p.id, { activity: { kind: "working", itemId: item.id }, cursor: itemCenter(item), status: `writing ${asked} voices for "${label}"…` });
        // This machine's text key, read now: ISOCAN_TEXT_API_KEY, else keys.json's
        // Anthropic, else its OpenAI key (keys phase 1; `isocan keys set anthropic`).
        const { resolveTextKey } = await import("@isocan/core/keystore");
        const text = resolveTextKey();
        if (text) {
          const { envTextGenerator } = await import("@isocan/core/jev");
          const generator = envTextGenerator({ apiKey: text.key, provider: text.provider, ...(text.model ? { model: text.model } : {}) });
          const { prompt, schema } = copyVariantsRequest(deck, asked, opts.brief, voice);
          raw = await generator.generateJson(prompt, schema);
          by = generator.name;
        } else {
          raw = placeholderCopyVariants(deck, asked);
          by = "placeholder words";
          placeholder = true;
          console.error("no text model on this machine (no ISOCAN_TEXT_API_KEY, and no key from `isocan keys set anthropic`) — these are PLACEHOLDER words, not written copy; write your own voices and pass --from voices.json");
        }
      }
      const checked = checkCopyVariants(deck, raw, opts.from && n === undefined ? undefined : (n ?? 3), voice);
      if (!checked.ok) throw new Error(`${opts.from ?? "the text model's answer"}: ${checked.reason}`);

      // Each voice's file — the screen with only its words changed — uploaded before anything is sent.
      const made = [];
      for (const variant of checked.variants) {
        let file: { html: string; properties?: Record<string, string> };
        let visual: ItemVersion["visual"];
        if (writer) {
          file = await writer(html, variant.edits, by, item.id);
        } else {
          const out = applyCopyDeck(html, variant.edits);
          if (!out.ok) throw new Error(`"${variant.stance}": ${out.reason}`);
          file = { html: out.html };
          visual = await rewordVisualFace(ctx, p.id, current, deck, variant.edits, label);
        }
        const upload = await ctx.client.uploadBlob(p.id, Buffer.from(file.html, "utf8"), "text/html", current.filename);
        made.push({
          itemId: newItemId(),
          variant,
          version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: "text/html", filename: current.filename, size: upload.size, ...(visual ? { visual } : {}) },
          ...(file.properties ? { properties: file.properties } : {}),
        });
      }
      const ops = copyVariantOps(snapshot.canvas, item, made);
      const group = newGroupId();
      for (const op of ops) await sendOp(ctx, p.id, op, group);

      const rows = ops.map((op, i) => ({ itemId: op.itemId, title: op.title!, stance: checked.variants[i]!.stance, why: checked.variants[i]!.why, changed: checked.variants[i]!.edits.map((e) => e.address) }));
      if (ctx.json) return printJson({ source: item.id, kind: deck.kind, by, placeholder, group, voice: voice !== null, variants: rows });
      for (const r of rows) console.log(`${r.itemId}  ${r.title} — ${r.why} (${r.changed.length} string${r.changed.length === 1 ? "" : "s"})`);
      console.log(
        `${rows.length} variant${rows.length === 1 ? "" : "s"} of "${label}" by ${by}${placeholder ? " (placeholder)" : ""}, words only${voice ? ", held to DESIGN.md's Voice" : ""} — ` +
          `\`isocan diff <variant> --source\` shows one, \`isocan choose <variant>\` folds the winner home, \`isocan undo\` takes all ${rows.length} back`,
      );
    }),
  );

/**
 * **The product's voice for a screen** — the Voice section of the DESIGN.md
 * that governs it (`readDesignSystem`, the read `isocan design show --in`
 * makes), or null when nothing governs it or the section is absent. A design
 * read that fails is said on stderr and the words go on without a voice
 * rather than not at all.
 */
async function copyVoiceFor(ctx: Ctx, canvasId: string, itemId: string): Promise<import("@isocan/core/copy-voice").CopyVoice | null> {
  const { voiceOf } = await import("@isocan/core/copy-voice");
  const { governing } = await readDesignSystem(designSystemPort(ctx), { canvasId, target: { kind: "item", itemId } });
  if (governing.status === "unavailable") console.error(`the design system could not be read (${governing.reason}) — going on without its Voice section`);
  return governing.status === "available" ? voiceOf(governing.document) : null;
}

/**
 * **A flow's words, checked** — `isocan words lint [items…] [--flow <flow>]`
 * (copy-edit phase 4, journey scene 4). The copy lint (`@isocan/core/copy-lint`)
 * over the screens named, a wireframe flow's screens, or — with neither —
 * every HTML screen on the canvas that is not a copy variant: the governing
 * DESIGN.md's Voice (glossary forms, avoided words), one name per thing
 * across them, `slop.ts`'s copy tells, and each string's length against its
 * role's budget — by CHARACTER COUNT, said as such: the rendered fit is
 * measured where screens render (*Compare the copy…*), and the CLI has no
 * renderer. Reads only. Exits 1 when it finds something, so a script can gate on it.
 */
wordsCommand
  .command("lint [items...]")
  .description("Check screens' words — DESIGN.md's Voice (glossary, avoided words), one name per thing across them, the copy tells, length by character count; --flow <flow> for a wire flow")
  .option("--flow <flow>", "every screen of this wireframe flow, in its order")
  .action(
    run(async (refs: string[], opts: { flow?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const { copyDeck } = await import("@isocan/core/copy-deck");
      const { embeddedWire } = await import("@isocan/core/diff");
      const { lintCopy } = await import("@isocan/core/copy-lint");
      const htmlOf = async (item: Item) => {
        const v = item.versions.find((x) => x.id === item.currentVersionId);
        return v && v.mimeType === "text/html" ? (await ctx.client.downloadBlob(p.id, v.blobHash)).toString("utf8") : null;
      };
      let items: Item[];
      if (refs.length) items = refs.map((r) => resolveItem(snapshot, r));
      // Every screen but the copy variants: a voice is a draft of its source, not a screen of the flow.
      else items = Object.values(snapshot.canvas.items).filter((i) => i.properties.copyStance === undefined).sort((a, b) => a.y - b.y || a.x - b.x);
      const screens = [];
      const flows = new Set<string>();
      for (const item of items) {
        const html = await htmlOf(item);
        if (html === null) {
          if (refs.length) throw new Error(`"${item.title || item.id}" is not an HTML screen — \`words lint\` reads screens' words`);
          continue;
        }
        if (opts.flow) {
          const spec = embeddedWire(html) as { flow?: string; variantOf?: string } | null;
          if (spec?.flow) flows.add(spec.flow);
          if (spec?.flow !== opts.flow || (spec.variantOf && spec.variantOf !== item.id)) continue;
        }
        screens.push({ itemId: item.id, title: item.title || item.id, deck: copyDeck(html) });
      }
      if (opts.flow && screens.length === 0) throw new Error(`no wireframe flow "${opts.flow}" on this canvas${flows.size ? ` — its flows: ${[...flows].join(", ")}` : ""}`);
      if (screens.length === 0) throw new Error("no HTML screens to lint");
      const voice = await copyVoiceFor(ctx, p.id, screens[0]!.itemId);
      const findings = lintCopy(screens, voice, SLOP_RULES);
      await narrate(ctx, p.id, { status: `checking the words of ${screens.length} screen${screens.length === 1 ? "" : "s"}` });
      if (ctx.json) {
        printJson({ screens: screens.map((s) => s.itemId), voice: voice !== null, fit: "character count — Compare the copy… measures the rendered box", findings });
      } else if (findings.length === 0) {
        console.log(`${screens.length} screen${screens.length === 1 ? "" : "s"}: nothing to fix${voice ? " (held to DESIGN.md's Voice)" : " — no Voice section in DESIGN.md, so no glossary was checked"}`);
      } else {
        printTable(findings.map((f) => ({ kind: f.kind, where: f.itemId ? `${truncate(f.title ?? f.itemId, 18)}${f.address ? ` ${f.address}` : ""}` : "DESIGN.md", what: truncate(f.what, 70), fix: truncate(f.fix, 48) })));
        console.log(`${findings.length} finding${findings.length === 1 ? "" : "s"} over ${screens.length} screen${screens.length === 1 ? "" : "s"}${voice ? ", held to DESIGN.md's Voice" : ""}; length is by character count — Compare the copy… measures the real box; \`isocan words <item> --apply\` fixes a string`);
      }
      if (findings.length) process.exitCode = 1;
    }),
  );

/**
 * **Say it like a designer** — `isocan words read "<sentence>"`
 * (proactive-agent phase 10, design §12). The words in a sentence an agent
 * could read more than one way, each with its three named readings, and the
 * sentence a designer would say — the same list and the same sentence the
 * Chat composer shows as a person types (`@isocan/core/vague-words`). For a
 * sentence you are about to act on: when it prints readings and the message
 * carried no `readings`, ask which one rather than guess. Pure: no canvas,
 * no daemon. A subcommand of `words` rather than a verb of its own because it
 * is about words, and the cold start's index already names the family.
 */
wordsCommand
  .command("read <sentence...>")
  .description("Say it like a designer: the words in a sentence an agent could read more than one way, each with three named readings, and the sentence a designer would say")
  .option("--pick <word=reading>", "the reading a person picked (repeatable) — the designer's sentence follows it", (v: string, prev: string[] = []) => [...prev, v])
  .action(
    run(async (words: string[], opts: { pick?: string[] }, cmd: Command) => {
      const { designerSentence, readingRefusal, vagueWords } = await import("@isocan/core/vague-words");
      const text = words.join(" ");
      const picks: Record<string, string> = {};
      for (const one of opts.pick ?? []) {
        const [word = "", reading = ""] = one.split("=").map((x) => x.trim().toLowerCase());
        const refused = readingRefusal({ word, reading });
        if (refused) throw new Error(`--pick ${one}: ${refused}`);
        picks[word] = reading;
      }
      const spans = vagueWords(text);
      const designer = designerSentence(text, picks);
      if ((cmd.optsWithGlobals() as { json?: boolean }).json) {
        printJson({ sentence: text, words: spans.map((s) => ({ said: s.said, word: s.word, at: s.start, picked: picks[s.word] ?? null, readings: s.readings })), designer });
        return;
      }
      if (spans.length === 0) {
        console.log("nothing here reads more than one way — act on it as said");
        return;
      }
      for (const span of spans) {
        console.log(`“${span.said}” reads three ways${picks[span.word] ? ` — they picked ${picks[span.word]}` : ""}:`);
        for (const r of span.readings) console.log(`  ${picks[span.word] === r.name ? "●" : "·"} ${r.name.padEnd(13)} ${r.means}`);
      }
      console.log(`a designer would say: “${designer}”${Object.keys(picks).length ? "" : " (the first reading of each — a best guess)"}`);
      console.log("their words are fine as they are; if the message carried no `readings`, ask which one they meant rather than guess");
    }),
  );

/**
 * **A mix of voices, folded home** — `isocan words mix <source> --pick
 * <address>=<variant>` (copy-edit phase 3, journey scenes 2 and 6).
 *
 * The CLI twin of the compare's *Use this mix*: per string, which variant's
 * words the source takes (`*=<variant>` takes every string that voice
 * changed; a later pick overrides it). The picks become ONE edit set on the
 * source (`copyMixEdits`), written words only — spliced here for plain HTML,
 * through the module's variant writer for a wireframe, as `choose` lands a
 * wire variant's file — and the source's copy variants go to the trash, all
 * under one op group (`copyMixOps`): one undo restores the source's words and
 * brings every variant back. Choosing a whole voice is `*=<variant>`;
 * `isocan choose <variant>` still folds that voice's own file.
 */
wordsCommand
  .command("mix <source>")
  .description("Fold a mix of a screen's copy variants into it — per string, which voice's words — as one version, the variants to the trash, one undo")
  .option("--pick <picks...>", "<address>=<variant> (an id or its stance), comma-separated or repeated; *=<variant> takes every string that voice changed")
  .option("--from <file>", "the picks as JSON: { \"<address>\": \"<variant>\" } (or { \"picks\": { … } })")
  .action(
    run(async (ref: string, opts: { pick?: string[]; from?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const label = truncate(item.title || item.id, 24);
      const current = item.versions.find((v) => v.id === item.currentVersionId);
      if (!current || current.mimeType !== "text/html") {
        throw new Error(`"${item.title || item.id}" is ${current ? current.mimeType : "empty"} — \`words mix\` mixes HTML screens`);
      }
      const { applyCopyDeck, copyDeck } = await import("@isocan/core/copy-deck");
      const { COPY_STANCE_PROP, copyMixEdits, copyMixOps, copyMixPreferencePatch, copyMixRows, copyVariantsOf } = await import("@isocan/core/copy-variants");
      const variants = copyVariantsOf(snapshot.canvas, item.id);
      if (variants.length === 0) throw new Error(`"${label}" has no copy variants — \`isocan words vary ${item.id}\` writes some`);

      // The picks: --from's object, then each --pick, in the order given.
      const pairs: Array<[string, string]> = [];
      if (opts.from) {
        let raw: unknown;
        try {
          raw = JSON.parse(await fs.readFile(opts.from, "utf8"));
        } catch (error) {
          throw new Error(`${opts.from}: ${(error as Error).message}`);
        }
        const obj = raw && typeof raw === "object" && "picks" in raw ? (raw as { picks: unknown }).picks : raw;
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error(`${opts.from}: picks are { "<address>": "<variant>" }`);
        for (const [address, v] of Object.entries(obj)) {
          if (typeof v !== "string") throw new Error(`${opts.from}: ${address} must name a variant`);
          pairs.push([address, v]);
        }
      }
      for (const one of (opts.pick ?? []).flatMap((s) => s.split(",")).map((s) => s.trim()).filter(Boolean)) {
        const eq = one.lastIndexOf("=");
        if (eq <= 0 || eq === one.length - 1) throw new Error(`--pick ${one}: say <address>=<variant>, e.g. t4=${variants[0]!.id}`);
        pairs.push([one.slice(0, eq), one.slice(eq + 1)]);
      }
      if (pairs.length === 0) throw new Error(`which words? --pick <address>=<variant> (\`isocan words ${item.id}\` lists the addresses; its variants: ${variants.map((v) => `${v.id} "${v.properties[COPY_STANCE_PROP]}"`).join(", ")})`);

      // Every deck read before anything is sent.
      const html = (await ctx.client.downloadBlob(p.id, current.blobHash)).toString("utf8");
      const deck = copyDeck(html);
      const read = [];
      for (const v of variants) {
        const at = v.versions.find((x) => x.id === v.currentVersionId);
        if (!at || at.mimeType !== "text/html") throw new Error(`"${v.title}" is not an HTML screen any more`);
        read.push({ itemId: v.id, stance: v.properties[COPY_STANCE_PROP]!, deck: copyDeck((await ctx.client.downloadBlob(p.id, at.blobHash)).toString("utf8")) });
      }
      const rows = copyMixRows(deck, read);
      if (!rows.ok) throw new Error(rows.reason);
      const picks: Record<string, string> = {};
      for (const [address, vref] of pairs) {
        // A variant by id, id prefix or stance ("Warm"), among this source's voices first.
        const v =
          variants.find((x) => x.id === vref) ??
          variants.find((x) => x.properties[COPY_STANCE_PROP]!.toLowerCase() === vref.toLowerCase()) ??
          resolveItem(snapshot, vref);
        if (address === "*") {
          for (const row of rows.rows) if (row.variants.find((x) => x.itemId === v.id && x.text !== row.source)) picks[row.address] = v.id;
        } else picks[address] = v.id;
      }
      const mixed = copyMixEdits(deck, read, picks, item.id);
      if (!mixed.ok) throw new Error(mixed.reason);

      await narrate(ctx, p.id, { activity: { kind: "working", itemId: item.id }, cursor: itemCenter(item), status: `mixing ${read.length} voices into "${label}"…` });
      let file: string;
      let visual: ItemVersion["visual"] = current.visual;
      if (deck.kind === "html") {
        const out = applyCopyDeck(html, mixed.edits);
        if (!out.ok) throw new Error(out.reason);
        file = out.html;
        visual = await rewordVisualFace(ctx, p.id, current, deck, mixed.edits, label);
      } else {
        const writer = CLI_MODULES.find((m) => m.copy?.kind === deck.kind)?.copy?.variant;
        if (!writer) throw new Error(`"${label}" is a ${deck.kind} screen and no loaded module writes its words`);
        file = (await writer(html, mixed.edits, "agent", item.id)).html;
      }
      const upload = await ctx.client.uploadBlob(p.id, Buffer.from(file, "utf8"), "text/html", current.filename);
      const versionId = newVersionId();
      const preferencePatch = copyMixPreferencePatch(item, read, new Set(mixed.edits.map((e) => picks[e.address]!)));
      const ops = copyMixOps(item.id, { id: versionId, blobHash: upload.blobHash, mimeType: "text/html", filename: current.filename, size: upload.size, ...(visual ? { visual } : {}) }, read.map((v) => v.itemId), preferencePatch);
      const group = newGroupId();
      for (const op of ops) await sendOp(ctx, p.id, op, group);

      const took = mixed.edits.map((e) => ({ address: e.address, from: picks[e.address]!, to: e.to }));
      if (ctx.json) return printJson({ itemId: item.id, kind: deck.kind, versionId, group, picked: took, trashed: read.map((v) => v.itemId) });
      for (const t of took) console.log(`${t.address}  ← "${read.find((v) => v.itemId === t.from)!.stance}": ${truncate(t.to.replace(/\s+/g, " "), 60)}`);
      console.log(
        `${took.length} string${took.length === 1 ? "" : "s"} mixed into "${label}", words only — new version ${versionId} (${item.versions.length + 1} total); ` +
          `${read.length} variant${read.length === 1 ? "" : "s"} to the trash; \`isocan undo\` takes it all back`,
      );
    }),
  );

/**
 * **An item's version stack, listed** — `version ls <item>`, beside the
 * family's other verbs (#124). `versions <item>` is the older spelling and
 * still works: one action, two doors, and the guide teaches the first.
 */
const listVersions = run(async (ref: string, _opts: unknown, cmd: Command) => {
  const ctx = await ctxOf(cmd);
  const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
  const item = resolveItem(snapshot, ref);
  await narrate(ctx, p.id, {
    cursor: itemCenter(item),
    status: `comparing versions of "${truncate(item.title || item.id, 24)}"`,
  });
  if (ctx.json) return printJson(item.versions);
  printTable(
    item.versions.map((v, index) => ({
      "": v.id === item.currentVersionId ? "▶" : "",
      id: v.id,
      n: String(index + 1),
      filename: v.filename,
      size: String(v.size),
      created: `${v.createdAt} by ${actorNameIn(snapshot.names, v.createdBy)}`,
    })),
  );
});

program.command("versions <item>").description("List an item's version stack — the older spelling of `version ls`").action(listVersions);

const version = program.command("version").description("Version operations — list, promote, prune");
version.command("ls <item>").alias("list").description("List an item's version stack").action(listVersions);
version
  .command("promote <item> <versionId>")
  .description("Bring a version to the top of the stack — `get` follows it; the disk does not")
  .action(
    run(async (ref: string, versionId: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const match =
        item.versions.find((v) => v.id === versionId) ??
        item.versions.find((v) => v.id.startsWith(versionId));
      if (!match) throw new Error(`no version matches "${versionId}"`);
      await sendOp(ctx, p.id, {
        type: "item.setCurrentVersion",
        itemId: item.id,
        versionId: match.id,
      });
      console.log(`current version of ${item.id}: ${match.id}`);
      /**
       * **Promoting moves the canvas and not the disk**, and a backed item is
       * the one place that difference bites: `get` follows the stack, the file
       * in the tree keeps whatever was last written there, and an agent
       * reading the path instead of the item works from the version the human
       * just set aside. Nothing writes a file on its own, so the honest thing
       * is to say which command would.
       */
      const backed = fileOf(item);
      if (backed) {
        console.log(`  ${backed} still holds whatever was last written — isocan save ${item.id}`);
      }
    }),
  );

version
  .command("prune [items...]")
  .description(
    "Keep only the newest N versions of an item — the rest are gone for good (requires --force; not undoable)",
  )
  .requiredOption("--keep <n>", "how many versions to keep on each stack")
  .option("--all", "every item on the canvas, not just the ones named")
  .option("--force", "confirm")
  .action(
    run(
      async (
        refs: string[],
        opts: { keep: string; all?: boolean; force?: boolean },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const keep = Number(opts.keep);
        if (!Number.isInteger(keep) || keep < 1) {
          throw new Error(`--keep wants a whole number of at least 1, not "${opts.keep}"`);
        }
        if (refs.length === 0 && !opts.all) {
          throw new Error("name the items to prune, or --all for every item on the canvas");
        }
        const items = opts.all
          ? Object.values(snapshot.canvas.items)
          : [...new Set(refs.map((ref) => resolveItem(snapshot, ref)))];
        // Only stacks that would actually shrink: a logged no-op is noise in
        // everybody's history, and the count below must be true.
        const work = items
          .map((item) => ({ item, dropping: prunedVersions(item, keep) }))
          .filter(({ dropping }) => dropping.length > 0);
        const dropping = work.reduce((n, w) => n + w.dropping.length, 0);
        if (work.length === 0) {
          if (ctx.json) return printJson({ pruned: [], dropped: 0, keep });
          console.log(`nothing to prune — no stack here is deeper than ${keep}`);
          return;
        }
        if (!opts.force) {
          throw new Error(
            `pruning ${dropping} version${dropping === 1 ? "" : "s"} across ${work.length} item${work.length === 1 ? "" : "s"} is not undoable — re-run with --force`,
          );
        }
        for (const { item } of work) {
          await sendOp(ctx, p.id, { type: "item.pruneVersions", itemId: item.id, keep });
        }
        if (ctx.json) {
          return printJson({
            pruned: work.map(({ item, dropping: d }) => ({ itemId: item.id, dropped: d.length })),
            dropped: dropping,
            keep,
          });
        }
        printTable(
          work.map(({ item, dropping: d }) => ({
            item: item.id,
            title: truncate(item.title || item.id, 32),
            dropped: String(d.length),
            kept: String(item.versions.length - d.length),
          })),
        );
        console.log(
          `pruned ${dropping} version${dropping === 1 ? "" : "s"} — the bytes go when \`isocan gc\` next runs`,
        );
      },
    ),
  );

program
  .command("rm <items...>")
  .description("Delete item(s) to the trash — several at once is one undo step")
  .action(
    run(async (refs: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const ids = [...new Set(refs.map((ref) => resolveItem(snapshot, ref).id))];
      if (ids.length === 1) {
        await sendOp(ctx, p.id, { type: "item.delete", itemId: ids[0]! });
      } else {
        await sendOp(ctx, p.id, { type: "items.delete", itemIds: ids });
      }
      console.log(`moved ${ids.join(", ")} to trash (isocan restore ${ids.join(" ")})`);
    }),
  );

program
  .command("restore <items...>")
  .description("Restore item(s) from the trash")
  .action(
    run(async (refs: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const ids = [...new Set(refs.map((ref) => resolveTrashed(snapshot, ref).item.id))];
      if (ids.length === 1) {
        await sendOp(ctx, p.id, { type: "item.restore", itemId: ids[0]! });
      } else {
        await sendOp(ctx, p.id, { type: "items.restore", itemIds: ids });
      }
      console.log(`restored ${ids.join(", ")}`);
    }),
  );

/** Everything on stdin — how a command body arrives from a pipe. */
async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * **The eye test's verb** (9 Sep 2026).
 *
 * > "Let me run an A/B 'eye test' and quickly pick left vs right and flip
 * > through alternatives"
 *
 * Deliberately not `choose`, which is next to it and does something else:
 * `choose` folds a winner into its source and trashes the siblings, once, at
 * the end. This costs nothing, changes no picture, and is meant to happen
 * twenty times — which is what makes an eye test possible at all. Fold the two
 * together and every glance would destroy four items.
 *
 * The CLI half lands first because the picking UI is the web's, and a data
 * model shaped by the screen that happens to read it first is a data model
 * that cannot answer anything else. This is also the surface that will run the
 * question these are FOR — what the winners have in common — long after the
 * clicking is done somewhere else.
 */
program
  .command("prefer <winner>")
  .description("The eye test: this one over that one, recorded and not folded")
  .requiredOption("--over <items...>", "what it was chosen over")
  .option("--undo", "take a preference back")
  .option("--canvas <canvas>")
  .action(
    run(async (ref: string, opts: { over: string[]; undo?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const snapshot = await ctx.client.snapshot(p.id);
      const winner = resolveItem(snapshot, ref);
      const losers = opts.over.map((one) => resolveItem(snapshot, one));

      const patch = opts.undo
        ? losers.reduce<MetaPatch | null>((acc, l) => acc ?? unpreferPatch(winner, l.id), null)
        : preferPatch(winner, losers.map((l) => l.id));
      if (patch === null) {
        const already = opts.undo ? "was not preferred over" : "is already preferred over";
        throw new Error(`"${winner.title}" ${already} ${losers.map((l) => `"${l.title}"`).join(", ")}`);
      }
      await sendOp(ctx, p.id, { type: "item.update", itemId: winner.id, patch });
      const now = preferredOver({ ...winner, properties: { ...winner.properties, ...(patch.properties ?? {}) } });
      if (ctx.json) return printJson({ itemId: winner.id, preferredOver: opts.undo ? [] : now });
      console.log(
        opts.undo
          ? `took it back — "${winner.title}" no longer beats "${losers[0]!.title}"`
          : `"${winner.title}" over ${losers.map((l) => `"${l.title}"`).join(", ")}`,
      );
    }),
  );

program
  .command("choose <item>")
  .description("This one won: fold a variation back onto what it was made from")
  .option("--canvas <canvas>")
  .option("--dry-run", "say what it would do, and do nothing")
  .action(
    run(async (ref: string, opts: { dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const snapshot = await ctx.client.snapshot(p.id);
      const chosen = resolveItem(snapshot, ref);
      const plan = convergePlan(snapshot.canvas, chosen.id);
      if (isRefusal(plan)) throw new Error(plan.refused);

      const parent = snapshot.canvas.items[plan.parentId]!;
      const losing = plan.trash.filter((id) => id !== chosen.id).length;
      if (opts.dryRun) {
        if (ctx.json) return printJson(plan);
        console.log(
          `"${chosen.title}" would become v${parent.versions.length + 1} of "${parent.title}", ` +
            `and ${plan.trash.length} item${plan.trash.length === 1 ? "" : "s"} would go to the trash`,
        );
        return;
      }

      /**
       * **One group, so the decision undoes as a decision.**
       *
       * The research that asked for this wanted a composite op with a
       * computed inverse. Op grouping landed since and does the same job out
       * of ops that already exist and already replay: one `⌘Z` takes the
       * version back off the parent AND brings every child out of the trash,
       * because they share a group and undo walks the contiguous run.
       *
       * The group is an ID, not a name: grouping matches by string equality,
       * so two decisions sharing a human label and landing next to each other
       * would merge into one undo. What records the decision is the version
       * on the source and the named children in the trash.
       */
      const group = newGroupId();
      // Core's list, so the web's "Choose this variation" sends the same ops.
      for (const op of convergeOps(plan)) await sendOp(ctx, p.id, op, group);

      if (ctx.json) {
        return printJson({ parentId: plan.parentId, trashed: plan.trash, label: plan.label });
      }
      console.error(
        `"${chosen.title}" is v${parent.versions.length + 1} of "${parent.title}"` +
          (losing > 0 ? `, and ${losing} other${losing === 1 ? "" : "s"} went to the trash` : "") +
          " — one undo takes it all back",
      );
    }),
  );

/**
 * **Work left beside the person's, with a note** (proactive-agent phase 1).
 * A proposal hangs dashed beneath its source; Keep (`choose`) folds it in,
 * Delete comes back to its author as a comment, answered with `taste`. The
 * bodies live in `propose.ts`, loaded on these verbs only.
 */
const proposeDeps = () => ({ canvasAndSnapshot: (ctx: Ctx) => canvasAndSnapshot(ctx), resolveItem, sendOp: (ctx: Ctx, canvasId: string, op: Operation, group?: string) => sendOp(ctx, canvasId, op, group), mimeFor, printJson });

program
  .command("propose <source> <file>")
  .description("Leave work beside an item rather than over it: a dashed proposal beneath it, citing what prompted it")
  .option("--cites <kind:ref...>", "what prompted it — comment:<id>, op:<seq>, version:<item>@vN, design:…, brief:…, promise:…, docket:…, critic:…, explain:<critique> (at least one)")
  .option("--why <text>", "why, in design words — two sentences at most")
  .option("--hunch", "a hunch rather than sure: drawn and read as a rough idea")
  .option("--title <title>", "what it is called (default: the source's title, \"— proposal\")")
  .option("--canvas <canvas>")
  .action(
    run(async (source: string, file: string, opts: { cites?: string[]; why?: string; hunch?: boolean; title?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { propose } = await import("./propose.ts");
      await propose(ctx, proposeDeps(), source, file, opts);
    }),
  );

program
  .command("taste [line...]")
  .description("The canvas's taste note — what deletes taught: print it, or add one line (made and pinned on first need)")
  .option("--canvas <canvas>")
  .action(
    run(async (words: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { taste } = await import("./propose.ts");
      await taste(ctx, proposeDeps(), words);
    }),
  );

/**
 * **The night watch** (proactive-agent phase 2): stopping for the day opens a
 * conversation with the lead agent, and only "That's the plan" lets it write
 * the note and the promised frames. The person's verbs (`start`, `plan`,
 * `untick`, `show`) and the lead's (`read`, `note`, `fill`, `done`) are one
 * family; their bodies live in `goodnight.ts`, loaded on these verbs only.
 */
/** What the desk check asks of the modules loaded here (`CliModule.deskCheck`), and the host it hands them. */
const deskCheckDeps = (): import("./desk-check.ts").DeskCheckDeps => ({ modules: CLI_MODULES, host: moduleHost });
const goodnightDeps = () => ({ ...proposeDeps(), newComment: (ctx: Ctx, canvasId: string, snapshot: CanvasSnapshotResponse, body: string) => newComment(ctx, canvasId, snapshot, body) });
const collectList = (v: string, prev: string[] = []) => [...prev, v];

const goodnightCmd = program
  .command("goodnight")
  .description("Stopping for the day: talk through what the lead agent works on overnight, then its note and promises");

goodnightCmd
  .command("start [words...]", { isDefault: true })
  .description("Open the conversation: a /goodnight in the Chat to the canvas's lead agent (or an honest note when nothing can answer)")
  .option("--canvas <canvas>")
  .action(
    run(async (words: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { start } = await import("./goodnight.ts");
      await start(ctx, goodnightDeps(), words ?? []);
    }),
  );

goodnightCmd
  .command("plan [words...]")
  .description("\"That's the plan\": end the conversation, so the lead writes the note and starts the night's work")
  .option("--canvas <canvas>")
  .action(
    run(async (words: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { plan } = await import("./goodnight.ts");
      await plan(ctx, goodnightDeps(), words ?? []);
    }),
  );

goodnightCmd
  .command("show")
  .description("Print a goodnight note — yours, or --for somebody's")
  .option("--for <person>")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { for?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { show } = await import("./goodnight.ts");
      await show(ctx, goodnightDeps(), opts);
    }),
  );

goodnightCmd
  .command("untick <n>")
  .description("Take line n off tonight's list: it stays an offer, and its empty frame goes (one undo)")
  .option("--canvas <canvas>")
  .action(
    run(async (n: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { untick } = await import("./goodnight.ts");
      await untick(ctx, goodnightDeps(), n);
    }),
  );

goodnightCmd
  .command("read")
  .description("The lead's read: who leads, whether anything can answer, room, settled today, left open, what was named")
  .option("--for <person>", "whose goodnight (default: the latest one with no note yet)")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { for?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { read } = await import("./goodnight.ts");
      await read(ctx, goodnightDeps(), opts);
    }),
  );

goodnightCmd
  .command("note")
  .description("The lead writes the agreed note and its promised frames — only after \"That's the plan\"")
  .option("--for <person>", "whose goodnight (default: the latest one with no note yet)")
  .option("--promise <line>", "\"<item> | <what you will do> | <budget>\" — a proposal beside the item, an empty frame until filled (repeatable)", collectList)
  .option("--edit <line>", "\"<item> | <the rework> | <budget>\" — edit an original the person named (repeatable)", collectList)
  .option("--open <doubt>", "\"comment:<id> | what was said\" — a doubt read today, cited (repeatable)", collectList)
  .option("--wont <thing>", "something else you will not touch (repeatable)", collectList)
  .option("--thought <text>", "a thought left for the morning")
  .option("--ready <HH:MM>", "when the morning may look (default 8:00; an ISO instant is taken as written)")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { for?: string; promise?: string[]; edit?: string[]; open?: string[]; wont?: string[]; thought?: string; ready?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { note } = await import("./goodnight.ts");
      await note(ctx, goodnightDeps(), opts);
    }),
  );

goodnightCmd
  .command("fill <item> [file]")
  .description("Answer one promise: fill its frame (or the named original, as a new version), or --failed with the reason")
  .option("--hunch", "a hunch rather than sure")
  .option("--why <text>", "why, in design words — two sentences at most")
  .option("--failed <reason>", "it did not work: say why; a file is the take you would have shown")
  .option("--canvas <canvas>")
  .action(
    run(async (item: string, file: string | undefined, opts: { hunch?: boolean; why?: string; failed?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { fill } = await import("./goodnight.ts");
      await fill(ctx, goodnightDeps(), item, file, opts);
    }),
  );

goodnightCmd
  .command("done <brief...>")
  .description("Every promise answered: post the night's brief in the Chat — a record the morning finds")
  .option("--for <person>")
  .option("--left <line>", "\"<what you saw and left alone> | <why>\" — the morning lists it under Left alone (repeatable)", collectList)
  .option("--canvas <canvas>")
  .action(
    run(async (words: string[], opts: { for?: string; left?: string[] }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { done } = await import("./goodnight.ts");
      await done(ctx, goodnightDeps(), words, opts);
    }),
  );

goodnightCmd
  .command("review")
  .description("The morning review: the night's brief, its proposals highest confidence first, what was left alone, what it edited")
  .option("--for <person>")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { for?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { review } = await import("./goodnight.ts");
      await review(ctx, goodnightDeps(), opts);
    }),
  );

/**
 * **How an item got here** (proactive-agent phase 4): the versions that
 * mattered and why, the roads not taken, what moved since, speak design and
 * the lead's critique — core's derived story, the one the Explain panel
 * draws. Reads only, unless `--rationale`, `--ask` or `--critique` is said.
 * The body lives in `explain.ts`, loaded on this verb only.
 */
program
  .command("explain <item>")
  .description("How an item got here: the versions that mattered and why, the roads not taken, what moved since, speak design, the lead's critique")
  .option("--rationale", "Copy as rationale: put the explanation on the canvas as a note beside the item")
  .option("--ask", "Critique: ask the canvas's lead agent, in the Chat, for what is working, a risk and one thing to try")
  .option("--critique", "the lead's answer: post --working, --risk and --try as the critique (a record in the Chat)")
  .option("--working <text>", "with --critique: what is working")
  .option("--risk <text>", "with --critique: one risk")
  .option("--try <text>", "with --critique: one thing to try — two sentences at most, the proposal's why")
  .option("--speak <pair>", "with --critique: \"what was said => how a designer says it\" (repeatable)", collectList)
  .option("--propose <file>", "with --critique: the thing to try, as a proposal beneath the item citing explain:<the critique>")
  .option("--hunch", "with --propose: a hunch rather than sure")
  .option("--canvas <canvas>")
  .action(
    run(async (item: string, opts: import("./explain.ts").ExplainOpts, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { explain } = await import("./explain.ts");
      await explain(ctx, goodnightDeps(), item, opts);
    }),
  );

/**
 * **Stuck detection** (proactive-agent phase 7): several tries at one item
 * that all missed — the agent stops guessing and asks. Reads the detection,
 * the lead's question with its guesses, or why it waits; the lead's
 * `--question` and the person's answer are the two acts. The body lives in
 * `stuck.ts`, loaded on this verb only.
 */
program
  .command("stuck [item]")
  .description("Stuck detection: tries at one item that all missed — the lead asks four now-or-instead pairs instead of guessing again; the person answers")
  .option("--question", "the lead's act: post the question instead of another take — --observe (1–3) and four --tile")
  .option("--observe <sentence>", "with --question: what you noticed in what they kept and undid, one sentence (repeatable, three at most)", collectList)
  .option("--tile <pair>", "with --question: \"<axis> | <now> | <instead> | <your guess: now|instead>\" — density, brand, layout, tone, each once", collectList)
  .option("--answer <axis=side>", "the person's answer: <axis>=now|instead (repeatable)", collectList)
  .option("--extremes", "the person's way out: show me extremes")
  .option("--product <name>", "the person's way out: a product that gets it right")
  .option("--canvas <canvas>")
  .action(
    run(async (item: string | undefined, opts: import("./stuck.ts").StuckOpts, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { stuck } = await import("./stuck.ts");
      await stuck(ctx, goodnightDeps(), item, opts);
    }),
  );

/**
 * **Walk it as someone else** (proactive-agent phase 9): the lanes of a flow
 * as each simulated person meets it, measured; with `--task`, the lead asked
 * to walk them; the lead's pins, outcomes, shared finding and one fix. The
 * body lives in `walk.ts`, loaded on this verb only.
 */
program
  .command("walk [ref]")
  .description("Walk it as someone else: a flow's screens as each simulated person meets them (measured), the lead asked to walk a task, its stumbles as pins and one fix — simulations, not testing with people")
  .option("--task <task>", "the person's ask: what they are trying to do — the lead is asked to walk it")
  .option("--as <walker>", "who walks it: one-handed, low-vision, screen-reader, first-time, or \"<name>: <what they are doing, what they cannot do>\" (repeatable; default one-handed and low-vision)", collectList)
  .option("--stumble <pin>", "the lead's answer: \"<walker> | <screen> | <measured id, or judged> | <what happened>\" — a pin worn as the walker (repeatable)", collectList)
  .option("--outcome <end>", "the lead's answer: \"<walker> | made it|stumbled|gave up | <one line>\" — one for every walker", collectList)
  .option("--shared <finding>", "the lead's answer: \"<screen> | <the problem, in design words>\" — where two or more walkers stumbled")
  .option("--fix <file>", "with --shared: the one fix, a proposal beneath that screen citing the walk")
  .option("--why <text>", "with --fix: why, in design words (two sentences at most)")
  .option("--hunch", "with --fix: draw it as a hunch")
  .option("--canvas <canvas>")
  .action(
    run(async (ref: string | undefined, opts: import("./walk.ts").WalkOpts, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { walk } = await import("./walk.ts");
      await walk(ctx, goodnightDeps(), ref, opts);
    }),
  );

/**
 * **What changed between two versions** (docs/projects/version-diff/design.md).
 *
 * Choosing a variation, or reviewing an agent's edit, without seeing what is
 * different is guessing. This prints core's diff — the same `diffVersions`
 * the web's Compare inspector draws, so the sentence here is the sentence
 * there. Reads only: nothing is sent, and the engine (parse5 with it) loads
 * on this verb and no other.
 *
 * A version is an id, an id prefix, `vN` or `N`; the default pair is the one
 * before the version showing against the one showing. `--source` compares a
 * variation with what it was made from — the pair `choose` decides.
 */
program
  .command("diff <item> [from] [to]")
  .description("What changed between two versions — the previous and the current one by default")
  .option("--source", "compare a variation with the item it was made from")
  .option("--canvas <canvas>")
  .action(
    run(async (ref: string, fromRef: string | undefined, toRef: string | undefined, opts: { source?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const { defaultVersionPair, diffReport, diffVersions, isTextualMime, sourcePair, versionLabel, versionRef } = await import("@isocan/core/diff");

      let from: ItemVersion;
      let to: ItemVersion;
      let heading: string;
      if (opts.source) {
        if (fromRef || toRef) throw new Error("--source compares the two current versions — name no versions with it");
        const pair = sourcePair(snapshot.canvas.items, item);
        if ("refused" in pair) throw new Error(pair.refused);
        ({ from, to } = pair);
        heading = `"${pair.source.title}" ${versionLabel(pair.source, from.id)} → "${item.title}" ${versionLabel(item, to.id)}`;
      } else {
        const named = (r: string) => {
          const v = versionRef(item, r);
          if (!v) throw new Error(`no version "${r}" on "${item.title || item.id}" — isocan version ls ${item.id}`);
          return v;
        };
        if (fromRef && toRef) {
          from = named(fromRef);
          to = named(toRef);
        } else if (fromRef) {
          from = named(fromRef);
          to = item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions[item.versions.length - 1]!;
        } else {
          const pair = defaultVersionPair(item);
          if ("refused" in pair) throw new Error(pair.refused);
          ({ from, to } = pair);
        }
        heading = `"${item.title || item.id}" ${versionLabel(item, from.id)} → ${versionLabel(item, to.id)}`;
      }

      await narrate(ctx, p.id, { cursor: itemCenter(item), status: `comparing versions of "${truncate(item.title || item.id, 24)}"` });
      // The source face: what somebody wrote, which is what changed.
      const side = async (v: ItemVersion) => {
        const face = sourceFaceOf(v);
        const text = isTextualMime(face.mimeType) ? (await ctx.client.downloadBlob(p.id, face.blobHash)).toString("utf8") : undefined;
        return { mimeType: face.mimeType, filename: face.filename, size: face.size, blobHash: face.blobHash, ...(text !== undefined ? { text } : {}) };
      };
      const diff = diffVersions(await side(from), await side(to));
      if (ctx.json) {
        return printJson({ itemId: item.id, from: from.id, to: to.id, ...diff });
      }
      console.log(diffReport(diff, heading));
    }),
  );

/**
 * **The docket, from a terminal** (#206 D7).
 *
 * `scripts/docket.mjs` asks each open persona finding as an item carrying
 * `docket=<slug>`; a person answers by reacting ✅ or ❌, and the script
 * writes the verdict into the run pages and commits it. Until this verb an
 * agent could read a finding and not answer it — "a docket only a web app can
 * read is a dashboard with a second name".
 *
 * The answer is the chip clicks, not a new op: core's `docketAnswer` builds
 * them from the same `reactOp` the chip sends, so a verdict from here and one
 * from the app are the same bytes in the log and the script cannot tell them
 * apart (`packages/web/test/docket.test.ts`).
 */
function docketLine(item: Item, names: Record<string, string>): {
  slug: string;
  itemId: string;
  title: string;
  verdict: DocketVerdict | "contested" | null;
  by: Record<string, string[]>;
  takenBy: string[];
} {
  const who = (emoji: string) => (item.reactions?.[emoji] ?? []).map((id) => names[id] ?? id);
  return {
    slug: docketSlug(item)!,
    itemId: item.id,
    title: item.title,
    verdict: docketVerdict(item),
    by: { accepted: who(DOCKET_MARKS.accepted), rejected: who(DOCKET_MARKS.rejected) },
    takenBy: who(DOCKET_CLAIM),
  };
}

const docket = program
  .command("docket")
  .description("Persona findings waiting on a verdict — list them, and answer one ✅ or ❌")
  .addHelpText(
    "after",
    `
A docket item is a finding the board asks on the canvas (scripts/docket.mjs):
one item per question, carrying the property docket=<slug>. It is answered by
a mark — ✅ accepts, ❌ rejects — and the docket script writes the verdict
into docs/reviews and commits it with your name. ✋ says you are taking it.

  isocan docket                               # the open questions
  isocan docket answer <finding> accepted     # or rejected; <finding> is the slug or the item
  isocan docket answer <finding> rejected --because "measured on the wrong build"

Answering sends the same item.react ops a click on the chip does, one undo.`,
  );

docket
  .command("ls", { isDefault: true })
  .alias("list")
  .description("The questions on the docket, and what the marks on each say")
  .option("--canvas <canvas>")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { snapshot } = await canvasAndSnapshot(ctx);
      const names = await ctx.client.actorNames();
      const lines = Object.values(snapshot.canvas.items)
        .filter((item) => docketSlug(item) !== null)
        .map((item) => docketLine(item, names))
        .sort((a, b) => a.slug.localeCompare(b.slug));
      if (ctx.json) return printJson(lines);
      if (lines.length === 0) {
        console.log("nothing on the docket — no item here carries a docket=<slug> property");
        return;
      }
      for (const line of lines) {
        const state =
          line.verdict === null
            ? "open"
            : line.verdict === "contested"
              ? `contested — ✅ ${line.by.accepted!.join(", ")}, ❌ ${line.by.rejected!.join(", ")}`
              : `${DOCKET_MARKS[line.verdict]} ${line.verdict} by ${line.by[line.verdict]!.join(", ")}`;
        const taken = line.takenBy.length > 0 ? ` · ✋ ${line.takenBy.join(", ")}` : "";
        console.log(`${line.slug}  ${line.title}\n  ${state}${taken}`);
      }
    }),
  );

docket
  .command("answer <finding> <verdict>")
  .description("Answer a question: accepted (✅) or rejected (❌) — the marks a click on the chip leaves")
  .option("--because <words>", "say why, as a comment on the item")
  .option("--canvas <canvas>")
  .action(
    run(async (ref: string, verdict: string, opts: { because?: string }, cmd: Command) => {
      if (verdict !== "accepted" && verdict !== "rejected") {
        throw new Error(`a verdict is accepted or rejected — got: ${verdict}`);
      }
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      // The slug is the question's own name, and what the list prints first;
      // an item id or title works too, as it does for every other verb.
      const item =
        Object.values(snapshot.canvas.items).find((it) => docketSlug(it) === ref) ??
        resolveItem(snapshot, ref);
      if (docketSlug(item) === null) {
        throw new Error(`"${item.title}" is not on the docket — it carries no docket=<slug> property`);
      }
      const ops: Operation[] = docketAnswer(item, verdict, ctx.actor.id);
      const group = newGroupId();
      for (const op of ops) await sendOp(ctx, p.id, op, group);
      let threadId: string | undefined;
      if (opts.because) {
        threadId = newThreadId();
        await sendOp(
          ctx,
          p.id,
          {
            type: "thread.create",
            threadId,
            ...anchorOffset(item),
            anchorItemId: item.id,
            comment: await newComment(ctx, p.id, snapshot, `${DOCKET_MARKS[verdict]} ${verdict}: ${opts.because}`),
          },
          group,
        );
      }
      if (ctx.json) return printJson({ itemId: item.id, slug: docketSlug(item), verdict, ops: ops.length, ...(threadId ? { threadId } : {}) });
      console.log(
        ops.length === 0
          ? `you already said ${verdict} on "${item.title}"`
          : `${DOCKET_MARKS[verdict]} ${verdict} — "${item.title}"; the docket script writes it into docs/reviews on its next run`,
      );
    }),
  );

// ---------- what an agent will read ----------

/**
 * **The personas this directory holds** — `.agents/personas/*.md`.
 *
 * A directory rather than a canvas, deliberately and for now: a persona file
 * is what a harness reads at the moment it starts, with no daemon, no badge
 * and no network. `docs/projects/personas/design.md` stages the canvas last
 * for exactly that reason. The parsing is core's, so this listing and the
 * app's panel cannot disagree about what a persona says.
 */
async function personaFiles(root: string): Promise<Array<{ file: string; persona: Persona }>> {
  const dir = path.join(root, PERSONA_DIR);
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const out: Array<{ file: string; persona: Persona }> = [];
  for (const name of names.filter((n) => n.endsWith(".md")).sort()) {
    const text = await fs.readFile(path.join(dir, name), "utf8").catch(() => null);
    if (text === null) continue;
    const persona = parsePersona(text, name);
    // A README beside the personas is a README, not a broken persona.
    if (persona) out.push({ file: path.join(PERSONA_DIR, name), persona });
  }
  return out;
}

/** Where personas live for THIS invocation: the bound directory when there is
 *  one, otherwise the cwd — so `isocan persona ls` works in a checkout that
 *  has never been bound to a canvas. */
/**
 * **Whose personas.** A persona belongs to a project directory, so the binding
 * answers first: standing in a subdirectory of a bound tree, `persona ls` means
 * that tree's roles, not none.
 *
 * `--root` is for the one caller that means something else. `scripts/ratchet.mjs`
 * measures THIS checkout against THIS checkout's bounds, and a git worktree is a
 * second copy of the source bound to the first — so from a worktree the binding
 * handed back the main checkout's `.agents/personas`, and the ratchet reported a
 * bound the tree in front of it had already moved. It read as a real miss and was
 * an artefact of where it ran (14 Sep 2026: op-types "36, past at most 35", from a
 * worktree whose own file said 36).
 *
 * A flag rather than a rule about cwd: the default is untouched, so nothing that
 * works today changes its mind.
 */
async function personaRoot(ctx: Ctx, cmd: Command): Promise<string> {
  const chosen = (cmd.optsWithGlobals() as { root?: string }).root;
  if (chosen) return path.resolve(chosen);
  return ctx.binding?.root ?? process.cwd();
}

const persona = program
  .command("persona")
  .description("The roles an agent can take on here — `.agents/personas/`")
  .option(
    "--root <dir>",
    "read personas from this directory instead of the one this directory is bound to",
  );

persona
  .command("ls", { isDefault: true })
  .alias("list")
  .description("Every persona in this directory, and what it is judged on")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const root = await personaRoot(ctx, cmd);
      const found = await personaFiles(root);
      if (found.length === 0) {
        console.log(
          `no personas here — a persona is a file in ${PERSONA_DIR}/, ` +
            "and `isocan persona show <name>` prints one",
        );
        return;
      }
      if (ctx.json) {
        console.log(JSON.stringify(found.map((f) => ({ ...f.persona, file: f.file })), null, 2));
        return;
      }
      for (const { persona: p } of found) {
        console.log(`${p.name}  ${p.description}`);
        for (const goal of p.goals) console.log(`  · ${goalLine(goal)}`);
        // **The warnings are printed with the persona, not behind a flag.** A
        // persona that cannot fail is the thing this feature exists to make
        // impossible, and it is invisible unless somebody says so where it is
        // read.
        for (const warning of personaWarnings(p)) console.log(`  ! ${warning}`);
      }
    }),
  );

persona
  .command("show <name>")
  .description("One persona in full — its goals, its trigger, and its lens")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const root = await personaRoot(ctx, cmd);
      const found = await personaFiles(root);
      const match =
        found.find((f) => f.persona.name === name) ??
        found.find((f) => f.persona.name.startsWith(name));
      if (!match) {
        throw new Error(
          found.length === 0
            ? `no personas here — nothing in ${PERSONA_DIR}/`
            : `no persona called "${name}" — there is ${found.map((f) => f.persona.name).join(", ")}`,
        );
      }
      const p = match.persona;
      if (ctx.json) {
        console.log(JSON.stringify({ ...p, file: match.file }, null, 2));
        return;
      }
      console.log(`${p.name} — ${p.description}`);
      console.log(`  file      ${match.file}`);
      if (p.model) console.log(`  model     ${p.model}${p.effort ? ` · ${p.effort}` : ""}`);
      if (p.tools.length) console.log(`  tools     ${p.tools.join(", ")}`);
      console.log(
        `  trigger   ${
          p.trigger.kind === "schedule"
            ? `${p.trigger.cron}${p.trigger.idle ? `, and when the ${p.trigger.idle.scope} has been idle ${p.trigger.idle.minutes}m` : ""}`
            : p.trigger.kind === "push"
              ? `push to ${p.trigger.to}${p.trigger.paths ? ` (${p.trigger.paths.join(", ")})` : ""}`
              : "manual — somebody has to run it"
        }`,
      );
      if (p.budget) {
        const parts = [
          p.budget.usdPerRun !== undefined ? `$${p.budget.usdPerRun} per run` : null,
          p.budget.turnsPerRun !== undefined ? `${p.budget.turnsPerRun} turns per run` : null,
        ].filter(Boolean);
        console.log(`  budget    ${parts.join(", ")}`);
      }
      if (p.escalate) console.log(`  hands to  ${p.escalate}`);
      if (p.runs) console.log(`  runs      ${p.runs}`);
      console.log(p.goals.length ? "  judged on" : "  judged on nothing yet");
      for (const goal of p.goals) console.log(`    · ${goalLine(goal)}\n      ${goal.measuredBy}`);
      for (const warning of personaWarnings(p)) console.log(`  ! ${warning}`);
    }),
  );

persona
  .command("runs <name>")
  .description("What this persona's runs found, and what was decided about each")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const root = await personaRoot(ctx, cmd);
      const found = await personaFiles(root);
      const match =
        found.find((f) => f.persona.name === name) ??
        found.find((f) => f.persona.name.startsWith(name));
      if (!match) throw new Error(`no persona called "${name}"`);
      const dir = path.join(root, match.persona.runs ?? "docs/reviews/");
      const names = (await fs.readdir(dir).catch(() => [] as string[]))
        .filter((f) => f.endsWith(`-${match.persona.name}.md`))
        .sort()
        .reverse();
      const runs: Array<{ page: string; findings: RunFinding[] }> = [];
      for (const file of names) {
        const page = await fs.readFile(path.join(dir, file), "utf8").catch(() => null);
        if (page !== null) runs.push({ page: file, findings: runFindings(page) });
      }
      /**
       * **What other personas handed to this one** — the expensive tier's
       * inbox. A small persona that cannot settle what it found writes
       * "Escalated to `<name>`" on its own page (`persona-run.mjs`), and this
       * is where `<name>` sees it. Read from every persona's pages, since the
       * hand-off lives on the page of the one that handed it.
       */
      const handed: Array<{ page: string; from: string; findings: RunFinding[] }> = [];
      for (const other of found) {
        if (other.persona.name === match.persona.name) continue;
        const otherDir = path.join(root, other.persona.runs ?? "docs/reviews/");
        const pages = (await fs.readdir(otherDir).catch(() => [] as string[]))
          .filter((f) => f.endsWith(`-${other.persona.name}.md`))
          .sort()
          .reverse();
        for (const file of pages) {
          const page = await fs.readFile(path.join(otherDir, file), "utf8").catch(() => null);
          if (page !== null && escalatedTo(page) === match.persona.name) {
            handed.push({ page: file, from: other.persona.name, findings: runFindings(page) });
          }
        }
      }
      if (ctx.json) return console.log(JSON.stringify([...runs, ...handed], null, 2));
      if (runs.length === 0 && handed.length === 0) {
        return console.log(`no runs yet — \`node scripts/persona-run.mjs ${match.persona.name}\``);
      }
      for (const r of runs) {
        console.log(r.page);
        for (const f of r.findings) console.log(`  ${f.outcome.padEnd(11)} ${f.finding}`);
        if (r.findings.length === 0) console.log("  nothing found");
      }
      if (handed.length) console.log(`\nhanded to ${match.persona.name}`);
      for (const h of handed) {
        console.log(`${h.page}  (from ${h.from})`);
        for (const f of h.findings) console.log(`  ${f.outcome.padEnd(11)} ${f.finding}`);
      }
      /**
       * **The tally, and no ratio.** An accept rate over five findings is
       * noise, and a trust score that governs autonomy before it means
       * anything is a way to lose trust in trust. The numbers are here from
       * the first run; what to make of them waits until there are enough to
       * argue about.
       */
      const tally = tallyOutcomes(runs.flatMap((r) => r.findings));
      console.log(
        `\n${tally.accepted} accepted · ${tally.rejected} rejected · ${tally.unanswered} unanswered`,
      );
    }),
  );

/**
 * **Everything addressed to you, wherever it landed.**
 *
 * `docs/research/2026-08-29-the-inbox.md`. The rule is `inboxOn` in core —
 * the same one `isocan wait` has used for weeks to decide whether a comment is
 * for the agent, moved so the person gets the identical answer rather than a
 * second one written later.
 *
 * **A list, and now a count you can trust on a second machine.** Read state
 * used to be the browser's `localStorage` alone, so a count here would have
 * been either wrong or a lie about somewhere else. `--new` reads the seen-mark
 * the HOME keeps — one row per person per canvas, `docs/research/
 * 2026-09-12-seen-marks.md` — and the tally line carries the same number.
 *
 * Best-effort, for the reason one unreachable canvas must not empty the list:
 * a home that cannot answer leaves the marks empty and everything reads as
 * new, which is honest, where going quiet would not be.
 */
/**
 * **Where a document stands**, read out of its own front matter.
 *
 * Exists so `scripts/roadmap.mjs` has ONE reader — core's `docStatus` — rather
 * than a second little parser of its own, which is exactly how the roadmap
 * would come to disagree with the docs it is a view of. That disagreement is
 * the bug the whole arrangement exists to fix: on the day it was written,
 * `2026-08-26-attaching-a-directory.md` held two contradictory verdicts, both
 * dated the same day.
 */
const doc = program.command("doc").description("What this repo's own documents say about themselves");

doc
  .command("status <file>")
  .description("Where one document stands, and what is wrong with how it says so")
  .action(
    run(async (file: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const text = await fs.readFile(path.resolve(process.cwd(), file), "utf8");
      const status = docStatus(text);
      const problems = statusProblems(status);
      if (ctx.json) return printJson({ ...status, problems });
      console.log(`${status.status}${status.since ? ` since ${status.since}` : ""}`);
      if (status.note) console.log(`  ${status.note}`);
      if (status.issue) console.log(`  followed in #${status.issue}`);
      if (status.blockedBy) console.log(`  blocked by ${status.blockedBy}`);
      if (status.supersededBy) console.log(`  superseded by ${status.supersededBy}`);
      if (status.see.length) console.log(`  see ${status.see.join(", ")}`);
      for (const problem of problems) console.log(`  ! ${problem}`);
    }),
  );

/**
 * **Export this canvas to JSON Canvas** — jsoncanvas.org, the open format
 * Obsidian and others read. `docs/research/json-canvas.md` costed it and
 * recommended export first; `toJsonCanvas` in core is the mapping.
 *
 * **Export only.** Import is not here and is not next: the format carries no
 * versions, no threads, no actors, no properties and no oplog, so reading one
 * in would mint a canvas whose history begins at import. Pretending a round
 * trip exists is how somebody loses work.
 */
/**
 * **JSON Canvas is a format, not a backup** — and it used to be the whole of
 * `isocan export <file>`. It lives on as `isocan export --jsoncanvas <file>`,
 * beside the backup the verb now means, so a canvas can still be handed to
 * Obsidian and the like; what its output says about itself ("this is not a
 * backup") is exactly why the bare verb stopped being it.
 *
 * A site item's URL lives in its BYTES, not in the version record, so core
 * cannot reach it — the resolver is what turns those items into real `link`
 * nodes instead of files. Fetched only for the handful of `text/uri-list`
 * items rather than for the whole canvas.
 */
async function writeJsonCanvas(
  ctx: Ctx,
  client: DaemonRoutes,
  canvasId: string,
  snapshot: CanvasSnapshotResponse,
  file: string,
): Promise<void> {
  const bodies = new Map<string, string>();
  for (const item of Object.values(snapshot.canvas.items)) {
    const v = item.versions.find((x) => x.id === item.currentVersionId);
    if (v?.mimeType !== BROWSER_MIME) continue;
    const bytes = await client.downloadBlob(canvasId, v.blobHash).catch(() => null);
    if (bytes) bodies.set(item.id, new TextDecoder().decode(bytes));
  }
  const { file: out, lost } = toJsonCanvas(snapshot.canvas, {
    bodyOf: (item) => bodies.get(item.id) ?? null,
  });
  await fs.writeFile(path.resolve(process.cwd(), file), JSON.stringify(out, null, 2) + "\n");
  if (ctx.json) return printJson({ file, nodes: out.nodes.length, edges: out.edges.length, lost });
  console.log(`${file} — ${out.nodes.length} nodes, ${out.edges.length} edges`);
  // What did not cross, said out loud. An export that quietly drops half a
  // canvas is the worst kind of success: it looks like a backup.
  const losses = describeLosses(lost);
  if (losses.length) {
    console.log(`the format has no room for ${losses.join(", ")} — this is not a backup`);
  }
}

/**
 * **What you have already seen, and where you were lately** — one fact, read
 * two ways (`docs/research/2026-09-12-seen-marks.md`).
 *
 * The mark is `(person, canvas) → { seq, at }`, kept on the home's DESK and
 * not on any canvas's log: it fails all three of the canvas-is-the-record
 * tests on purpose — it cannot be undone, everyone must NOT see it, and
 * offline it degrades harmlessly. So there is no op for it, the vocabulary
 * stayed at 33, and a `read`-rung viewer is never refused their own marks.
 *
 * **The read is the default and the write is the flag**, deliberately. A verb
 * that wrote just because somebody typed it would be a verb you cannot use to
 * look; and the write is a claim about attention, so it should be asked for.
 *
 * **Only a visit writes a mark.** That one rule is what lets a single fact
 * serve two readers — the inbox reads "what has arrived since", the switcher
 * reads "where I was" — and a sweep that marked canvases nobody opened would
 * quietly break the second.
 */
program
  .command("seen")
  .description("Canvases you have looked at, most recent first — and `--mark` to say you have")
  .option("--mark", "mark a canvas seen up to its head: the one thing that writes")
  .option("--canvas <canvas>", "which one to mark (default: the bound canvas)")
  .option("-n, --limit <n>", "how many to list (default 20)")
  .action(
    run(async (opts: { mark?: boolean; canvas?: string; limit?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.mark) {
        const canvas = await resolveCanvas(
          opts.canvas !== undefined ? { ...ctx, canvasRef: opts.canvas } : ctx,
        );
        // The head this command actually had in front of it, which is what a
        // high-water mark means. The home merges it monotonically and answers
        // with the mark as it now stands — possibly AHEAD, because another
        // machine of yours may have got further.
        const snapshot = await ctx.client.snapshot(canvas.id);
        const { mark } = await ctx.client.markSeen(canvas.id, snapshot.lastSeq, ctx.actor.id);
        if (ctx.json) return printJson({ canvasId: canvas.id, title: canvas.title, mark });
        return console.log(`${canvas.title} — seen up to seq ${mark.seq}`);
      }
      const [{ marks }, canvases] = await Promise.all([
        ctx.client.seen(ctx.actor.id),
        ctx.client.listCanvases(),
      ]);
      const byId = new Map(canvases.map((canvas) => [canvas.id, canvas]));
      const rows = latelyOrder(marks).slice(0, Number(opts.limit ?? 20));
      if (ctx.json) {
        return printJson(
          rows.map((row) => ({
            canvasId: row.canvasId,
            title: byId.get(row.canvasId)?.title,
            ...row.mark,
            // A canvas whose last write is newer than your mark has moved
            // since — the canvas ROW answers that without a snapshot each.
            moved: byId.has(row.canvasId) ? movedSince(row.mark, byId.get(row.canvasId)!) : undefined,
          })),
        );
      }
      if (rows.length === 0) {
        return console.log(
          "nothing marked yet — `isocan seen --mark` after you have read a canvas, " +
            "and the web app marks one when you open it",
        );
      }
      const now = Date.now();
      for (const row of rows) {
        const canvas = byId.get(row.canvasId);
        // A canvas this home no longer holds still had a mark; say the id
        // rather than dropping the row, which would be a silent short list.
        const where = canvas?.title ?? row.canvasId;
        const moved = canvas && movedSince(row.mark, canvas) ? " · moved since" : "";
        console.log(`${where} — seen ${ago(row.mark.at, now)} ago${moved}`);
      }
    }),
  );

program
  .command("inbox")
  .description("Comments addressed to you, across every canvas here")
  .option("--canvas <canvas>", "just this one")
  .option("--mentions", "only where somebody named you — not the Chat, not threads you are in")
  .option("--new", "only what has arrived since you last looked (`isocan seen`)")
  .option("-n, --limit <n>", "how many to show (default 20)")
  .action(
    run(async (opts: { canvas?: string; mentions?: boolean; new?: boolean; limit?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const target = ctx.canvasRef !== undefined ? await resolveCanvas(ctx) : null;
      const session = await readSessionFile(ctx.home, ctx.actor.id).catch(() => null);
      const { entries, marks, unavailable } = await ctx.client.inbox(ctx.actor.id, {
        ...(target ? { canvasId: target.id } : {}),
        ...(session?.label ? { label: session.label } : {}),
      });
      /**
       * **A canvas gone at its home is said once** (14 Oct 2026). It used to
       * open every inbox as "prj_… unavailable: canvas not found", the copy
       * here outliving a delete made while this machine was away. It is told
       * once, with the verb that lets it go, and remembered per machine
       * (`inbox-told.json` in the home, not the oplog); `--json` still lists
       * it on stderr as `{"unavailable": […]}` with `gone: true`, keeping
       * stdout the entry array scripts already read.
       */
      const gone = unavailable.filter((failed) => failed.gone);
      const told = path.join(ctx.home, "inbox-told.json");
      const already = new Set<string>(await fs.readFile(told, "utf8").then((text) => JSON.parse(text) as string[]).catch(() => []));
      if (ctx.json && unavailable.length > 0) console.error(JSON.stringify({ unavailable }));
      else {
        for (const failed of unavailable) if (!failed.gone) console.error(`${failed.canvasId} unavailable: ${failed.error}`);
        const fresh = gone.filter((failed) => !already.has(failed.canvasId));
        for (const failed of fresh) {
          console.error(`${failed.title ? `"${failed.title}" (${failed.canvasId})` : failed.canvasId} is gone at its home — \`isocan canvas forget ${failed.canvasId}\` lets go of the copy here`);
        }
        if (fresh.length > 0) await fs.writeFile(told, JSON.stringify([...already, ...fresh.map((failed) => failed.canvasId)]));
      }
      const byReason = opts.mentions ? entries.filter((e) => e.reason === "mentioned") : entries;
      const wanted = opts.new ? newSince(byReason, marks) : byReason;
      if (entries.length === 0 && unavailable.length > gone.length) throw new Error("Inbox incomplete: some canvases could not be read.");
      const ordered = inboxNewestFirst(wanted).slice(0, Number(opts.limit ?? 20));
      if (ctx.json) return printJson(ordered);
      if (ordered.length === 0) {
        return console.log(
          opts.new
            ? "nothing new since you last looked"
            : opts.mentions
              ? "nobody has named you"
              : "nothing addressed to you",
        );
      }
      for (const entry of ordered) {
        console.log(inboxLine(entry));
        console.log(
          `  ${entry.reason} · ${new Date(entry.comment.createdAt).toLocaleString()}` +
            `\n  reply: isocan --canvas ${entry.canvasId} comment reply ${entry.threadId} "…"`,
        );
      }
      const tally = inboxTally(wanted);
      // The count stays PER REASON — the 29 Aug reading is why: the Chat was
      // twenty times the volume of being named, so one number would say
      // nothing. "New" is a fourth number beside them rather than a
      // replacement, and it is omitted under `--new`, where every row is.
      const fresh = opts.new ? "" : ` · ${newSince(wanted, marks).length} new`;
      console.log(
        `\n${tally.mentioned} named you · ${tally["main-thread"]} in the Chat · ` +
          `${tally["in-your-thread"]} in threads you are in${fresh}`,
      );
    }),
  );

const context = program
  .command("context")
  .description("Read ambient memory or a complete group context manifest")
  .option("--in <group>", "read this group and its complete subtree")
  .option("--include-excluded", "include excluded entries in an explicit --in scope")
  .option("--graph", "emit the structured context graph (items, edges, clusters, stations, leases, free regions)")
  .option("--nav", "with --graph: emit the compact navigation index")
  .option("--view", "read the live Follow-Me viewport visibility readout")
  .option("--canvas <canvas>");

registerContextReads(context, ctxOf);
registerPersonalContext(context, ctxOf);
// Your bench (docs/projects/bench/design.md): the personal canvas read as a
// registry of agents. Its body is `bench.ts`, because this file is the list of
// verbs and every verb that keeps its body here makes the list harder to read.
registerBench(program, ctxOf);

// ---------- model keys: `registerKeys`, in keys.ts (keys phase 1) ----------
registerKeys(program);
// ---------- the local judge's model: `registerModel`, in model.ts (local-judge phase 0) ----------
registerModel(program);
registerModels(program); // the model manifest, role by role: `models.ts` (Open Stitch phase 0.4)
registerJobs(program, ctxOf); // home-polled async jobs: `jobs.ts` (Open Stitch phase 0.2)
// ---------- live UI Devtools: `registerTweak`, in tweak.ts ----------
registerTweak(program, ctxOf);

/**
 * **Inherit a canvas's memory here** (`docs/projects/memory/design.md`,
 * phase 1): the card that already points at the other canvas wears one more
 * property, `memory=inherit`, and its design system and pins join this
 * canvas's context read-only. `item.update`, the way a pin is — no new op.
 */
function inheritVerb(name: "inherit" | "uninherit", memory: "inherit" | null, blurb: string) {
  context
    .command(`${name} <item>`)
    .description(blurb)
    .option("--canvas <canvas>")
    .action(
      run(async (itemRef: string, opts: { canvas?: string }, cmd: Command) => {
        const ctx = await ctxOf(cmd);
        if (opts.canvas) ctx.canvasRef = opts.canvas;
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const item = resolveItem(snapshot, itemRef);
        if (!isCanvasItem(item)) {
          throw new Error(`"${item.title}" is not a canvas card — \`isocan canvas place <ref> --inherit\` places one that is`);
        }
        if (memoryOf(item) === "personal") throw new Error("Use `isocan context personal unlink <item>` to remove a personal link.");
        if (memory === "inherit") {
          const access = await classifyAutomaticSource(ctx.client, { canvasId: canvasIdOf(item)!, home: (await ctx.homeOf(p.id)) ?? ctx.client.base, source: sourceOf(item) });
          if (access.kind !== "ordinary") throw new Error(access.refused);
        }
        const was = memoryOf(item);
        if (was === memory) {
          return console.log(memory === null ? `"${item.title}" was not inherited` : `"${item.title}" is already inherited here`);
        }
        await sendOp(ctx, p.id, { type: "item.update", itemId: item.id, patch: memoryPatch(memory) });
        console.log(
          memory === null
            ? `"${item.title}" is no longer inherited here — its design system and pins leave this canvas's context`
            : `"${item.title}" is inherited here — its design system and pins join this canvas's context (\`isocan context\` shows them under their own heading)`,
        );
      }),
    );
}

inheritVerb("inherit", "inherit", "Read a placed canvas's design system and pins as part of this canvas's context");
inheritVerb("uninherit", null, "Stop inheriting a placed canvas's memory — the card stays");

/**
 * **Stage 2's verbs** (`docs/projects/context/design.md`): pin an item into
 * context, keep one out of it. Both are `item.update` with a property, so this
 * adds no operation — the same answer `mapParent` reached for edges.
 */
function markVerb(name: "pin" | "exclude" | "unmark", mark: "pinned" | "excluded" | null, blurb: string) {
  const verb = context
    .command(`${name} <item>`)
    .description(blurb)
    .option("--canvas <canvas>");
  /**
   * **`--from` is a different act wearing the same verb, on purpose**
   * (`docs/projects/memory/pin-from-source.md`). Without it, `context pin`
   * keeps its meaning exactly: mark an item that is already here. With it,
   * `<item>` names a piece on an inherited SOURCE, and what lands here is a
   * copy of that piece's current version, pinned in the same act.
   *
   * One verb because it is one intent — "an agent should read this here" —
   * and one act because a copy whose pin arrived in a second write would undo
   * in two steps and leave an unpinned orphan in between.
   */
  if (name === "pin") verb.option("--from <canvas>", "copy this piece from a visible inherited source and pin the copy here");
  verb
    .action(
      run(async (itemRef: string, opts: { canvas?: string; from?: string }, cmd: Command) => {
        const ctx = await ctxOf(cmd);
        if (opts.canvas) ctx.canvasRef = opts.canvas;
        if (opts.from) return pinFromInheritedSource(ctx, itemRef, opts.from);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const item = resolveItem(snapshot, itemRef);
        const was = contextMark(item);
        if (was === mark) {
          return console.log(
            mark === null
              ? `"${item.title}" was not marked`
              : `"${item.title}" is already ${markLabel(mark)}`,
          );
        }
        await sendOp(ctx, p.id, {
          type: "item.update",
          itemId: item.id,
          patch: markPatch(mark),
        });
        console.log(
          mark === null
            ? `"${item.title}" is no longer ${markLabel(was!)}`
            : `"${item.title}" is ${markLabel(mark)}`,
        );
      }),
    );
}

/**
 * The copy half of `context pin --from`: reuse the shared act, then say the
 * two things a person actually needs to know afterwards — that this is a copy
 * of the current version and will not follow the source, and that one undo
 * takes the whole thing back.
 */
async function pinFromInheritedSource(ctx: Ctx, pieceRef: string, from: string): Promise<void> {
  const p = await resolveCanvas(ctx);
  const result = await pinFromSource(contextPinPort(ctx), {
    canvasId: p.id, home: await contextHome(ctx, p.id), actor: ctx.actor, from, piece: pieceRef,
  });
  if (ctx.json) return printJson(result);
  console.log(`“${result.title}” is copied here and pinned into context — ${result.count} item${result.count === 1 ? "" : "s"}, ${formatContextSource(result.source)}.`);
  console.log(
    `This is a copy of the current version, including a group's contents; later edits on “${result.source.canvasTitle}” will not update it.` +
      `\nOne \`isocan undo\` removes the whole copy and its pin.`,
  );
}

markVerb("pin", "pinned", "Say an agent should read this first — with `--from <canvas>`, copy a piece from an inherited source and pin the copy");
markVerb("exclude", "excluded", "Say an agent should skip this — it stays on the canvas");
markVerb("unmark", null, "Take back a pin or an exclusion");

context
  .command("show", { isDefault: true })
  .description("The list itself")
  .option("--canvas <canvas>")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const options = cmd.optsWithGlobals() as { in?: string; includeExcluded?: boolean; graph?: boolean; nav?: boolean; view?: boolean };
      if (options.view) return runContextView(ctx, p.id);
      if (options.graph) return runContextGraph(ctx, p.id, { nav: Boolean(options.nav) });
      if (options.in !== undefined) return reportContext(ctx, await new CanvasHandle(ctx, p).context(options));
      if (options.includeExcluded) throw new Error("--include-excluded requires --in <group>");
      const layers = await new CanvasHandle(ctx, p).contextSummary({ guideVersion: describeBuild(buildStamp()) }, { personal: { actorId: ctx.actor.id } });
      if (ctx.json) return printJson(layers);
      console.log(layersReport(layers, (pieces) => contextReport(pieces)));
    }),
  );

// ---------- the slide deck ----------

/**
 * **The deck** (#87): which items full screen flips through. The same
 * property-not-operation answer `context pin` reached — `item.update`
 * already carries it — so this verb and the web menu's "Make this a slide"
 * cannot disagree about what a slide is, and there is no deck URL to mint:
 * full screen is already an address, and `show` prints the first slide's.
 */
const slidesCmd = program
  .command("slides")
  .description(`The deck ${SLIDE_EMOJI} — which items full screen flips through, in reading order`);

function slideVerb(name: "add" | "rm", on: boolean, blurb: string) {
  slidesCmd
    .command(`${name} [items...]`)
    .description(blurb)
    .option("--canvas <canvas>")
    .option("--in <group>", "every explicit descendant in reading order; legacy areas use item centres")
    .action(
      run(async (refs: string[], opts: { canvas?: string; in?: string }, cmd: Command) => {
        const ctx = await ctxOf(cmd);
        if (opts.canvas) ctx.canvasRef = opts.canvas;
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        // A sheet's contents in reading order — a 1×15 storyboard's frames
        // left to right — so the deck flips in the order the wall reads.
        const sheet = opts.in === undefined ? null : snapshot.project.groupMode === "groups" ? resolveCanvasGroupRef(snapshot.canvas, opts.in, true) : findArea(snapshot.canvas, opts.in);
        if (opts.in !== undefined && !sheet) throw new Error(`no area called "${opts.in}" — \`isocan area ls\` names them`);
        const targets: Item[] = [
          ...refs.map((ref) => resolveItem(snapshot, ref)),
          ...(sheet ? isGroupItem(sheet) ? groupDescendants(snapshot.canvas, sheet.id).filter((item) => !isGroupItem(item)) : itemsIn(snapshot.canvas, sheet) : []),
        ];
        if (targets.length === 0) throw new Error(`name items, or a group with --in <group>`);
        for (const item of targets) {
          if (isSlide(item) === on) {
            console.log(
              on ? `"${item.title}" is already a slide` : `"${item.title}" was not a slide`,
            );
            continue;
          }
          await sendOp(ctx, p.id, {
            type: "item.update",
            itemId: item.id,
            patch: slidePatch(on),
          });
          console.log(
            on
              ? `${SLIDE_EMOJI} "${item.title}" is a slide`
              : `"${item.title}" is out of the deck — it stays on the canvas`,
          );
        }
      }),
    );
}

slideVerb("add", true, "Mark items as slides — bare arrows in full screen stop only at these");
slideVerb("rm", false, "Take items out of the deck — they stay on the canvas");

slidesCmd
  .command("show", { isDefault: true })
  .description("The deck in reading order, and the address to hand an audience")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const deck = slides(snapshot.canvas);
      if (ctx.json) {
        return printJson(deck.map((item) => ({ id: item.id, title: item.title })));
      }
      if (deck.length === 0) {
        return console.log(
          "No slides marked — full screen flips through every item, in reading order.\n" +
            "Narrow it: isocan slides add <item>",
        );
      }
      deck.forEach((item, i) => console.log(`${i + 1}. ${item.title} (${item.id})`));
      // THIS canvas's home, never the daemon's — the same one-door rule
      // `isocan open` follows: the address you hand an audience must be the
      // door of the home that holds the canvas.
      const origin = (await ctx.homeOf(p.id)) ?? ctx.client.base;
      console.log(`\nThe deck's address (the first slide, full screen):`);
      console.log(itemUrl(origin, p.id, deck[0]!.id));
      console.log(`The deck on paper (Save as PDF, or download one file that plays it):`);
      console.log(deckUrl(origin, p.id));
      const motion = deckTransitionOf(p);
      console.log(`Flips with: ${deckTransitionLabel(motion)} — ${deckTransitionHint(motion)} (isocan slides transition)`);
    }),
  );

/**
 * **How the deck moves between slides** — the canvas's choice, so the
 * presenter and every viewer see the same motion. A canvas property sent as
 * one `project.update` (`deckTransitionPatch`), the same op the app's
 * "Slide transition" menu and full screen's Transition button send, so the
 * two surfaces cannot disagree about what a transition is. No argument is a
 * question: it says what the deck flips with now and lists the rest.
 */
slidesCmd
  .command("transition [motion]")
  .description(`How full screen moves between slides, for everybody watching: ${DECK_TRANSITIONS.join(", ")}`)
  .option("--canvas <canvas>")
  .action(
    run(async (motion: string | undefined, opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const p = await resolveCanvas(ctx);
      const now = deckTransitionOf(p);
      if (motion === undefined) {
        if (ctx.json) return printJson({ transition: now, choices: [...DECK_TRANSITIONS] });
        console.log(`${deckTransitionLabel(now)} (${now}) — ${deckTransitionHint(now)}\n`);
        for (const one of DECK_TRANSITIONS) {
          console.log(`${one === now ? "●" : " "} ${one.padEnd(6)} ${isDeckTransition3d(one) ? "3D  " : "    "}${deckTransitionHint(one)}`);
        }
        return;
      }
      const wanted = motion === "none" ? "cut" : motion;
      if (!isDeckTransition(wanted)) {
        throw new Error(`not a transition: ${motion} — ${DECK_TRANSITIONS.join(", ")}`);
      }
      if (wanted === now) return console.log(`the deck already flips with ${deckTransitionLabel(now)}`);
      await sendOp(ctx, p.id, { type: "project.update", patch: deckTransitionPatch(wanted) });
      if (ctx.json) return printJson({ transition: wanted });
      console.log(`the deck flips with ${deckTransitionLabel(wanted)} — ${deckTransitionHint(wanted)}`);
    }),
  );

/**
 * **The deck as a document** (`docs/research/2026-09-04-deck-export.md`).
 *
 * The extension is the format. `.html` is built HERE from the slides' bytes
 * with core's `deckHtml` — the same function the app's Download runs, so the
 * two surfaces write one file — and needs no browser. `.pdf` and `--png` are
 * pictures, and the only faithful picture of a slide that draws itself is the
 * one a browser makes: `scripts/deck-export.mjs` opens the app's deck view
 * (core's `deckUrl`, the address `slides show` prints) in the headless Chrome
 * the graders and `canvas shot` use, and prints it. That needs Chrome, as
 * `canvas shot` does; an install carries the script bundled (cleanup phase 4,
 * DC-1), and a copy that cannot start it says why in words.
 */
slidesCmd
  .command("export <out>")
  .description("The deck as a document: deck.pdf (one slide per page, via Chrome) or deck.html (one file that plays it)")
  .option("--canvas <canvas>")
  .option("--png <dir>", "also write one PNG per slide into this directory (via Chrome)")
  .option("--notes", "with the speaker notes under each slide — on the PDF's sheets, and showing when deck.html opens")
  .action(
    run(async (out: string, opts: { canvas?: string; png?: string; notes?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const pages = deckPages(snapshot.canvas);
      if (pages.length === 0) throw new Error("nothing to export — this canvas has no items");
      const ext = path.extname(out).toLowerCase();
      const written: string[] = [];
      const textOf = async (blobHash: string) => (await ctx.client.downloadBlob(p.id, blobHash)).toString("utf8");
      if (ext === ".html" || ext === ".htm") {
        const contents: DeckPageContent[] = await Promise.all(
          pages.map(async (page) => {
            for (const id of [page.id, page.note?.id]) {
              const item = id ? snapshot.canvas.items[id] : undefined;
              const target = item && automaticCanvasTarget(item.properties.canvas ?? null, sourceOf(item));
              if (target && (target.kind === "unavailable" || target.kind === "canvas" && (await classifyAutomaticSource(ctx.client, { canvasId: target.canvasId, home: (await ctx.homeOf(p.id)) ?? ctx.client.base, source: target.source })).kind !== "ordinary")) return { id: page.id, title: "Canvas · preview private or unavailable", mimeType: "text/uri-list", blobHash: "" };
            }
            // The speaker note's words ride along; N shows them in the file.
            const notes = page.note ? { notes: await textOf(page.note.blobHash) } : {};
            if (page.mimeType === "text/html") {
              return { ...page, ...notes, html: await textOf(page.blobHash) };
            }
            if (page.mimeType.startsWith("image/")) {
              const bytes = await ctx.client.downloadBlob(p.id, page.blobHash);
              return { ...page, ...notes, imageDataUrl: `data:${page.mimeType};base64,${bytes.toString("base64")}` };
            }
            return { ...page, ...notes };
          }),
        );
        await fs.writeFile(out, deckHtml(p.title, contents, { withNotes: Boolean(opts.notes) }));
        written.push(out);
      } else if (ext === ".md") {
        // The handout: every slide with its note, in deck order, and a slide
        // with nothing written says so rather than vanishing from the list.
        const bodies = new Map<string, string>();
        for (const { note } of notesOn(snapshot.canvas)) {
          if (!note) continue;
          const current = note.versions.find((v) => v.id === note.currentVersionId) ?? note.versions[0];
          if (current) bodies.set(note.id, await textOf(current.blobHash));
        }
        await fs.writeFile(out, `# ${p.title}\n\n${notesMarkdown(snapshot.canvas, (note) => bodies.get(note.id) ?? "")}`);
        written.push(out);
      } else if (ext !== ".pdf") {
        throw new Error(`export writes deck.pdf, deck.html or notes.md — not ${ext || "a file with no extension"}`);
      }
      if (ext === ".pdf" || opts.png) {
        const origin = (await ctx.homeOf(p.id)) ?? ctx.client.base;
        const args = ["--url", deckUrl(origin, p.id)];
        if (opts.notes) args.push("--notes");
        if (ext === ".pdf") args.push("--pdf", out);
        if (opts.png) args.push("--png", opts.png);
        runPackageScript(packagePath("scripts/deck-export.mjs"), args, { what: "the export", quiet: ctx.json, env: { ISOCAN_PORT: String(daemonPort(cmd)) } });
        if (ext === ".pdf") written.push(out);
        if (opts.png) written.push(opts.png);
      }
      if (ctx.json) return printJson({ canvasId: p.id, pages: pages.map((page) => page.id), written });
      if (ext !== ".pdf" && !opts.png) console.log(`wrote ${out} (${pages.length} ${pages.length === 1 ? "slide" : "slides"})`);
    }),
  );

/**
 * **Speaker notes, from the terminal** (`core/slides.ts`, "speaker notes").
 *
 * A note is a text item that points at its slide, so `note` is the Text
 * tool's `item.add` with one more property — or, when the slide already has
 * a note, an `item.addVersion` that re-words it: the same shape `isocan
 * edit` gives every text node, so every wording stays on the stack and ⌘Z
 * walks back through them. It lands under the slide at the slide's width,
 * where the app's "Add speaker notes" lands it, and both surfaces make the
 * byte-identical item.
 */
slidesCmd
  .command("note <slide> [words...]")
  .description("Write a slide's speaker notes — under it on the canvas, N in full screen, on the sheet with --notes")
  .option("--canvas <canvas>")
  .option("-f, --file <path>", "take the words from a file, or `-` for stdin")
  .action(
    run(async (slideRef: string, words: string[], opts: { canvas?: string; file?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const slide = resolveItem(snapshot, slideRef);
      if (isNote(slide)) throw new Error(`"${slide.title}" is itself a speaker note — name the slide it speaks for`);
      const body =
        opts.file !== undefined
          ? opts.file === "-"
            ? await readStdin()
            : await fs.readFile(opts.file, "utf8")
          : words.join(" ");
      if (body.trim() === "") throw new Error("nothing to say — pass words, or --file <path> (or `-` for stdin)");
      const upload = await ctx.client.uploadBlob(p.id, Buffer.from(body, "utf8"), TEXT_MIME, TEXT_FILENAME);
      const existing = noteFor(snapshot.canvas, slide.id);
      if (existing) {
        const group = newGroupId();
        await sendOp(
          ctx,
          p.id,
          {
            type: "item.addVersion",
            itemId: existing.id,
            version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: TEXT_MIME, filename: TEXT_FILENAME, size: upload.size },
          },
          group,
        );
        await sendOp(ctx, p.id, { type: "item.update", itemId: existing.id, patch: { title: textTitle(body) } }, group);
        if (ctx.json) return printJson({ noteId: existing.id, slideId: slide.id, created: false });
        console.log(`re-worded the notes for "${slide.title}" (${existing.id})`);
        return;
      }
      const spot = noteSpot(slide);
      const itemId = newItemId();
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId,
        version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: TEXT_MIME, filename: TEXT_FILENAME, size: upload.size },
        width: spot.width,
        height: spot.height,
        // Under its slide is a spot somebody meant: a tidy must not move it away.
        placement: { x: spot.x, y: spot.y, chosen: true },
        ...(snapshot.project.groupMode === "groups" ? { containerId: slide.containerId ?? null, groupPlacement: "auto" as const } : {}),
        title: textTitle(body),
        properties: noteProperties(slide.id),
      });
      if (ctx.json) return printJson({ noteId: itemId, slideId: slide.id, created: true });
      console.log(`notes for "${slide.title}" — ${itemId}, under the slide; N shows them in full screen`);
    }),
  );

slidesCmd
  .command("notes")
  .description("Every slide with its speaker notes, in deck order")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const rows = [];
      for (const { slide, note } of notesOn(snapshot.canvas)) {
        const current = note ? (note.versions.find((v) => v.id === note.currentVersionId) ?? note.versions[0]) : null;
        const text = note && current ? (await ctx.client.downloadBlob(p.id, current.blobHash)).toString("utf8") : null;
        rows.push({ slide: { id: slide.id, title: slide.title }, note: note && text !== null ? { id: note.id, text } : null });
      }
      if (ctx.json) return printJson(rows);
      if (rows.length === 0) return console.log("no slides here");
      rows.forEach((row, i) => {
        console.log(`${i + 1}. ${row.slide.title} (${row.slide.id})`);
        console.log(row.note ? `   ${row.note.text.trim().split("\n").join("\n   ")}` : "   — no notes: isocan slides note " + row.slide.id + ' "…"');
      });
    }),
  );

// ---------- the design sprint ----------

/**
 * **The sprint's clock, read and set from the terminal** — the facilitator's
 * chair (`docs/research/2026-09-01-design-sprint.md`).
 *
 * Nothing here is stored anywhere new. `phase` posts a `/sprint <phase>` line
 * to the Chat — the same shape `ask` gives `/ask` — and `sprintState` in core
 * derives the running phase from the newest such line, so this verb, the
 * app's clock chip and any agent reading the Chat agree by construction. A
 * hand-in is `item.update` with one property. The tally is a read over
 * reactions. The bell is `isocan wait --timeout <remainingSeconds>`, which the
 * `/sprint` command's body spells out.
 */
const sprintCmd = program
  .command("sprint")
  .description("The design sprint — which phase the Chat says is running, its clock, and what was handed in")
  .addHelpText(
    "after",
    `
A sprint is a script the facilitator runs over verbs you already have. Phases:
  ${PHASES.map((p) => p.name).join(" ")}  (and: end)

  isocan sprint                        # phase, clock, hand-ins, tally
  isocan sprint phase crazy8s 8m       # call a phase (posts /sprint to the Chat)
  isocan sprint handin <items...>      # these were made for the current phase
  isocan sprint tally                  # human dots and agent dots, apart
  isocan sprint end                    # the sprint is over
  isocan wait --timeout $(isocan sprint --json | jq .remainingSeconds)   # the bell`,
  );

/** Say a line in the Chat — replying to it, or starting it. The shape
 * `notify` and `ask` both use; here so the phase line lands where the
 * derivation reads. */
async function sayInChat(
  ctx: Ctx,
  canvasId: string,
  snapshot: CanvasSnapshotResponse,
  body: string,
): Promise<{ threadId: string; commentId: string }> {
  const comment = await newComment(ctx, canvasId, snapshot, body);
  const main = mainThread(snapshot.canvas);
  if (main) {
    await sendOp(ctx, canvasId, { type: "thread.reply", threadId: main.id, comment });
    return { threadId: main.id, commentId: comment.id };
  }
  const threadId = newThreadId();
  await sendOp(ctx, canvasId, {
    type: "thread.create",
    threadId,
    x: 0,
    y: 0,
    anchorItemId: null,
    main: true,
    comment,
  });
  return { threadId, commentId: comment.id };
}

sprintCmd
  .command("show", { isDefault: true })
  .description("The phase the Chat says is running, how long is left, and what was handed in")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const state = sprintState(snapshot.canvas);
      const now = Date.now();
      if (!state) {
        if (ctx.json) return printJson({ running: false, marks: PHASES.filter((ph) => ph.mark).map((ph) => ({ phase: ph.name, mark: ph.mark })) });
        return console.log(
          "No sprint running here. Ask for one with /sprint in the Chat, or call a phase:\n" +
            "  isocan sprint phase map 45m",
        );
      }
      const remaining = remainingSeconds(state, now);
      const sessions = await ctx.client.listSessions(p.id).catch(() => [] as PresenceSession[]);
      const agents = agentActorIds(sessions, snapshot.canvas);
      const rows =
        state.phase.mark === null ? [] : tally(wallFor(snapshot.canvas, state), state.phase.mark, agents);
      if (ctx.json) {
        return printJson({
          running: true,
          phase: state.phase.name,
          label: state.phase.label,
          kind: state.phase.kind,
          mark: state.phase.mark,
          note: state.note,
          facilitatorId: state.facilitatorId,
          facilitatorName: state.facilitatorName,
          startedAt: state.startedAt,
          endsAt: state.endsAt,
          remainingSeconds: remaining,
          over: phaseOver(state, now),
          hidesVotes: hidesVotes(state, now),
          handedIn: state.handedIn.map((i) => ({ id: i.id, title: i.title })),
          area: state.area ? { id: state.area.id, title: state.area.title, x: state.area.x, y: state.area.y, width: state.area.width, height: state.area.height } : null,
          tally: rows.map((r) => ({ id: r.item.id, title: r.item.title, humans: r.humans, agents: r.agents, actorIds: r.actorIds })),
          marks: PHASES.filter((ph) => ph.mark).map((ph) => ({ phase: ph.name, mark: ph.mark })),
        });
      }
      const clock =
        remaining === null ? "no clock — runs until the next phase" : remaining === 0 ? "the bell has rung" : `${clockLabel(remaining)} left`;
      const names = new Map<string, string>();
      for (const s of sessions) names.set(s.actor.id, s.label ?? s.actor.name);
      const who = names.get(state.facilitatorId) ?? state.facilitatorName;
      console.log(`${state.phase.label} (${state.phase.kind}) · ${clock} · called by ${who}${state.note ? ` — ${state.note}` : ""}`);
      console.log(state.area ? `on the board: ${state.area.title} (${state.area.id})` : "no board laid — `isocan sprint board` lays one");
      console.log(
        state.handedIn.length === 0
          ? "handed in: nothing yet"
          : `handed in: ${state.handedIn.length} — ${state.handedIn.map((i) => i.title).join(", ")}`,
      );
      if (state.phase.mark) {
        console.log(
          `votes: ${state.phase.mark}${hidesVotes(state, now) ? " — hidden in the app until the bell; you are reading the record" : ""}`,
        );
        if (rows.length > 0) {
          printTable(rows.map((r) => ({ sketch: r.item.title, humans: String(r.humans), agents: String(r.agents) })));
        }
      }
    }),
  );

sprintCmd
  .command("phase <phase> [rest...]")
  .description("Call a phase — posts /sprint <phase> [duration] [note] to the Chat, which is what starts the clock")
  .option("--canvas <canvas>")
  .action(
    run(async (phase: string, rest: string[], opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const spec = phaseSpec(phase);
      if (!spec) {
        throw new Error(
          `"${phase}" is not a phase. One of: ${PHASES.map((p) => p.name).join(" ")} — or \`isocan sprint end\``,
        );
      }
      const seconds = rest[0] !== undefined ? parseDuration(rest[0]) : null;
      const note = (seconds === null ? rest : rest.slice(1)).join(" ").trim();
      const body = `/sprint ${spec.name}${rest[0] !== undefined && seconds !== null ? ` ${rest[0]}` : ""}${note ? ` ${note}` : ""}`;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const posted = await sayInChat(ctx, p.id, snapshot, body);
      const box = seconds ?? spec.defaultSeconds;
      if (ctx.json) return printJson({ ...posted, phase: spec.name, seconds: box, body });
      console.log(
        `${spec.label} · ${box === null ? "no clock" : clockLabel(box)}${spec.mark ? ` · votes with ${spec.mark}` : ""} — said in the Chat`,
      );
      if (box !== null) console.log(`the bell: isocan wait --timeout ${box}`);
    }),
  );

/**
 * **The board** (sprint phase 1): the eleven sheets of `SPRINT_BOARD`, laid
 * in one row to the right of everything as one group — so one ⌘Z takes the
 * whole board away — each an area wearing `board=<key>` and carrying its
 * card. Idempotent: a sheet that already exists (by key) is left where it
 * is, so running this twice lays nothing twice and a board somebody has
 * rearranged is not put back.
 */
sprintCmd
  .command("board")
  .description("Lay the board — one sheet per stretch of the week, to the right of everything")
  .option("--at <x,y>", "the first sheet's top-left (default: right of everything)")
  .option("--canvas <canvas>")
  .action(
    run(async (opts: { at?: string; canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const all = Object.values(snapshot.canvas.items);
      const origin = opts.at
        ? parseXY(opts.at)
        : {
            x: all.length === 0 ? 0 : Math.max(...all.map((one) => one.x + one.width)) + BOARD_GAP,
            y: all.length === 0 ? 0 : Math.min(...all.map((one) => one.y)),
          };
      const group = newGroupId();
      const laid: { key: string; itemId: string; title: string; x: number; y: number }[] = [];
      const kept: { key: string; itemId: string; title: string }[] = [];
      for (const sheet of boardLayout(origin)) {
        const existing = boardAreaFor(snapshot.canvas, sheet.key);
        if (existing) {
          kept.push({ key: sheet.key, itemId: existing.id, title: existing.title });
          continue;
        }
        if (snapshot.project.groupMode === "groups") {
          const result = await new CanvasGroups(ctx.client, p.id, () => ctx.actor).new(sheet.title, { at: { x: sheet.x, y: sheet.y }, size: { width: sheet.width, height: sheet.height }, note: sheet.card, properties: { [AREA_TINT_PROP]: sheet.tint, [BOARD_PROP]: sheet.key } });
          const placed = result.changes.find((change) => change.itemId === result.itemId)!.boxAfter!;
          laid.push({ key: sheet.key, itemId: result.itemId!, title: sheet.title, x: placed.x, y: placed.y });
          continue;
        }
        const upload = await ctx.client.uploadBlob(p.id, Buffer.from(sheet.card, "utf8"), AREA_MIME, AREA_FILENAME);
        const itemId = newItemId();
        await sendOp(
          ctx,
          p.id,
          {
            type: "item.add",
            itemId,
            version: {
              id: newVersionId(),
              blobHash: upload.blobHash,
              mimeType: AREA_MIME,
              filename: AREA_FILENAME,
              size: upload.size,
            },
            width: sheet.width,
            height: sheet.height,
            // Chosen: the board is laid where the layout says, edge to edge,
            // and a sheet the tidy rule moved would put its phase somewhere
            // else on every replay.
            placement: { x: sheet.x, y: sheet.y, chosen: true },
            title: sheet.title,
            properties: { ...AREA_PROPERTIES, [AREA_TINT_PROP]: sheet.tint, [BOARD_PROP]: sheet.key },
          },
          group,
        );
        laid.push({ key: sheet.key, itemId, title: sheet.title, x: sheet.x, y: sheet.y });
      }
      if (ctx.json) return printJson({ laid, kept, origin });
      if (laid.length === 0) return console.log(`the board is already laid — ${kept.length} sheets, nothing added`);
      console.log(`laid ${laid.length} sheet${laid.length === 1 ? "" : "s"}${kept.length > 0 ? ` (${kept.length} already there)` : ""}: ${laid.map((one) => one.title).join(" · ")}`);
      console.log(snapshot.project.groupMode === "groups" ? "each sheet is an undoable group creation; isocan canvas group ls names them" : "one undo takes the whole board away; `isocan area ls` names the sheets");
    }),
  );

/**
 * **The brief** (sprint phase 1): what the setup round answered, as a card
 * on the Brief sheet. Written once as a text node wearing `brief=1`; every
 * later call writes the next VERSION of the same card, so the brief's
 * history is on its stack and there is never a second brief.
 */
sprintCmd
  .command("brief")
  .description("Write the brief onto the Brief sheet — a new version each time, never a second card")
  .option("--goal <sentence>", "the long-term goal, in one sentence")
  .option("--question <q>", "a sprint question (repeatable)", (one: string, all: string[]) => [...all, one], [] as string[])
  .option("--decider <name>", "the one person who decides — never an agent")
  .option("--sketcher <name>", "somebody sketching, person or agent (repeatable)", (one: string, all: string[]) => [...all, one], [] as string[])
  .option("--cut <which>", "four days | one day | one hour")
  .option("--canvas <canvas>")
  .action(
    run(
      async (
        opts: { goal?: string; question: string[]; decider?: string; sketcher: string[]; cut?: string; canvas?: string },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        if (opts.canvas) ctx.canvasRef = opts.canvas;
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const card = briefCard({
          ...(opts.goal ? { goal: opts.goal } : {}),
          ...(opts.question.length > 0 ? { questions: opts.question } : {}),
          ...(opts.decider ? { decider: opts.decider } : {}),
          ...(opts.sketcher.length > 0 ? { sketchers: opts.sketcher } : {}),
          ...(opts.cut ? { cut: opts.cut } : {}),
        });
        const upload = await ctx.client.uploadBlob(p.id, Buffer.from(card, "utf8"), TEXT_MIME, TEXT_FILENAME);
        const version = {
          id: newVersionId(),
          blobHash: upload.blobHash,
          mimeType: TEXT_MIME,
          filename: TEXT_FILENAME,
          size: upload.size,
        };
        const existing = briefItem(snapshot.canvas);
        if (existing) {
          await sendOp(ctx, p.id, { type: "item.addVersion", itemId: existing.id, version });
          if (ctx.json) return printJson({ itemId: existing.id, version: existing.versions.length + 1 });
          return console.log(`the brief has a new version (${existing.versions.length + 1}) — S fans the history`);
        }
        // A new brief lands on the Brief sheet when the board is laid, and
        // wherever `text` would put it otherwise — a brief without a board
        // is still a brief.
        const sheet = boardAreaFor(snapshot.canvas, "brief");
        const size = { width: 900, height: 600 };
        // Sheet placement is chosen: placementFor preserves the clear spot
        // inside a legacy sheet and carries an explicit parent for a group.
        const placement = placementFor(snapshot, sheet ? { in: sheet.id } : {}, size);
        const itemId = newItemId();
        const accepted = await sendOp(ctx, p.id, {
          type: "item.add",
          itemId,
          version,
          width: size.width,
          height: size.height,
          placement,
          title: "Brief",
          properties: { ...TEXT_PROPERTIES, [BRIEF_PROP]: "1" },
        });
        if (ctx.json) return printJson({ itemId, version: 1, placement: accepted.envelope.op.type === "group.change" ? insertedItemBox(accepted.envelope.op, itemId) : placement });
        console.log(`the brief is on the board${sheet ? "" : " (no Brief sheet — laid where text goes)"} — react ✅ on it when it is right`);
      },
    ),
  );

/**
 * **The desk** (sprint phase 3): a private canvas for one sketcher. Born
 * knowing its sprint (`sprintOf`), its link grant turned off at birth so the
 * address alone admits nobody, and one single-use pass minted for the one
 * browser that should get in. The facilitator hands the address to that
 * sketcher and nobody else; the daemon refuses the rest at the door.
 */
sprintCmd
  .command("desk <name...>")
  .description("A private canvas for one sketcher — link off, one pass in; hand them the address it prints")
  .option("--canvas <canvas>", "the sprint canvas this desk belongs to")
  .action(
    run(async (words: string[], opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const sprint = await resolveCanvas(ctx);
      const name = words.join(" ").trim();
      if (!name) throw new Error("whose desk? — `isocan sprint desk Theo`");
      const canvasId = newCanvasId();
      const writeCtx = await ownerCtx(ctx);
      await sendOp(writeCtx, null, {
        type: "project.create",
        canvasId,
        title: deskTitle(name),
        description: `${name}'s desk for "${sprint.title}" — sketch here; Hand in puts it on the sprint's wall`,
        properties: { [DESK_OF_PROP]: sprint.id },
      });
      // The link grant every canvas is born with is the one thing that would
      // let anybody with the address in. Off, before the address exists.
      const link = (await ctx.client.grants(canvasId)).grants.find((g) => g.subject === LINK);
      if (link) await writeCtx.client.revokeGrant(canvasId, link.id, writeCtx.actor.id);
      // One pass, one browser, once. Admit-only: the sketcher names
      // themselves at the door, the way anyone entering a canvas does.
      const origin = (await ctx.homeOf(canvasId)) ?? ctx.client.base;
      const { token } = await ctx.client.mintPass(canvasId);
      const address = canvasUrlWithPass(origin, canvasId, token);
      if (ctx.json) return printJson({ canvasId, title: deskTitle(name), sprintOf: sprint.id, address });
      console.log(`${deskTitle(name)} (${canvasId}) — the link is off. Hand ${name} this address and nobody else; it admits one browser, once:`);
      console.log(`  ${address}`);
      console.log(`their Hand in lands on "${sprint.title}"; \`isocan sprint desk ${name}\` again mints a fresh pass if this one lapses`);
    }),
  );

sprintCmd
  .command("end [note...]")
  .description("The sprint is over — no phase, no clock")
  .option("--canvas <canvas>")
  .action(
    run(async (note: string[], opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      if (!sprintState(snapshot.canvas)) throw new Error("no sprint is running here");
      const words = note.join(" ").trim();
      const posted = await sayInChat(ctx, p.id, snapshot, `/sprint ${SPRINT_END}${words ? ` ${words}` : ""}`);
      if (ctx.json) return printJson(posted);
      console.log("the sprint is over — said in the Chat");
    }),
  );

sprintCmd
  .command("handin <items...>")
  .description("Mark items as handed in for the current phase (a property; undo takes it back)")
  .option("--phase <phase>", "a phase other than the running one")
  .option("--canvas <canvas>")
  .action(
    run(async (refs: string[], opts: { phase?: string; canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const state = sprintState(snapshot.canvas);
      const phase = opts.phase ? phaseSpec(opts.phase)?.name : state?.phase.name;
      if (!phase) {
        throw new Error(
          opts.phase
            ? `"${opts.phase}" is not a phase`
            : "no sprint is running — hand in to a phase by name with --phase <phase>",
        );
      }
      for (const ref of refs) {
        const item = resolveItem(snapshot, ref);
        if (handedInFor(item) === phase) {
          console.log(`"${item.title}" is already in for ${phase}`);
          continue;
        }
        const destination = boardAreaFor(snapshot.canvas, phaseSpec(phase)!.area);
        await sendOp(ctx, p.id, { type: "item.update", itemId: item.id, patch: handInPatch(phase), ...(snapshot.project.groupMode === "groups" && destination ? { containerId: destination.id, groupPlacement: "auto" as const } : {}) });
        console.log(`"${item.title}" handed in for ${phase}`);
      }
    }),
  );

sprintCmd
  .command("tally [mark]")
  .description("Who wore the vote's mark on each sketch — human dots and agent dots, apart")
  .option("--canvas <canvas>")
  .action(
    run(async (mark: string | undefined, opts: { canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.canvas) ctx.canvasRef = opts.canvas;
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const state = sprintState(snapshot.canvas);
      const emoji = mark ?? state?.phase.mark ?? null;
      if (!emoji) throw new Error("which mark? the running phase is not a vote — `isocan sprint tally 🔴`");
      const sessions = await ctx.client.listSessions(p.id).catch(() => [] as PresenceSession[]);
      const agents = agentActorIds(sessions, snapshot.canvas);
      const wall = state ? wallFor(snapshot.canvas, state) : Object.values(snapshot.canvas.items);
      const rows = tally(wall, emoji, agents);
      if (ctx.json) {
        return printJson(rows.map((r) => ({ id: r.item.id, title: r.item.title, humans: r.humans, agents: r.agents, actorIds: r.actorIds })));
      }
      if (rows.length === 0) return console.log(`nobody has worn ${emoji} yet`);
      const names = new Map<string, string>();
      for (const s of sessions) names.set(s.actor.id, s.label ?? s.actor.name);
      printTable(
        rows.map((r) => ({
          sketch: r.item.title,
          humans: String(r.humans),
          agents: String(r.agents),
          who: r.actorIds.map((id) => names.get(id) ?? id).join(", "),
        })),
      );
    }),
  );

// ---------- the design system ----------

/**
 * **Which design system a `--in <area>` means** (scoped design systems, 11 Sep
 * 2026): the area, as the place core asks about — `designSystem(canvas, { at
 * })` returns the area's own, else the canvas's. With no `--in`, no place: the
 * canvas's own, exactly as before. An area nobody has is said, not guessed.
 */
function designScope(snapshot: CanvasSnapshotResponse, ref: string | undefined): { at?: Item } {
  if (ref === undefined) return {};
  const area = snapshot.project.groupMode === "groups" ? resolveCanvasGroupRef(snapshot.canvas, ref, true) : findArea(snapshot.canvas, ref);
  if (!area) {
    throw new Error(`no area called "${ref}" here — \`isocan area ls\` lists them`);
  }
  return { at: area };
}

/**
 * The design system that belongs to exactly this level — the area's own with
 * `--in`, the canvas's own without — which is what `set` and `import` version.
 * Not the governing one: writing a lane's system must never add a version to
 * the canvas's because the lane had none yet.
 */
function ownDesignSystem(snapshot: CanvasSnapshotResponse, ref: string | undefined): Item | null {
  // Core's, so `design use` and the web's item menu version the same system
  // `design set` does — the one at exactly this level.
  return ownDesignSystemAt(snapshot.canvas, ref === undefined ? null : designScope(snapshot, ref).at!.id);
}

/**
 * **Say what a system governs once it is written** — the note a move already
 * prints (`designScopeNotes`), for `design set`, `import` and `use`. Read after
 * the op lands, so the sentence is about the canvas as it now is. Advice, never
 * a failure: the write already happened.
 */
async function noteDesignGoverns(ctx: Ctx, canvasId: string, itemId: string, released?: { scopeId: string | null }): Promise<void> {
  try {
    const canvas = (await ctx.client.snapshot(canvasId)).canvas;
    const lines = released ? designReleasedNotes(canvas, itemId, released.scopeId) : designGovernsNotes(canvas, itemId);
    for (const line of lines) console.error(`note: ${line}`);
  } catch {
    // The note is about a write that already landed; never a failure of it.
  }
}

const style = program
  .command("design")
  // What this was called for an afternoon. Muscle memory is cheap to keep and
  // expensive to break; the NAME is `design`, and the docs only say that.
  .alias("style")
  .description("This canvas's design system — a DESIGN.md, tokens and all")
  .addHelpText(
    "after",
    `
The design system is an ITEM on the canvas, not a file in a repo: it sits
beside the designs it governs, both surfaces can read it, and it versions like
everything else. Read it before you build a screen, and cite it when you do.

The format is DESIGN.md (github.com/google-labs-code/design.md): typed design
tokens in the front matter, the reasoning in the sections.

  isocan design                  # print it
  isocan design --css            # custom properties, ready to paste
  isocan design --tokens         # W3C design tokens, for anything downstream
  isocan design check            # references, colours, contrast, sections
  isocan design set DESIGN.md    # write it (a new version if one exists)

None yet? \`/design-system\` in a composer asks an agent to derive one from the
screens already on the canvas — what they ALREADY do, rather than a system
somebody invented and imposed.`,
  );

registerQuestionnaires(style, ctxOf);
registerDesignRequests(style, ctxOf);
registerDesignDecisions(style, ctxOf);
registerDesignReviews(style, ctxOf);
registerDesignCraft(style, ctxOf);
registerDesignSystems(style, ctxOf);

/**
 * **The brief, as a card** (proactive-agent phase 5): the design request's
 * brief as six lines, said ones solid and inferred ones pencil, with Right,
 * Wrong and a new value through `design brief --update`, and the re-read an
 * edit asks of the lead. Registered under `design` beside `brief`; the body
 * lives in `brief-card.ts`, loaded on this verb only.
 */
style
  .command("card [request]")
  .description("The brief as a card: Making, For, Should feel, Never, Constraints, Right now — said lines solid, inferred ones pencil; Right / Wrong / a new value, and the re-read after an edit")
  .option("--right <line>", "an inferred line is right: it becomes the person's word")
  .option("--wrong <line>", "an inferred line is wrong: it goes, and --value is the right one")
  .option("--set <line>", "the person's own words for a line, with --value")
  .option("--value <text>", "with --set or --wrong: what the line should say")
  .option("--reread", "the lead's answer to a re-read: --matters <screen>… and ONE --question")
  .option("--matters <screen>", "with --reread: a screen that matters more now (repeatable)", collectList)
  .option("--question <text>", "with --reread: the one clarifying question for the person")
  .option("--canvas <canvas>")
  .action(
    run(async (request: string | undefined, opts: import("./brief-card.ts").BriefCardOpts, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { designCard } = await import("./brief-card.ts");
      await designCard(ctx, goodnightDeps(), request, opts);
    }),
  );

/**
 * **Saying no, and where that decision lives.**
 *
 * The gate on `isocan add` refuses a screen past `DESIGN_SYSTEM_LIMIT`, and a
 * gate with no way past it is a gate people route around. The route this does
 * NOT offer is a flag: `--no-design-system` on the add would leave no trace,
 * would have to be passed every time, and would tell the next person nothing
 * about why this canvas is the way it is.
 *
 * So the answer is a canvas property, which versions, which both surfaces can
 * read, and which makes "we decided against one" a fact about the canvas
 * rather than a habit of whoever is typing. Some canvases should take it — a
 * canvas of historical pages each reproducing a different era has screens that
 * are SUPPOSED to disagree, and a system derived from them is a system made of
 * averages.
 */
/**
 * **The audit that has never run, as a number instead of a document.**
 *
 * `/design-audit` is a good command and, measured across six live canvases on
 * 8 Sep 2026, has produced exactly zero documents. A step somebody has to
 * remember to type is a step that does not happen — which is the same finding
 * as the note above it, and takes the same fix: give it a number, so it can be
 * watched instead of remembered.
 *
 * This is deliberately the SMALL half of that command. It does not grade
 * hierarchy, rhythm or whether the copy says anything; those need a reader and
 * `/design-audit` still exists for them. It answers the one question that is
 * arithmetic — which values a screen used that the system never named — and it
 * is the question `designsystem.ts` opens with: six type scales and four blues.
 *
 * `--json` is what a standing agent or a future persona reads. The human form
 * leads with the screens that are worst, because a list nobody can act on in
 * order is a list nobody acts on.
 */
style
  .command("audit")
  .description("Parsed screen styling, source locations, repairs and coverage")
  .option("--item <item>", "audit this HTML item only")
  .option("--in <area>", "audit screens in this group or legacy area")
  .option("--file <file>", "audit local HTML bytes without saving them")
  .option("--design <file>", "use a local DESIGN.md with --file; no canvas connection")
  .option("--fail", "exit 2 for findings, unavailable/incomplete or empty coverage (read/command errors exit 1)")
  .action(
    run(async (opts: { item?: string; in?: string; file?: string; design?: string; fail?: boolean }, cmd: Command) => {
      if (opts.item && opts.in) throw new Error("Choose --item or --in for the governing source location.");
      if (opts.design && (!opts.file || opts.item || opts.in)) throw new Error("--design requires --file and cannot also select canvas context.");
      let report: CanvasDesignAudit | SourceDesignAudit;
      if (opts.file && opts.design) {
        const [text, designText] = await Promise.all([fs.readFile(opts.file, "utf8"), fs.readFile(opts.design, "utf8")]);
        report = await auditDesignSource(text, designText, { label: opts.file, designLabel: opts.design });
      } else {
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const item = opts.item ? resolveItem(snapshot, opts.item) : null;
        const scope = designScope(snapshot, opts.in);
        const within = scope.at && "id" in scope.at ? scope.at : null;
        if (opts.file) report = await readDesignSourceAudit(designAuditPort(ctx), {
          canvasId: p.id, canvas: snapshot.canvas, home: await contextHome(ctx, p.id), text: await fs.readFile(opts.file, "utf8"), label: opts.file,
          ...(item || within ? { atId: (item ?? within)!.id } : {}),
        });
        else report = await readDesignAudit(ctx, p.id, { ...(item ? { itemIds: [item.id] } : {}), ...(within ? { scopeId: within.id } : {}) }, snapshot);
      }
      if (cmd.optsWithGlobals().json) printJson(report); else printDesignAudit(report);
      if (opts.fail && designAuditFails(report)) process.exitCode = 2;
    }),
  );

style
  .command("repair <item> <file>")
  .description("Save an authored HTML repair against captured screen and design versions")
  .option("--from-audit <file>", "JSON captured by design audit --item <item> --json, including original metadata/scope")
  .option("--review <id>", "exact review run with a reserved repair attempt")
  .option("--request <id>", "admitted request for --review")
  .option("--retry", "retry this actor's immutable saved repair, preserving bytes and IDs")
  .action(
    run(async (ref: string, file: string, opts: { fromAudit?: string; review?: string; request?: string; retry?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const itemId = opts.retry && ref.startsWith("itm_") ? ref : resolveItem(snapshot, ref).id;
      const result = await runDesignRepair(ctx, new CanvasHandle(ctx, p), itemId, file, opts);
      if (ctx.json) printJson(result);
      else if (result.status === "accepted") {
        console.log(`saved repair of ${itemId}; ${result.opId ? `operation ${result.opId}` : "operation identity unavailable"}; one undo restores the prior version`);
        if ("consistency" in result && result.consistency) console.log(`Current consistency: ${result.consistency.status}. ${result.consistency.reasons.join(" ")}`);
      } else if (result.status === "pending") console.error(`repair is unconfirmed: ${result.reason}. Retry the immutable saved intent with --retry.`);
      else console.error(`repair refused: ${result.reason}`);
      if (result.status === "refused") process.exitCode = 1;
      if (result.status === "pending") process.exitCode = 3;
    }),
  );

style
  .command("skip")
  .description("This canvas does not want a design system — on the record, not as a flag")
  .option("--undo", "take it back: the note and the gate return")
  .action(
    run(async (opts: { undo?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p } = await canvasAndSnapshot(ctx);
      const already = designSkipped(p);
      if (opts.undo && !already) throw new Error(`${p.title} has not skipped a design system`);
      if (!opts.undo && already) return console.log(`${p.title} already has no design system, deliberately`);
      await sendOp(ctx, p.id, {
        type: "project.update",
        patch: opts.undo ? designUnskipPatch() : designSkipPatch(),
      });
      if (ctx.json) return printJson({ canvasId: p.id, skipped: !opts.undo });
      console.log(
        opts.undo
          ? `${p.title} wants a design system again — \`/design-system\` derives one from the screens here`
          : `${p.title} will not be asked for a design system again — \`isocan design skip --undo\` takes it back`,
      );
    }),
  );

style
  .command("show", { isDefault: true })
  .description("Print the design system (--css or --tokens for the machine-readable halves)")
  .option("--css", "custom properties, ready to paste into the screen you are building")
  .option("--tokens", "W3C design tokens (designtokens.org) — Figma, Style Dictionary, Tailwind")
  .option("--in <area>", "the design system that governs this area — its own, else the canvas's")
  .action(
    run(async (opts: { css?: boolean; tokens?: boolean; in?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const scope = designScope(snapshot, opts.in);
      const { governing } = await readDesignSystem(designSystemPort(ctx), { canvasId: p.id, ...(scope.at ? { target: { kind: "item", itemId: scope.at.id } } : {}) });
      if (governing.status !== "available") throw new Error(governing.reason);
      const text = governing.text, doc = governing.document;

      // The machine-readable halves. A design system nobody can export stops
      // at the edge of this canvas.
      if ((opts.css || opts.tokens) && doc.problems.length) throw new Error(`Cannot convert this design document without losing unsupported content: ${doc.problems.join("; ")}`);
      if (opts.css) return console.log(toCss(doc.tokens));
      if (opts.tokens) return printJson(toDtcg(doc.tokens));
      if (ctx.json) {
        return printJson({ itemId: governing.artifact.itemId, title: governing.title, versions: governing.versions, tokens: doc.tokens, sections: doc.sections.map(section => section.title), body: text, governing });
      }
      console.error(`${governing.title} (${governing.artifact.itemId}, v${governing.versions}) · ${governing.selection.reason}${governing.exempt ? " · requirement exempt; incumbent retained" : ""}`);
      console.log(text);
    }),
  );

style
  .command("check")
  .description("Is the design system usable — references, colours, contrast, sections")
  .option("--in <area>", "check the one that governs this area")
  .option("--provenance", "with --json, include the exact governing identity and selection beside findings")
  .action(
    run(async (opts: { in?: string; provenance?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const scope = designScope(snapshot, opts.in);
      const { governing } = await readDesignSystem(designSystemPort(ctx), { canvasId: p.id, ...(scope.at ? { target: { kind: "item", itemId: scope.at.id } } : {}) });
      if (governing.status !== "available") throw new Error(governing.reason);
      const boardRead = moodBoardRead(snapshot.canvas, snapshot.project.groupMode ?? "legacy");
      const isocanExt = governing.document.tokens.isocan;
      const hasSources =
        isocanExt !== null &&
        typeof isocanExt === "object" &&
        !Array.isArray(isocanExt) &&
        "sources" in isocanExt;
      const findings = bySeverity(
        checkDesign(
          governing.document,
          boardRead.boardId || hasSources
            ? { boardTileIds: new Set(boardRead.tiles.map((t) => t.itemId)) }
            : undefined,
        ),
      );
      if (ctx.json) return printJson(opts.provenance ? { findings, governing } : findings);
      console.error(`${governing.title} · ${governing.selection.reason}${governing.exempt ? " · requirement exempt; incumbent retained" : ""}`);
      if (findings.length === 0) return console.error(`${governing.title}: nothing to fix`);
      printTable(
        findings.map((f) => ({
          "": f.severity === "error" ? "✗" : f.severity === "warning" ? "!" : "·",
          where: f.where,
          what: truncate(f.what, 52),
          fix: truncate(f.fix ?? "—", 44),
        })),
      );
      // An error is something WRONG, not something that could be better — so
      // only errors fail a script that runs this.
      if (findings.some((f) => f.severity === "error")) process.exitCode = 1;
    }),
  );

style
  .command("set")
  .description("Write the design system (a new version when one already exists)")
  .argument("<file>", "markdown or CSS describing the system")
  .option("--title <title>", "name for the item", "DESIGN.md")
  .option("--in <area>", "the design system of this area only — scoped by where it sits")
  .action(
    run(async (file: string, opts: { title: string; in?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
      const data = await fs.readFile(file);
      const filename = path.basename(file);
      const mimeType = mimeFor(filename);
      const upload = await ctx.client.uploadBlob(p.id, data, mimeType, filename);
      const version = {
        id: newVersionId(),
        blobHash: upload.blobHash,
        mimeType,
        filename,
        size: upload.size,
      };
      const existing = ownDesignSystem(snapshot, opts.in);
      if (existing) {
        // A version, never a replacement: the style you are moving away from
        // is the thing you will want to compare against tomorrow.
        await sendOp(ctx, p.id, { type: "item.addVersion", itemId: existing.id, version });
        console.error(`${existing.id} — design system v${existing.versions.length + 1} (V shows the stack)`);
        await noteDesignGoverns(ctx, p.id, existing.id);
        return;
      }
      const itemId = newItemId();
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId,
        version,
        width: 560,
        height: 720,
        placement: placementFor(snapshot, opts.in ? { in: opts.in } : {}),
        title: opts.title,
        properties: designSystemProperties(),
      });
      console.error(`${itemId} — design system for ${opts.in ? `${opts.in} on ` : ""}${p.title} (isocan design)`);
      await noteDesignGoverns(ctx, p.id, itemId);
    }),
  );

/**
 * **Choose a DESIGN.md already on the canvas** — the verb behind the web's
 * item-menu entry, through the same core function, so the two send one op.
 * `design set` takes a file; this takes an item, and governs the scope the
 * item sits in (`core/design-use.ts` says why it is a version of that scope's
 * system when there is one, and the property otherwise). `--off` is the
 * reverse. One op either way, so `isocan undo` takes it back.
 */
style
  .command("use")
  .description("Make a DESIGN.md on the canvas the design system of where it sits (--off to stop)")
  .argument("<item>", "a markdown item — its id, title or #ref")
  .option("--off", "stop it governing: the item and its words stay")
  .action(
    run(async (ref: string, opts: { off?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const item = resolveItem(snapshot, ref);
      const use = opts.off ? designUnuse(snapshot.canvas, item) : designUse(snapshot.canvas, item);
      await sendOp(ctx, p.id, use.op);
      if (ctx.json) printJson({ itemId: item.id, op: use.op.type, governing: opts.off ? null : (use.into ?? item).id, scopeId: use.scope?.id ?? null });
      else if (use.into) console.error(`${use.into.id} — design system v${use.into.versions.length + 1}, from “${item.title}” (V shows the stack)`);
      else console.error(`${item.id} — ${opts.off ? "no longer a design system" : "design system"}`);
      await noteDesignGoverns(ctx, p.id, opts.off ? item.id : (use.into ?? item).id, opts.off ? { scopeId: use.scope?.id ?? null } : undefined);
    }),
  );

style
  .command("import")
  .description("Land somebody else's theme as this canvas's design system")
  .argument("<file>", "a stylesheet of custom properties, or a W3C token JSON")
  .option("--dry-run", "read it and report, without writing anything")
  .option("--title <title>", "name for the item", "DESIGN.md")
  .option("--in <area>", "the design system of this area only")
  .action(
    run(async (file: string, opts: { dryRun?: boolean; title: string; in?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const text = await fs.readFile(file, "utf8");
      const { tokens, problems, notes, format } = importDesign(text, path.basename(file));
      const counts = {
        colors: Object.keys(tokens.colors ?? {}).length,
        typography: Object.keys(tokens.typography ?? {}).length,
        rounded: Object.keys(tokens.rounded ?? {}).length,
        spacing: Object.keys(tokens.spacing ?? {}).length,
      };
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      if (total === 0) {
        // Nothing read is a failure, not an empty success — writing an empty
        // design system over a real one would be the worst outcome here.
        throw new Error(
          `nothing to import from ${path.basename(file)}${problems.length ? ` — ${problems[0]}` : ""}`,
        );
      }
      const body = importedBody(path.basename(file), tokens);
      const markdown = serializeDesign(tokens, body);

      // Problems go to STDERR whichever mode this is in: they qualify the
      // result, and an agent reading `--json` off stdout needs the caveat as
      // much as a person reading the summary does.
      for (const problem of problems) console.error(`note: ${problem}`);
      for (const note of notes) console.error(`note: ${note}`);

      if (opts.dryRun) {
        if (ctx.json) return printJson({ format, counts, problems, notes, markdown });
        console.log(markdown);
        console.error(
          `${format}: ${counts.colors} colours, ${counts.typography} type roles, ${counts.rounded} radii, ${counts.spacing} spacings — nothing written`,
        );
        return;
      }

      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
      const filename = "DESIGN.md";
      const upload = await ctx.client.uploadBlob(
        p.id,
        Buffer.from(markdown, "utf8"),
        "text/markdown",
        filename,
      );
      const version = {
        id: newVersionId(),
        blobHash: upload.blobHash,
        mimeType: "text/markdown",
        filename,
        size: upload.size,
      };
      const existing = ownDesignSystem(snapshot, opts.in);
      if (existing) {
        // A version, never a replacement — the same rule `design set` holds
        // to, and it matters more here: an import is exactly the moment
        // somebody discovers they wanted the old one back.
        await sendOp(ctx, p.id, { type: "item.addVersion", itemId: existing.id, version });
        await noteDesignGoverns(ctx, p.id, existing.id);
        if (ctx.json) return printJson({ itemId: existing.id, format, counts, problems, notes });
        console.error(
          `${existing.id} — design system v${existing.versions.length + 1} from ${path.basename(file)}`,
        );
        return;
      }
      const itemId = newItemId();
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId,
        version,
        width: 560,
        height: 720,
        placement: placementFor(snapshot, opts.in ? { in: opts.in } : {}),
        title: opts.title,
        properties: designSystemProperties(),
      });
      await noteDesignGoverns(ctx, p.id, itemId);
      if (ctx.json) return printJson({ itemId, format, counts, problems, notes });
      console.error(`${itemId} — design system for ${p.title}, imported from ${path.basename(file)}`);
    }),
  );

// ---------- tools: extending the canvas from inside it ----------

/**
 * **Stage 1 of `docs/projects/extensions/design.md`, on the surface an agent
 * has.** A tool is an item with `role=tool` whose bytes are a small JSON
 * manifest, so every verb here could have been typed as `isocan add
 * rail.json --prop role=tool` — which is the point. These exist because the
 * manifest has rules, and a refusal at the moment you write the file is worth
 * more than a button that does nothing when pressed.
 */
const tool = program
  .command("tool")
  .description("Tools this canvas puts in the rail")
  .addHelpText(
    "after",
    `
A tool is a BUTTON plus the ask it makes, and the ask is a slash command that
already exists — "an extension may only ask for what a person could ask for".
It is an ordinary item, so it versions, undoes, comments, trashes and travels
with the canvas: open somebody's canvas and their tool is on the rail, because
the tool is ON the canvas. Nothing was installed.

  { "kind": "tool", "label": "Tidy", "icon": "broom", "does": "/format" }

isocan draws it — its own component, its own tokens, its own focus ring, and
an icon from the set isocan ships. A tool cannot be off-brand, cannot be
inaccessible, and cannot do anything the vocabulary does not permit.`,
  );

tool
  .command("ls", { isDefault: true })
  .alias("list")
  .description("Every tool on this canvas, and what each may do")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const commands = withModuleCommands(await ctx.client.commands());
      type Row = { itemId: string; title: string; label?: string; icon?: string; does?: string; can?: string[]; problem?: string };
      const rows: Row[] = [];
      for (const item of toolExtensionItems(snapshot.canvas)) {
        const version = item.versions.find((v) => v.id === item.currentVersionId);
        const text = version ? (await ctx.client.downloadBlob(p.id, version.blobHash)).toString("utf8") : "";
        const { tool: read, problem } = readToolExtension(text, commands);
        rows.push({
          itemId: item.id,
          title: item.title,
          ...(read ? { ...read, can: toolCapabilities(read, commands) } : { problem }),
        });
      }
      if (ctx.json) return printJson(rows);
      if (rows.length === 0) {
        return console.error("no tools on this canvas — isocan tool add <file>");
      }
      for (const row of rows) {
        if (row.problem) {
          // Named, not dropped: a tool the rail cannot show is a thing
          // somebody needs to be told about, in the place they would look.
          console.log(`${row.itemId}  ${row.title} — unavailable: ${row.problem}`);
          continue;
        }
        console.log(`${row.itemId}  ${row.label} (${row.icon}) → ${row.does}`);
        for (const can of row.can ?? []) console.log(`    ${can}`);
      }
    }),
  );

tool
  .command("add")
  .description("Put a tool on this canvas's rail, having read what it may do")
  .argument("<file>", "the manifest: a small JSON file")
  .option("--yes", "add it, having read what it may do")
  .addHelpText(
    "after",
    `
Prints the manifest and everything the tool may do, and adds NOTHING until you
run it again with --yes. The same ceremony \`command add --from\` has, for the
same reason: an extension is code with a seat at the table, and what it may do
gets answered before it lands rather than after.`,
  )
  .action(
    run(async (file: string, opts: { yes?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const text = await fs.readFile(file, "utf8");
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
      const commands = withModuleCommands(await ctx.client.commands());

      // Read BEFORE anything is uploaded: a refused manifest should leave no
      // blob behind, and the reader is the same one the rail uses.
      const { tool: read, problem } = readToolExtension(text, commands);
      if (!read) throw new Error(`not a tool: ${problem}`);
      const can = toolCapabilities(read, commands);

      if (!opts.yes) {
        if (ctx.json) return printJson({ ...read, can, added: false });
        console.error(`${read.label} (${read.icon}) → ${read.does}`);
        for (const line of can) console.error(`  ${line}`);
        console.error(`\nread that? then: isocan tool add ${file} --yes`);
        return;
      }

      const filename = path.basename(file);
      const upload = await ctx.client.uploadBlob(p.id, Buffer.from(text, "utf8"), "application/json", filename);
      const itemId = newItemId();
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId,
        version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: "application/json", filename, size: upload.size },
        width: 240,
        height: 120,
        placement: placementFor(snapshot, {}),
        title: read.label,
        properties: toolProperties(),
      });
      if (ctx.json) return printJson({ itemId, ...read, can, added: true });
      console.error(`${itemId} — ${read.label} is on the rail of ${p.title}`);
    }),
  );

// ---------- panels: the hosted tier, before there is a frame ----------

/**
 * **Phase 3 of `docs/projects/extensions/phases.md`, on the surface an agent
 * has.** A panel is an item with `role=panel` whose bytes are a small JSON
 * manifest, so every verb here could have been typed as `isocan add
 * panel.json --prop role=panel` — which is the point, and the reason removal
 * has no verb of its own. These exist because the manifest has rules, and a
 * refusal that arrives when the file is read beats one that arrives when the
 * panel is already on screen.
 *
 * **Nothing renders yet.** `panel add` is the whole of it in this phase: the
 * manifest is readable, refusable and removable before there is a frame to
 * argue about, and `panel list` says what each one WILL be able to do and
 * that it cannot yet.
 */
const panel = program
  .command("panel")
  .description("Panels this canvas puts in the dock")
  .addHelpText(
    "after",
    `
A panel is a PAGE this canvas carries — a title, a slot, and the bytes to show,
which are an item that is already here. It is an ordinary item, so it versions,
undoes, comments, trashes and travels with the canvas.

  { "kind": "panel", "title": "Acme Review", "side": "left", "src": "review.html" }

\`src\` names an item ON THIS CANVAS, because an extension may not read past the
canvas it is on. Nothing renders a panel in this build: the manifest is read,
refused or kept, and the frame comes later — which is deliberate, because a
refusal is worth more when the file is written than when the panel is up.`,
  );

/** One spelling of how a panel reads back, used by both verbs — the title it
 * wears, the slot it will take, and the item its bytes come from. Two copies
 * of this line is how `panel list` and `panel add` would come to describe the
 * same manifest differently. */
function panelLine(read: PanelExtension): string {
  return `${read.title} (${read.side}) ← ${read.src}`;
}

panel
  .command("ls", { isDefault: true })
  .alias("list")
  .description("Every panel on this canvas, and what each may do")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      type Row = { itemId: string; title: string; actor?: Actor; side?: PanelSide; src?: string; can?: string[]; problem?: string };
      const items = panelExtensionItems(snapshot.canvas);
      if (items.length === 0) {
        if (ctx.json) return printJson([]);
        return console.error("no panels on this canvas — isocan panel add <file>");
      }
      const rows: Row[] = [];
      for (const item of items) {
        const version = item.versions.find((v) => v.id === item.currentVersionId);
        const text = version ? (await ctx.client.downloadBlob(p.id, version.blobHash)).toString("utf8") : "";
        const { panel: read, problem } = readPanelExtension(text, snapshot.canvas);
        if (!read) {
          // Named, not dropped — the design's own open question, *what happens
          // to a canvas whose extension is gone*: a panel whose page was
          // removed is a thing somebody needs to be told about, in the place
          // they would look for it.
          rows.push({ itemId: item.id, title: item.title, problem });
          if (!ctx.json) console.log(`${item.id}  ${item.title} — unavailable: ${problem}`);
          continue;
        }
        const can = panelCapabilities(read);
        const actor = panelActor(item.id, read.title);
        rows.push({ itemId: item.id, title: read.title, actor, side: read.side, src: read.src, can });
        if (!ctx.json) {
          console.log(`${item.id}  ${panelLine(read)}`);
          for (const line of can) console.log(`    ${line}`);
        }
      }
      if (ctx.json) printJson(rows);
    }),
  );

panel
  .command("add")
  .description("Put a panel on this canvas's dock, having read what it may do")
  .argument("<file>", "the manifest: a small JSON file")
  .option("--yes", "add it, having read what it may do")
  .addHelpText(
    "after",
    `
Prints the manifest and everything the panel may do, and adds NOTHING until you
run it again with --yes. The same ceremony \`tool add\` and \`command add --from\`
have, for the same reason: an extension is code with a seat at the table, and
what it may do gets answered before it lands rather than after.

It is an item, so \`isocan rm <item>\` takes one out of the dock again.`,
  )
  .action(
    run(async (file: string, opts: { yes?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const text = await fs.readFile(file, "utf8");
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });

      // Read BEFORE anything is uploaded: a refused manifest leaves no blob
      // behind, and the reader is the one the app uses, so a manifest the
      // terminal refuses is one the dock refuses for the same reason.
      const { panel: read, problem } = readPanelExtension(text, snapshot.canvas);
      if (!read) throw new Error(`not a panel: ${problem}`);
      const can = panelCapabilities(read);

      if (!opts.yes) {
        if (ctx.json) return printJson({ ...read, can, added: false });
        console.error(panelLine(read));
        for (const line of can) console.error(`  ${line}`);
        console.error(`\nread that? then: isocan panel add ${file} --yes`);
        return;
      }

      const filename = path.basename(file);
      const upload = await ctx.client.uploadBlob(p.id, Buffer.from(text, "utf8"), "application/json", filename);
      const itemId = newItemId();
      await sendOp(ctx, p.id, {
        type: "item.add",
        itemId,
        version: { id: newVersionId(), blobHash: upload.blobHash, mimeType: "application/json", filename, size: upload.size },
        width: 240,
        height: 120,
        placement: placementFor(snapshot, {}),
        title: read.title,
        properties: panelProperties(),
      });
      const enrolled = await ctx.client.panelActor(p.id, itemId);
      if (ctx.json) return printJson({ itemId, ...read, actor: enrolled.actor, grantId: enrolled.grant.id, can, added: true });
      console.error(`${itemId} — ${read.title} (${enrolled.actor.id}) is a panel on ${p.title}`);
    }),
  );

// ---------- slash commands ----------

const command = program
  .command("command")
  .description("Slash commands: the work a message can ask for")
  .addHelpText(
    "after",
    `
A slash command is a message, not a button. "/format tighten the rows" posted
as a comment is a request an AGENT carries out — which is why the same request
can be typed into the web app's composer or sent from here with
\`isocan comment add\`, and why undo, history, and old clients keep working:
it is text in a comment.

A command's body is its skill: the instructions you follow when you see one.
When a comment starts with /name, run \`isocan command show <name>\` and do
what it says.

isocan ships some; this home can add its own (or shadow a built-in) —
\`isocan command add tidy ./tidy.md\`, which writes ~/.isocan/commands/tidy.md.
Removing your own gives the built-in back.`,
  );

command
  .command("ls", { isDefault: true })
  .alias("list")
  .description("Every command available here")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const commands = withModuleCommands(await ctx.client.commands());
      if (ctx.json) return printJson(commands);
      printTable(
        commands.map((c) => ({
          command: `/${c.name}`,
          usage: c.usage || "—",
          does: truncate(c.description, 48),
          from: c.source,
        })),
      );
    }),
  );

command
  .command("show")
  .description("What a command tells an agent to do — the whole body")
  .argument("<name>", "command name, with or without the slash")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const wanted = name.replace(/^\//, "").toLowerCase();
      const found = findCommand(withModuleCommands(await ctx.client.commands()), wanted);
      if (!found) throw new Error(`no command called /${wanted} (isocan command list)`);
      if (ctx.json) return printJson(found);
      // The body alone on stdout, so it can be piped into something that
      // follows it. Everything else goes to stderr.
      console.error(`/${found.name} ${found.usage} — ${found.description} (${found.source})`);
      console.log(found.body);
    }),
  );

command
  .command("add")
  .description("Write a command for this home (shadows a built-in of the same name)")
  .argument("[name]", "command name: lowercase letters, digits, dashes")
  .argument("[file]", "markdown file; omit to read stdin")
  .option("--from <ref>", "a published skill: owner/repo/path/SKILL.md, or an https URL")
  .option("--yes", "with --from: install it, having read what it says")
  .option("--description <text>", "one line for the menu (when the file has no frontmatter)")
  .option("--usage <text>", "how the arguments read, e.g. '[note]'")
  .addHelpText(
    "after",
    `
--from fetches a published skill and PRINTS IT, and installs nothing until you
run it again with --yes. That gate is deliberate: a command's body is read as
instructions by every future agent on this canvas, so "what does it say" and
"where did it come from" get answered before it lands, not after.

  isocan command add --from mattpocock/skills/skills/productivity/grilling/SKILL.md
  isocan command add --from <same> --yes`,
  )
  .action(
    run(async (name: string | undefined, file: string | undefined, opts: { from?: string; yes?: boolean; description?: string; usage?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);

      if (opts.from) {
        const source = publishedSkill(opts.from);
        if (!source) {
          throw new Error(
            `cannot tell where "${opts.from}" comes from — use owner/repo/path/SKILL.md or an https URL`,
          );
        }
        const res = await fetch(source.url);
        if (!res.ok) throw new Error(`${source.url} — HTTP ${res.status}`);
        const text = await res.text();
        const asName = (name ?? skillNameFrom(opts.from) ?? "").replace(/^\//, "").toLowerCase();
        if (!COMMAND_NAME.test(asName)) {
          throw new Error(`could not name this skill from its path — pass one: isocan command add <name> --from …`);
        }
        const parsed = parseCommandFile(asName, text);
        if (!parsed) throw new Error(`${source.url} has no instructions in it`);
        if (!opts.yes) {
          // Show the whole thing. A skill you have not read is a stranger you
          // have given a seat at your canvas.
          console.error(`/${asName} — from ${source.label}\n${source.url}\n`);
          console.log(text);
          console.error(
            `\nread that? then: isocan command add ${asName} --from ${opts.from} --yes`,
          );
          return;
        }
        await ctx.client.saveCommand(asName, text);
        console.error(`/${asName} installed from ${source.label} (isocan command rm ${asName})`);
        return;
      }

      if (!name) throw new Error("pass a name, or --from <ref> to fetch a published skill");
      const wanted = name.replace(/^\//, "").toLowerCase();
      if (!COMMAND_NAME.test(wanted)) {
        throw new Error(`not a command name: ${wanted} (lowercase letters, digits, dashes)`);
      }
      const raw = file ? await fs.readFile(file, "utf8") : await readStdin();
      if (raw.trim() === "") throw new Error("a command needs instructions — nothing was given");
      // Frontmatter in the file wins; the flags fill in what it does not say.
      const parsed = parseCommandFile(wanted, raw);
      const text =
        parsed && !opts.description && !opts.usage
          ? raw
          : commandFileText({
              description: opts.description ?? parsed?.description ?? `Run the ${wanted} command`,
              usage: opts.usage ?? parsed?.usage ?? "",
              body: parsed?.body ?? raw,
            });
      await ctx.client.saveCommand(wanted, text);
      console.error(`/${wanted} is available here — try it in the composer, or /${wanted} in a comment`);
    }),
  );

command
  .command("rm")
  .description("Remove one of this home's commands (a shadowed built-in comes back)")
  .argument("<name>", "command name")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const wanted = name.replace(/^\//, "").toLowerCase();
      await ctx.client.deleteCommand(wanted);
      const back = findCommand(withModuleCommands(await ctx.client.commands()), wanted);
      console.error(back ? `/${wanted} is the built-in again` : `/${wanted} is gone`);
    }),
  );

// ---------- modules ----------

/**
 * **Modules added and removed outside core** (`docs/projects/modules/design.md`,
 * phase 3). A module is a directory: `manifest.json`, a web half the daemon
 * serves, a CLI half this program imports, a guide section. `add` PRINTS the
 * manifest — every kind, key and half it declares — and installs nothing
 * until `--yes`, the ceremony `command add --from` already has and for the
 * same reason: this is code that will run as the app, chosen by whoever runs
 * this machine. The engines check refuses with a sentence naming both
 * versions. Nothing here talks to a daemon: the daemon reads the same
 * directory per request, so what `add` lands is served on the next load.
 */
const moduleCmd = program
  .command("module")
  .description("Modules on this machine — kinds, renderers and verbs added outside core, and removed again");

function describeManifest(m: ModuleManifest, dir: string): string {
  const lines = [`${m.name} ${m.version}${m.description ? ` — ${m.description}` : ""}`, `  from ${dir}`];
  lines.push(`  needs module API ${m.engines ?? "*"} (this build is ${MODULE_API_VERSION})`);
  if (m.proposed?.length) {
    lines.push(`  UNSTABLE: uses ${m.proposed.join(", ")} — parts of the API we intend to change`);
  }
  for (const k of m.kinds ?? []) {
    lines.push(`  kind ${k.id}: ${k.mimes.join(", ")}${k.extensions?.length ? ` (.${k.extensions.join(", .")})` : ""} — ${k.label}`);
  }
  if (m.propertyKeys?.length) lines.push(`  property keys: ${m.propertyKeys.join(", ")}`);
  for (const [point, values] of Object.entries(m.contributes ?? {})) {
    lines.push(`  adds ${values.length} to ${point}`);
  }
  if (isDataOnly(m)) {
    // The third trust class (module-gaps §2): a manifest and some files. It
    // runs nothing, and saying so is the most useful line in this print.
    lines.push("  data only — runs nothing: no web half, no cli half");
  } else {
    lines.push(`  web half: ${m.web ? m.web : "none"} · cli half: ${m.cli ? m.cli : "none"} · guide: ${m.guide ? m.guide : "none"}`);
  }
  if (m.assets?.length) {
    const total = m.assets.reduce((n, a) => n + a.size, 0);
    lines.push(`  ${m.assets.length} asset${m.assets.length === 1 ? "" : "s"}, ${total} bytes:`);
    for (const a of m.assets) lines.push(`    ${a.path} (${a.size} bytes)`);
  }
  return lines.join("\n");
}

/**
 * **A module from a git repository** — `github:owner/repo#ref`,
 * `owner/repo#ref`, or any URL git can clone — is a shallow clone into a
 * temporary directory in front of the same code that reads a directory. The
 * built module may sit at the repository's root or in `build/`, which is
 * where `scripts/module-build.mjs` puts it. Nothing is installed from the
 * clone until `--yes`, exactly as from a directory; the print is the same
 * manifest, read from the same file.
 */
const GIT_SPEC = /^(github:|https?:\/\/|git@|ssh:\/\/|file:\/\/|[\w.-]+\/[\w.-]+#)/;

function gitSpecToClone(spec: string): { url: string; ref: string | null } {
  const [head, ref] = spec.split("#") as [string, string | undefined];
  if (head.startsWith("github:")) return { url: `https://github.com/${head.slice("github:".length)}.git`, ref: ref ?? null };
  if (/^[\w.-]+\/[\w.-]+$/.test(head)) return { url: `https://github.com/${head}.git`, ref: ref ?? null };
  return { url: head, ref: ref ?? null };
}

async function fetchModuleSpec(spec: string): Promise<{ dir: string; cleanup: () => Promise<void> }> {
  if (!GIT_SPEC.test(spec)) return { dir: path.resolve(spec), cleanup: async () => {} };
  const { url, ref } = gitSpecToClone(spec);
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-module-"));
  const args = ["clone", "--quiet", "--depth", "1", ...(ref ? ["--branch", ref] : []), url, tmp];
  const cloned = spawnSync("git", args, { encoding: "utf8" });
  if (cloned.status !== 0) {
    await fs.rm(tmp, { recursive: true, force: true });
    throw new Error(`could not clone ${url}${ref ? `#${ref}` : ""}: ${(cloned.stderr || "").trim().split("\n").pop() ?? "git failed"}`);
  }
  const dir = existsSync(path.join(tmp, "manifest.json")) ? tmp : path.join(tmp, "build");
  return { dir, cleanup: () => fs.rm(tmp, { recursive: true, force: true }) };
}

moduleCmd
  .command("add <dir-or-spec>")
  .description("Install a built module from a directory or a git spec (github:owner/repo#ref) — prints what it declares, installs nothing until --yes")
  .option("--yes", "install it, having read what it declares")
  .option("--proposed", "allow a module that uses parts of the API we intend to change")
  .action(
    run(async (dirArg: string, opts: { yes?: boolean; proposed?: boolean }, cmd: Command) => {
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      const fetched = await fetchModuleSpec(dirArg);
      try {
        await addModuleFrom(fetched.dir, dirArg, opts, globals);
      } finally {
        await fetched.cleanup();
      }
    }),
  );

async function addModuleFrom(dir: string, dirArg: string, opts: { yes?: boolean; proposed?: boolean }, globals: { json?: boolean }): Promise<void> {
      const file = path.join(dir, "manifest.json");
      if (!existsSync(file)) throw new Error(`${dir} has no manifest.json — build the module first (scripts/module-build.mjs)`);
      const manifest = JSON.parse(await fs.readFile(file, "utf8")) as ModuleManifest;
      if (typeof manifest.name !== "string" || !/^(@[a-z0-9-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(manifest.name)) {
        throw new Error(`${file} names no module — "name" must be a package name`);
      }
      const engines = enginesSatisfied(manifest.engines);
      if (!engines.ok) throw new Error(`${manifest.name} refused: ${engines.why}`);
      /**
       * **A module using the unstable API says so, and you say yes** (9 Sep
       * 2026) — VS Code's proposed-API bargain, in the shape this can afford.
       *
       * A proposal this build has never heard of is refused by name rather
       * than dropped: a module that asked for something that no longer exists
       * would otherwise load without the thing it needed and fail somewhere
       * far from here.
       */
      const unknown = unknownProposals(manifest.proposed);
      if (unknown.length > 0) {
        throw new Error(
          `${manifest.name} refused: it wants ${unknown.join(", ")}, which this build does not offer — ` +
            `known proposals are ${PROPOSED.join(", ")}`,
        );
      }
      if (manifest.proposed?.length && !opts.proposed) {
        throw new Error(
          `${manifest.name} uses ${manifest.proposed.join(", ")}, which we intend to CHANGE — ` +
            `a module built on it will break. Add it with --proposed if you want it anyway.`,
        );
      }
      for (const half of [manifest.web, manifest.cli, manifest.guide, ...(manifest.assets ?? []).map((a) => a.path)]) {
        if (half && !existsSync(path.join(dir, half))) throw new Error(`${manifest.name} declares ${half} and the file is not there`);
      }
      const tooBig = assetProblems(manifest.assets);
      if (tooBig.length > 0) throw new Error(`${manifest.name} refused: ${tooBig.join("; ")}`);
      const slug = moduleSlug(manifest.name);
      const target = path.join(modulesDir(paths.isocanHome()), slug);
      if (!opts.yes) {
        if (globals.json) return printJson({ manifest, target, installed: false });
        console.log(describeManifest(manifest, dir));
        console.error(`\nread that? then: isocan module add ${dirArg} --yes`);
        return;
      }
      await fs.rm(target, { recursive: true, force: true });
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.cp(dir, target, { recursive: true });
      if (globals.json) return printJson({ manifest, target, installed: true });
      console.error(`${manifest.name} installed at ${target} — loaded on the next isocan command and the next page load (isocan module rm ${slug})`);
}

moduleCmd
  .command("rm <name>")
  .description("Remove a module — its items stay on every canvas, as files")
  .action(
    run(async (name: string, _opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      const slug = moduleSlug(name);
      const target = path.join(modulesDir(paths.isocanHome()), slug);
      if (!existsSync(target)) throw new Error(`no module called ${slug} here — isocan module ls`);
      await fs.rm(target, { recursive: true, force: true });
      if (globals.json) return printJson({ removed: slug });
      console.error(`${slug} removed — its items are files now, wherever they are`);
    }),
  );

moduleCmd
  .command("ls", { isDefault: true })
  .alias("list")
  .description("The modules on this machine: the build's own, the runtime ones, and why any is refused")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals() as { json?: boolean };
      const rows = [
        ...CLI_MODULES.map((m) => ({ name: m.core.name, version: "built in", refused: null as string | null })),
        ...runtimeModules.map((m) => ({ name: m.name, version: m.version, refused: m.refused })),
      ];
      // Contributions a point would not take, and ones to a point nobody
      // declares — said here, where "why is my fighter missing" gets asked.
      const refusedAdds: RefusedContribution[] = refusedContributions();
      if (globals.json) {
        return printJson(
          rows.map((row) => {
            const mine = refusedAdds.filter((r) => r.module === row.name);
            return mine.length ? { ...row, refusedContributions: mine.map(({ point, problems }) => ({ point, problems })) } : row;
          }),
        );
      }
      if (rows.length === 0) return console.log("no modules");
      for (const row of rows) {
        console.log(`${row.name.padEnd(28)} ${row.version.padEnd(10)} ${row.refused ? `refused — ${row.refused}` : "loaded"}`);
      }
      for (const r of refusedAdds) console.log(`  ${r.module} → ${r.point}: ${r.problems.join("; ")}`);
    }),
  );

// ---------- comments ----------

const comment = program
  .command("comment")
  .description("Comment threads on the canvas")
  .addHelpText(
    "after",
    `
A thread starts with one comment — anchored to an item (--item, the pin
follows the item) or freestanding at a canvas spot (--at x,y). Replies grow
the thread; every comment is stamped with its author's identity.

Address someone with @Name (their identity name or presence label; first
names work: "@Dimitri"). Mentions are resolved when the comment is posted
and drive \`isocan wait\`'s notification filter.

Link an item with #Title (its exact title, case-insensitive, or its full
id: "#itm_…"). References are resolved when the comment is posted; in the
web app the chip flies the reader to the item.`,
  );

/** Build the comment payload, resolving @Name mentions against everyone the
 * author can see (canvas actors plus the live presence roster, labels too)
 * and #Title references against the live items. */
async function newComment(
  ctx: Ctx,
  canvasId: string,
  snapshot: CanvasSnapshotResponse,
  body: string,
  options: CommentContextOptions = {},
): Promise<NewComment> {
  // The API's one spelling (`buildComment`), so a mention posted from a
  // script and from this CLI resolve identically (iso-api phase 2).
  const comment = await buildComment(ctx.client, canvasId, snapshot, body, options);
  await noteTurnedAway(ctx, canvasId, snapshot, comment.mentions);
  return comment;
}

/**
 * **Said before it is sent: an agent that will not take your word**
 * (owner-only summons, 11 Sep 2026). A mention of an agent whose answering rc
 * does not listen to you would otherwise be a comment that summons nothing
 * and says nothing — the rc answers it in the thread a moment later, but the
 * person (or agent) typing deserves the sentence here, where they are
 * looking. On stderr, so `--json` stays one document; the comment still
 * posts, because words to a canvas are never refused for being unanswerable.
 *
 * Read against the policies the rcs announced, the same value dispatch
 * applies. A CLI on the owner's own machine is the owner's hands and is never
 * told this — it would be told wrongly.
 */
async function noteTurnedAway(
  ctx: Ctx,
  canvasId: string,
  snapshot: CanvasSnapshotResponse,
  mentions: readonly string[] | undefined,
): Promise<void> {
  const agents = snapshot.canvas.agents ?? {};
  if (!(mentions ?? []).some((id) => agents[id])) return;
  const answering = await ctx.client.rcAnswering(canvasId).catch(() => null);
  const person = await readIdentity(ctx.home).catch(() => null);
  const nameOf = nameResolver(snapshot);
  for (const { actorId, policy, lapsed } of refusedMentions(
    mentions,
    ctx.actor.id,
    answering?.policies,
    snapshot.joined,
  )) {
    if (person && sameActor(snapshot.joined, policy.owner.id, person.id)) continue;
    const name = agents[actorId]?.actor.name ?? nameOf(actorId) ?? actorId;
    console.error(`note: ${turnedAwayLine(name, policy, nameOf, ctx.actor.name, { lapsed })}`);
  }
}

/**
 * **Whose word wakes a standing agent, in the words every surface uses** —
 * `who`, `agent rules` and `rc listen` read it here so the three cannot word
 * one gate three ways.
 *
 * The policy an answering rc ANNOUNCED comes first: it is what will happen.
 * With no rc answering, an agent this machine answers for is read as this
 * machine's rc would read it (its person the owner, its enrolments the
 * hands); anybody else's agent has only its stored gate to show, and
 * `sayDefault` decides whether its absence is spelled out.
 */
/** Who is reading, for "listens only to you" — or nobody yet: a read must
 * not demand a name (`ctx.actor` throws with no identity). */
function viewerIdOf(ctx: Ctx): string | undefined {
  try {
    return ctx.actor.id;
  } catch {
    return undefined;
  }
}

function gateOf(
  record: EnrolledAgent,
  snapshot: CanvasSnapshotResponse,
  policies: Readonly<Record<string, RcPolicy>> | undefined,
  here: { person: Actor | null; rows: readonly RcAgentRow[]; canvasId: string },
  viewerId: string | undefined,
  sayDefault: boolean,
): { policy: RcPolicy | null; words: string | null } {
  const nameOf = nameResolver(snapshot);
  const rules = rulesOf(record.rules);
  const ours = here.rows.some((r) => r.canvasId === here.canvasId && r.actorId === record.actor.id);
  const policy =
    policies?.[record.actor.id] ??
    (ours && here.person
      ? answerPolicy(
          rules,
          { owner: here.person, hands: [here.person.id, ...here.rows.map((r) => r.actorId)] },
          record.writtenBy?.id,
          snapshot.joined,
        )
      : null);
  if (policy) return { policy, words: policyWords(policy, nameOf, viewerId, snapshot.joined) };
  const stored = listenWords(rules, nameOf);
  if (stored) return { policy: null, words: `${stored} (and whoever runs its rc)` };
  const open = (rules.listen ?? []).includes(LISTEN_ANYONE);
  return {
    policy: null,
    words: sayDefault && !open ? "listens only to whoever runs its rc (the default)" : null,
  };
}

/** One projection for browser selections, CLI quotes, and comment resolution. */
async function readCommentDocument(ctx: Ctx, canvasId: string, item: Item) {
  const version = item.versions.find(v => v.id === item.currentVersionId)!;
  const face = visualFaceOf(version);
  if (!["text/markdown", "text/plain"].includes(face.mimeType)) throw new Error("Text comments need a Markdown or plain-text item");
  const { markdownText } = await import("@isocan/core/markdown");
  const flavor = face.mimeType === "text/plain" ? "plain" as const : isTextItem(item) ? "text-node" as const : "document" as const;
  const text = markdownText((await ctx.client.downloadBlob(canvasId, face.blobHash)).toString("utf8"), flavor);
  return { text, versionId: version.id, blobHash: face.blobHash, flavor };
}

async function quotedCommentAnchor(ctx: Ctx, canvasId: string, item: Item, quote: string, occurrence?: string) {
  const doc = await readCommentDocument(ctx, canvasId, item);
  return makeTextAnchor(doc.text, doc, quoteRange(doc.text, quote, occurrence === undefined ? undefined : Number(occurrence)));
}

comment
  .command("add <text>")
  .description("Start a thread — anchored to an item or freestanding at --at")
  .option("--item <item>", "anchor to this item")
  .option("--quote <text>", "anchor to exact rendered text on --item")
  .option("--occurrence <number>", "which matching quote, counted from 1")
  .option("--at <x,y>", "freestanding at world coordinates — or, with --item, a point ON the item as fractions of its size (0.6,0.8) — or, with --item on a motion, one number: the moment in seconds (1.2)")
  .option("--in <group>", "attach this group and its complete subtree as frozen context")
  .option("--include-excluded", "explicitly include excluded context in this request")
  .action(
    run(async (text: string, opts: { item?: string; at?: string; quote?: string; occurrence?: string; in?: string; includeExcluded?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx, { create: true });
      if (!opts.item && !opts.at) throw new Error("pass --item <item> or --at <x,y>");
      // One number with --item is a moment, not a place (motion phase 2): a
      // comment on a motion at 1.2 s remembers the time, and opening it
      // scrubs the player there. Only a motion has a clock to point into.
      let moment: number | undefined;
      if (opts.item && opts.at !== undefined && !opts.at.includes(",")) {
        const item = resolveItem(snapshot, opts.item);
        if (item.properties[MOTION_PROPS.motion] !== "true") throw new Error(`--at with one number is a moment in a motion, and ${item.title} is not one — a place on it is --at x,y`);
        moment = Number(opts.at.replace(/s$/, ""));
        const length = Number(item.properties[MOTION_PROPS.seconds]);
        if (!Number.isFinite(moment) || moment < 0) throw new Error(`--at is seconds into the motion, not "${opts.at}"`);
        if (Number.isFinite(length) && moment > length) throw new Error(`--at ${moment} is past the end of ${item.title}, which is ${length} s long`);
        delete opts.at;
      }
      if ((opts.quote !== undefined || opts.occurrence !== undefined) && !opts.item) throw new Error("Text selection requires --item");
      if (opts.occurrence !== undefined && opts.quote === undefined) throw new Error("--occurrence requires --quote");
      const textAnchor = opts.quote !== undefined ? await quotedCommentAnchor(ctx, p.id, resolveItem(snapshot, opts.item!), opts.quote, opts.occurrence) : null;
      let x: number, y: number, anchorItemId: string | null;
      if (opts.item) {
        const item = resolveItem(snapshot, opts.item);
        anchorItemId = item.id;
        // Anchored pins store an offset from the item origin, and where that
        // lands is core's to say — one spelling, so ⇧C in the app and this
        // command put a thread in the same place (`anchorOffset`). With
        // --at it is a point on the item instead, as fractions of its size,
        // converted by the one function `critique note` uses too.
        if (opts.at && opts.quote !== undefined) throw new Error("--at and --quote are two different places — pass one");
        ({ x, y } = opts.at ? anchorAtFraction(item, parseXY(opts.at)) : anchorOffset(item));
      } else {
        ({ x, y } = parseXY(opts.at!));
        anchorItemId = null;
      }
      const threadId = newThreadId();
      const first = await newComment(ctx, p.id, snapshot, text, { in: opts.in, includeExcluded: opts.includeExcluded });
      if (moment !== undefined) first.at = moment;
      const receipt = await sendOp(ctx, p.id, {
        type: "thread.create",
        threadId,
        x,
        y,
        anchorItemId,
        ...(textAnchor ? { textAnchor } : {}),
        comment: first,
      });
      // The comment id comes back because a note posted while working is one
      // you will want to rewrite: `comment edit <thread> <comment> "…"`.
      if (ctx.json) return printJson({ threadId, commentId: first.id, ...contextReceipt(receipt) });
      console.log(`started thread ${threadId} (${first.id})`);
    }),
  );

comment
  .command("reply <thread> <text>")
  .description("Reply to a thread")
  .option("--in <group>", "attach this group and its complete subtree as frozen context")
  .option("--include-excluded", "explicitly include excluded context in this request")
  .option("--receipt <item>", "attach a structured edit receipt for this item")
  .action(
    run(async (threadRef: string, text: string, opts: { in?: string; includeExcluded?: boolean; receipt?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const thread = resolveThread(snapshot, threadRef);
      const comment = await newComment(ctx, p.id, snapshot, text, { in: opts.in, includeExcluded: opts.includeExcluded });
      const attachedReceipt = opts.receipt ? buildReplyReceipt(snapshot, opts.receipt, text) : undefined;
      if (attachedReceipt) comment.receipt = attachedReceipt;
      const receipt = await sendOp(ctx, p.id, {
        type: "thread.reply",
        threadId: thread.id,
        comment,
      });
      if (ctx.json) return printJson({ threadId: thread.id, commentId: comment.id, ...(attachedReceipt ? { receipt: attachedReceipt } : {}), ...contextReceipt(receipt) });
      // The id is here because a note you post while working is one you will
      // want to rewrite: `comment edit <thread> <comment> "…"`.
      console.log(`replied to ${thread.id} (${comment.id})`);
      if (attachedReceipt) console.log(`  ${receiptConfirmationLine(attachedReceipt)}`);
      // The receipt is the moment an agent feels finished — and the moment
      // it walks off the canvas, leaving a human talking to a face that
      // isn't listening. So the last line it reads here is the next move.
      // Only for an agent mid-session: a person replying is just replying.
      if (await readSessionFile(ctx.home, ctx.actor.id)) {
        console.log(`  → now park: isocan wait --json --timeout <sec>`);
      }
    }),
  );

comment
  .command("anchor <thread> [item]")
  .description("Re-pin a thread: anchor it to an item, or detach it with --at")
  .option("--at <x,y>", "detach: make the thread freestanding at world coordinates")
  .option("--quote <text>", "re-anchor to exact rendered text on the item")
  .option("--occurrence <number>", "which matching quote, counted from 1")
  .addHelpText(
    "after",
    `
Made for the "comment first, item second" flow: a freestanding comment asks
for something, you build the item, then anchor the thread to it so the pin
follows the item from now on.`,
  )
  .action(
    run(
      async (threadRef: string, itemRef: string | undefined, opts: { at?: string; quote?: string; occurrence?: string }, cmd: Command) => {
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const thread = resolveThread(snapshot, threadRef);
        let x: number, y: number, anchorItemId: string | null;
        if (itemRef) {
          const item = resolveItem(snapshot, itemRef);
          anchorItemId = item.id;
          // Same spot as `comment add --item`, from the same function.
          ({ x, y } = anchorOffset(item));
        } else if (opts.at) {
          ({ x, y } = parseXY(opts.at));
          anchorItemId = null;
        } else {
          throw new Error("pass an item to anchor to, or --at x,y to detach");
        }
        if ((opts.quote !== undefined || opts.occurrence !== undefined) && !itemRef) throw new Error("Text selection requires an item");
        if (opts.occurrence !== undefined && opts.quote === undefined) throw new Error("--occurrence requires --quote");
        const textAnchor = opts.quote !== undefined ? await quotedCommentAnchor(ctx, p.id, resolveItem(snapshot, itemRef!), opts.quote, opts.occurrence) : null;
        await sendOp(ctx, p.id, { type: "thread.setAnchor", threadId: thread.id, anchorItemId, x, y, textAnchor });
        if (ctx.json) return printJson({ threadId: thread.id, anchorItemId, textAnchor });
        console.log(
          anchorItemId
            ? `anchored ${thread.id} to ${anchorItemId}`
            : `detached ${thread.id} — freestanding at ${x},${y}`,
        );
      },
    ),
  );

comment
  .command("ls")
  .alias("list")
  .description("List comment threads")
  .option("--item <item>", "only threads anchored to this item")
  .option("--open", "only questions nobody has answered yet")
  .action(
    run(async (opts: { item?: string; open?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      await narrate(ctx, p.id, { status: "reading the comments…" });

      /**
       * **What is waiting on a person, from the terminal.**
       *
       * The canvas has shown this since `openAsk` shipped — an agent that has
       * asked reads as *asked* in the tray and *blocked* in `isocan who`. The
       * terminal could not list what those questions WERE, which is the wrong
       * way round for a feature about the moment an agent needs a person: the
       * one who most needs to re-read the question is the one who asked it.
       *
       * `openAsks` is core's, so this list and that badge cannot disagree.
       */
      if (opts.open) {
        const asks = openAsks(snapshot.canvas);
        if (ctx.json) return printJson(asks);
        if (asks.length === 0) {
          console.log("nothing is waiting on an answer");
          return;
        }
        for (const ask of asks) {
          const thread = snapshot.canvas.threads[ask.threadId]!;
          const where = thread.main
            ? "the Chat"
            : thread.anchorItemId
              ? `"${snapshot.canvas.items[thread.anchorItemId]?.title ?? thread.anchorItemId}"`
              : `${thread.x},${thread.y}`;
          console.log(`${actorNameIn(snapshot.names, { id: ask.askerId, name: ask.askerId })} · on ${where}`);
          console.log(`  ${ask.body}`);
          console.log(`  reply: isocan comment reply ${ask.threadId} "…"`);
        }
        return;
      }

      let threads = Object.values(snapshot.canvas.threads);
      if (opts.item) {
        const item = resolveItem(snapshot, opts.item);
        threads = threads.filter((t) => t.anchorItemId === item.id);
      }
      if (ctx.json) {
        const documents = new Map<string, ReturnType<typeof readCommentDocument>>();
        return printJson(await Promise.all(threads.map(async thread => {
          if (!thread.textAnchor) return thread;
          const item = thread.anchorItemId ? snapshot.canvas.items[thread.anchorItemId] : undefined;
          if (!item) return { ...thread, textAnchorResolution: { status: "unavailable" } };
          try {
            if (!documents.has(item.id)) documents.set(item.id, readCommentDocument(ctx, p.id, item));
            const doc = await documents.get(item.id)!;
            return { ...thread, textAnchorResolution: { ...resolveTextAnchor(thread.textAnchor, doc.text, doc), versionId: doc.versionId } };
          } catch (error) { return { ...thread, textAnchorResolution: { status: "unavailable", reason: (error as Error).message } }; }
        })));
      }
      if (threads.length === 0) return printTable([]);
      for (const t of threads) {
        const anchor = t.main
          ? "★ main"
          : t.anchorItemId
            ? `on ${t.anchorItemId}`
            : `at ${t.x},${t.y}`;
        console.log(`${t.id} (${anchor})`);
        for (const c of t.comments) {
          console.log(`  ${actorNameIn(snapshot.names, c.author)} · ${c.createdAt} · ${c.id}${c.at !== undefined ? ` · at ${c.at} s` : ""}`);
          console.log(`    ${c.body}`);
        }
      }
    }),
  );

comment
  .command("main [thread]")
  .description("Show, designate, or clear the canvas's main thread")
  .option("--clear", "demote the current main thread back to a canvas pin")
  .addHelpText(
    "after",
    `
The main thread is the designated agent↔user channel: the web app renders it
as a docked chat panel instead of a canvas pin, and \`isocan wait\` ALWAYS
wakes on comments landing in it — no @-mention needed. At most one thread is
main. With no argument, prints the current main thread.`,
  )
  .action(
    run(async (threadRef: string | undefined, opts: { clear?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const current = mainThread(snapshot.canvas);
      if (opts.clear) {
        if (!current) throw new Error("no main thread to clear");
        await sendOp(ctx, p.id, { type: "thread.setMain", threadId: null });
        return console.log(`cleared main thread (was ${current.id})`);
      }
      if (!threadRef) {
        if (ctx.json) return printJson(current);
        return console.log(current ? `main thread: ${current.id}` : "no main thread");
      }
      const thread = resolveThread(snapshot, threadRef);
      await sendOp(ctx, p.id, { type: "thread.setMain", threadId: thread.id });
      console.log(`main thread: ${thread.id}`);
    }),
  );

comment
  .command("edit <thread> <comment> <text>")
  .description("Rewrite a comment you wrote — a working note that changes as the work does")
  .option("--in <group>", "replace saved context with this group at the current revision")
  .option("--include-excluded", "include excluded context when explicitly replacing this request")
  .action(
    run(async (threadRef: string, commentId: string, text: string, opts: { in?: string; includeExcluded?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const thread = resolveThread(snapshot, threadRef);
      const existing = thread.comments.find((c) => c.id === commentId);
      if (!existing) throw new Error(`no comment ${commentId} on ${thread.id}`);
      // Mentions and #refs are resolved against the NEW body, the same way a
      // fresh comment resolves them.
      const resolved = await newComment(ctx, p.id, snapshot, text, { in: opts.in, includeExcluded: opts.includeExcluded });
      const receipt = await sendOp(ctx, p.id, {
        type: "comment.update",
        threadId: thread.id,
        commentId,
        body: text,
        ...(resolved.contextRequest ? { contextRequest: resolved.contextRequest } : {}),
        ...(resolved.mentions ? { mentions: resolved.mentions } : {}),
        ...(resolved.items ? { items: resolved.items } : {}),
      });
      const took = elapsedLabel(existing.createdAt, new Date().toISOString());
      if (ctx.json) return printJson({ threadId: thread.id, commentId, took, ...contextReceipt(receipt) });
      console.log(`edited ${commentId} — ${took} since it was posted`);
    }),
  );

comment
  .command("rm <thread> [comment]")
  .description("Delete a thread, or remove one message from it (yours; anybody's if you own the canvas)")
  .addHelpText(
    "after",
    `
With a comment id (\`comment ls --json\` has them), removes that one message
and leaves the thread. You may remove your own; the canvas's owner may remove
anybody's, the ⚙ isocan notices included. Removed from the thread, not from
history: \`isocan undo\` brings it back, and the log keeps its words.`,
  )
  .action(
    run(async (threadRef: string, commentId: string | undefined, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const thread = resolveThread(snapshot, threadRef);
      if (commentId === undefined) {
        await sendOp(ctx, p.id, { type: "thread.delete", threadId: thread.id });
        console.log(`deleted thread ${thread.id}`);
        return;
      }
      if (!thread.comments.some((c) => c.id === commentId)) throw new Error(`no comment ${commentId} on ${thread.id}`);
      // The same planner the clean-up uses: the last message out is the
      // thread going, because a thread is never empty.
      const ops = cleanupOps(thread, [commentId]);
      const group = newGroupId();
      for (const op of ops) await sendOp(ctx, p.id, op, group);
      if (ctx.json) return printJson({ threadId: thread.id, removed: [commentId], threadDeleted: ops[0]?.type === "thread.delete" });
      console.log(ops[0]?.type === "thread.delete"
        ? `removed ${commentId} — it was the last message, so thread ${thread.id} went with it (isocan undo brings both back)`
        : `removed ${commentId} from ${thread.id} (isocan undo brings it back)`);
    }),
  );

/**
 * **Who `--from` names**: an actor id, or a name somebody in the thread goes
 * by now or went by when they wrote — the words a person reading the Chat
 * would use. Ambiguous names are refused with the ids to pick from.
 */
function resolveAuthor(snapshot: CanvasSnapshotResponse, thread: CommentThread, ref: string): { id: string; name: string } {
  const authors = new Map<string, { id: string; name: string }>();
  for (const c of thread.comments) authors.set(c.author.id, { id: c.author.id, name: actorNameIn(snapshot.names, c.author) });
  const exact = authors.get(ref);
  if (exact) return exact;
  const want = ref.trim().toLowerCase();
  const named = [...authors.values()].filter((a) => a.name.toLowerCase() === want || thread.comments.some((c) => c.author.id === a.id && c.author.name.toLowerCase() === want));
  if (named.length === 1) return named[0]!;
  if (named.length > 1) throw new Error(`"${ref}" names ${named.length} authors here — pass an id: ${named.map((a) => `${a.id} (${a.name})`).join(", ")}`);
  return { id: ref, name: ref };
}

comment
  .command("clean [thread]")
  .description("Remove many messages at once from the Chat (or a thread) — one act, one undo")
  .option("--system", "every ⚙ isocan notice")
  .option("--from <actor>", "everything one person or agent said (a name or an actor id)")
  .option("--before <date>", "everything posted before this date (2026-09-16 is that day's local midnight) or ISO time")
  .option("--all", "every message — the thread itself goes, and the next message starts a fresh one")
  .option("--dry-run", "say what would be removed, and remove nothing")
  .addHelpText(
    "after",
    `
Pick exactly one of --system, --from, --before, --all. Without a thread it
cleans the Chat. It prints how many messages it takes and sends them as ONE
group, so one \`isocan undo\` puts every one back where it stood.

Only the canvas's owner may remove other people's messages (the home refuses
anyone else); run by somebody else, it takes only their own. Design records
stay. Removed from the thread, not from history: the log keeps the words, so
\`history\`, \`at\` and \`export\` still show them.`,
  )
  .action(
    run(async (threadRef: string | undefined, opts: { system?: boolean; from?: string; before?: string; all?: boolean; dryRun?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const picked = [opts.system, opts.from !== undefined, opts.before !== undefined, opts.all].filter(Boolean).length;
      if (picked !== 1) throw new Error("say what to clean: exactly one of --system, --from <actor>, --before <date>, --all");
      const thread = threadRef ? resolveThread(snapshot, threadRef) : mainThread(snapshot.canvas);
      if (!thread) throw new Error("this canvas has no Chat yet — nothing to clean");
      let filter: CommentFilter;
      let label: string | undefined;
      if (opts.system) filter = { kind: "system" };
      else if (opts.all) filter = { kind: "all" };
      else if (opts.from !== undefined) {
        const who = resolveAuthor(snapshot, thread, opts.from);
        filter = { kind: "from", actorId: who.id };
        label = who.name;
      } else {
        const before = parseBefore(opts.before!);
        if (!before) throw new Error(`not a date: "${opts.before}" — try 2026-09-16, or an ISO time`);
        filter = { kind: "before", before };
        label = opts.before;
      }
      const owner = ownsCanvas(snapshot.project, ctx.actor.id, snapshot.joined) || atLeast(snapshot.capability ?? "edit", "own");
      const taking = cleanupSelection(thread, filter, ctx.actor.id, owner, snapshot.joined);
      const ops = cleanupOps(thread, taking.map((c) => c.id));
      // What an owner's clean-up would have taken that yours cannot — said,
      // rather than left to look like a filter that missed.
      const beyond = owner ? 0 : cleanupSelection(thread, filter, ctx.actor.id, true, snapshot.joined).length - taking.length;
      const where = thread.main ? "the Chat" : `thread ${thread.id}`;
      const noun = cleanupNoun(filter, taking.length, label);
      if (!opts.dryRun && ops.length > 0) {
        const group = newGroupId();
        for (const op of ops) await sendOp(ctx, p.id, op, group);
      }
      if (ctx.json) {
        return printJson({ threadId: thread.id, dryRun: !!opts.dryRun, removed: taking.map((c) => c.id), threadDeleted: ops[0]?.type === "thread.delete", notYours: beyond });
      }
      if (taking.length === 0) console.log(`nothing to remove — no ${cleanupNoun(filter, 0, label).replace(/^0 /, "")} in ${where}`);
      else if (opts.dryRun) console.log(`would remove ${noun} from ${where} — nothing removed; run it again without --dry-run`);
      else console.log(`removed ${noun} from ${where} — isocan undo brings ${taking.length === 1 ? "it" : "them all"} back`);
      if (beyond > 0) console.log(`  ${beyond} more ${beyond === 1 ? "is" : "are"} somebody else's — only the canvas's owner can remove those`);
    }),
  );

// ---------- presence sessions ----------

const session = program
  .command("session")
  .description("Presence session — your live cursor on the canvas")
  .addHelpText(
    "after",
    `
Sessions live in the daemon and expire after a few idle minutes; any session
command refreshes yours, and performing operations auto-revives it. While a
session is active presence narrates itself: every operation moves your cursor
to where it happened, reads (\`show\`, \`ls\`, \`comment list\`, …) set a derived
status, and posting a comment clears it. \`work --say\` puts it in your own
words — those outrank the derived narration until your next comment.`,
  );

session
  .command("start")
  .description("Appear on the canvas; ops will move your cursor as you work")
  .option("--label <label>", "display name override")
  .option("--station", "create or update an agent station group on the canvas")
  .option("--role <role>", "with --station: role shown on the station title band")
  .action(
    run(async (opts: { label?: string; station?: boolean; role?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      // Appearing is the start of work: an unbound directory gets its canvas
      // here if the handshake didn't already make one (#60).
      const p = await resolveCanvas(ctx, { create: true });
      const existing = await readSessionFile(ctx.home, ctx.actor.id);
      if (existing) {
        await ctx.client.endSession(existing.canvasId, existing.sessionId).catch(() => {});
      }
      const station = opts.station
        ? await ensureAgentStation(ctx, p.id, { ...(opts.role ? { role: opts.role } : {}) })
        : null;
      const handle = station?.handle ?? handleForActor(ctx.actor.id);
      const created = await ctx.client.createSession(p.id, ctx.actor, opts.label, ctx.harness ?? undefined, undefined, handle);
      await writeSessionFile(ctx.home, ctx.actor.id, {
        canvasId: p.id,
        sessionId: created.sessionId,
        ...(opts.label !== undefined ? { label: opts.label } : {}),
      });
      if (ctx.json && station) {
        return printJson({ sessionId: created.sessionId, ttlMs: created.ttlMs, handle, station });
      }
      console.log(
        `session ${created.sessionId} live on "${p.title}" — cursor follows your ops (ttl ${Math.round(created.ttlMs / 1000)}s, any command refreshes it)`,
      );
      if (station) {
        console.log(`station @${station.handle} · ${station.role} (${station.stationItemId})`);
      }
    }),
  );

session
  .command("move <x> <y>")
  .description("Move your cursor to world coordinates")
  .allowUnknownOption() // negative coordinates
  .action(
    run(async (x: string, y: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const wx = Number(x);
      const wy = Number(y);
      await touchSession(ctx, p.id, {
        cursor: { x: wx, y: wy },
        activity: null,
      });
      await touchBridge(ctx, p.id, { type: "isocan:camera", action: "point", x: wx, y: wy });
      console.log(`cursor at ${x},${y}`);
    }),
  );

session
  .command("point [item]")
  .description("Move your cursor to an item (and optionally zoom/fit a framed canvas pane)")
  .option("-z, --zoom", "zoom a framed canvas pane to fit this item")
  .option("--fit", "zoom a framed canvas pane to fit the entire canvas")
  .option("--100", "snap a framed canvas pane to 100% zoom")
  .option("--in", "zoom in on a framed canvas pane")
  .option("--out", "zoom out on a framed canvas pane")
  .option("--selection", "zoom a framed canvas pane to fit the current selection")
  .option("--follow", "follow this session's cursor in a framed canvas pane")
  .option("--ack", "wait for a client paint acknowledgement and report applied vs rendered")
  .action(
    run(
      async (
        ref: string | undefined,
        opts: {
          zoom?: boolean;
          fit?: boolean;
          100?: boolean;
          in?: boolean;
          out?: boolean;
          selection?: boolean;
          follow?: boolean;
          ack?: boolean;
        },
        cmd: Command,
      ) => {
        const ctx = await ctxOf(cmd);
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        if (ref) {
          const item = resolveItem(snapshot, ref);
          await touchSession(ctx, p.id, {
            cursor: { x: item.x + item.width / 2, y: item.y + item.height / 2 },
            selection: [item.id],
            activity: null,
          });
          await touchBridge(ctx, p.id, {
            type: "isocan:focus-item",
            itemId: item.id,
            zoom: Boolean(opts.zoom),
          });
          const ack = opts.ack ? await awaitPointPaintAck(ctx, p.id) : null;
          if (ctx.json && ack) return printJson({ itemId: item.id, zoomed: Boolean(opts.zoom), ack });
          console.log(`pointing at ${item.id}${opts.zoom ? " (zoomed)" : ""}${ack ? ` [${ack.status} seq=${ack.paintedSeq}/${ack.seq}]` : ""}`);
          return;
        }
        const active = await requireSession(ctx, p.id);
        if (opts.follow) {
          await touchBridge(ctx, p.id, {
            type: "isocan:follow",
            sessionId: active.sessionId,
            actorId: ctx.actor.id,
          });
          console.log(`following session ${active.sessionId}`);
          return;
        }
        const action = opts.fit
          ? "fit"
          : opts[100]
            ? "100"
            : opts.selection
              ? "selection"
              : opts.in
                ? "in"
                : opts.out
                  ? "out"
                  : null;
        if (!action) throw new Error("pass an <item> or one of --fit, --100, --in, --out, --selection, --follow");
        await touchBridge(ctx, p.id, { type: "isocan:camera", action });
        console.log(`camera: ${action}`);
      },
    ),
  );

session
  .command("select [item]")
  .description("Point to a quote in saved Markdown/plain text for 15 seconds; --clear puts it down")
  .option("--quote <text>", "exact rendered words, not Markdown source syntax")
  .option("--occurrence <number>", "which matching passage, counted from 1")
  .option("-z, --zoom", "zoom a framed canvas pane to fit the selected item")
  .option("--clear", "clear your shared text selection")
  .action(run(async (ref: string | undefined, opts: { quote?: string; occurrence?: string; zoom?: boolean; clear?: boolean }, cmd: Command) => {
    const ctx = await ctxOf(cmd);
    const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
    if (opts.clear) {
      await touchSession(ctx, p.id, { textSelection: null, selection: [] });
      await touchBridge(ctx, p.id, { type: "isocan:select", itemIds: [] });
      return console.log("text selection cleared");
    }
    if (!ref) throw new Error("pass an item and --quote, or --clear");
    const item = resolveItem(snapshot, ref);
    if (!opts.quote) {
      await touchSession(ctx, p.id, { selection: [item.id] });
      await touchBridge(ctx, p.id, { type: "isocan:select", itemIds: [item.id], zoom: Boolean(opts.zoom) });
      return console.log(`selected ${item.id}`);
    }
    const doc = await readCommentDocument(ctx, p.id, item);
    const range = quoteRange(doc.text, opts.quote, opts.occurrence === undefined ? undefined : Number(opts.occurrence));
    const textSelection = { itemId: item.id, versionId: doc.versionId, blobHash: doc.blobHash,
      textSpace: "markdown-hast-v1" as const, flavor: doc.flavor, ...range, expiresAt: Date.now() + TEXT_ATTENTION_MS };
    await touchSession(ctx, p.id, { textSelection, selection: [item.id] });
    await touchBridge(ctx, p.id, { type: "isocan:select", itemIds: [item.id], zoom: Boolean(opts.zoom) });
    if (ctx.json) return printJson(textSelection);
    console.log(`selecting “${opts.quote}” on ${item.title} for 15 seconds`);
  }));

session
  .command("on <thread>")
  .description("Say you have picked up a thread — it shows under the comment that asked")
  .option("--say <status>", "what you are doing, shown live in the thread")
  .action(
    run(async (ref: string, opts: { say?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const thread = resolveThread(snapshot, ref);
      await rememberThread(ctx, p.id, thread.id);
      const target = threadTargetItem(snapshot.canvas, thread);
      await touchSession(ctx, p.id, {
        activity: { kind: "working", threadId: thread.id },
        // The thread you are ANSWERING, which survives walking off to work on
        // the items it is about — unlike `activity`, which is where you stand.
        onThread: thread.id,
        cursor: target ? itemCenter(target) : threadLocus(snapshot, thread),
        ...(opts.say ? { status: opts.say, statusSource: "explicit" as const } : {}),
      });
      await touchBridge(ctx, p.id, { type: "isocan:open-thread", threadId: thread.id });
      console.error(
        `on ${thread.id}${opts.say ? ` — "${opts.say}"` : ""} (posting a reply clears it)`,
      );
    }),
  );

session
  .command("work [item]")
  .description("Show yourself busy — cursor animates around an item (or --at a spot) until you move, finish an op, or go idle")
  .option("--at <x,y>", "work at a freestanding canvas location instead of an item")
  .option("--say <status>", "status line to show while working")
  .option("--doing <verb>", "explicit honest presence verb (thinking, reading, writing, generating, coding, verifying, coordinating, idle, done)")
  .action(
    run(async (ref: string | undefined, opts: { at?: string; say?: string; doing?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      if (!ref && !opts.at) throw new Error("pass an item or --at x,y");
      const doing = opts.doing !== undefined ? parseDoingVerb(opts.doing) : undefined;
      let activity: import("@isocan/core").PresenceActivity;
      let cursor: { x: number; y: number };
      let where: string;
      let bridgeMsg: Record<string, unknown>;
      if (ref) {
        const item = resolveItem(snapshot, ref);
        activity = { kind: "working", itemId: item.id };
        cursor = { x: item.x + item.width / 2, y: item.y + item.height / 2 };
        where = item.id;
        bridgeMsg = { type: "isocan:focus-item", itemId: item.id };
      } else {
        const point = parseXY(opts.at!);
        activity = { kind: "working", ...point };
        cursor = point;
        where = opts.at!;
        bridgeMsg = { type: "isocan:camera", action: "point", x: point.x, y: point.y };
      }
      await touchSession(ctx, p.id, {
        activity,
        cursor,
        ...(doing !== undefined ? { action: doing, handle: handleForActor(ctx.actor.id) } : {}),
        ...(opts.say !== undefined ? { status: opts.say } : {}),
      });
      await touchBridge(ctx, p.id, bridgeMsg);
      console.log(`working on ${where}${doing ? ` [${doing}]` : ""}${opts.say ? ` — ${opts.say}` : ""}`);
    }),
  );

session
  .command("say [status]")
  .description("Set (or clear) the status line under your cursor (or --signal to replace your cursor name for 20s)")
  .option("--signal", "show temporarily in place of your name on the cursor chip for 20 seconds")
  .action(
    run(async (status: string | undefined, opts: { signal?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      if (opts.signal) {
        await touchSession(ctx, p.id, { signal: status ? cursorSignal(status) : null });
        console.log(status ? `signal: ${status} (20s)` : "signal cleared");
        return;
      }
      await touchSession(ctx, p.id, { status: status ?? null });
      console.log(status ? `status: ${status}` : "status cleared");
    }),
  );

session
  .command("signal [text]")
  .description("Temporarily replace your name on your cursor for 20 seconds; omit text to clear")
  .action(
    run(async (text: string | undefined, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      await touchSession(ctx, p.id, { signal: text ? cursorSignal(text) : null });
      console.log(text ? `signal: ${text} (20s)` : "signal cleared");
    }),
  );

session
  .command("end")
  .description("Leave the canvas")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const active = await readSessionFile(ctx.home, ctx.actor.id);
      if (active) {
        await ctx.client.endSession(active.canvasId, active.sessionId).catch(() => {});
        await writeSessionFile(ctx.home, ctx.actor.id, null);
      }
      // The pointer is a cache; the daemon is the truth. Sweep every CLI
      // session this actor still holds, so a pointer lost to a crash or a
      // migration cannot leave a face blinking after its agent has left.
      const swept = await ctx.client
        .endActorSessions(ctx.actor.id, "cli")
        .catch(() => ({ ended: 0 }));
      console.log(active || swept.ended > 0 ? "session ended" : "no active session");
    }),
  );

program
  .command("who")
  .description("Who is on this canvas right now (--all: everyone who has touched it)")
  .option("--all", "include names from the canvas history, not just live sessions")
  .action(
    run(async (opts: { all?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const sessions = await ctx.client.listSessions(p.id);
      // For the STATE column: blocked derives from open asks, which live in
      // threads — one snapshot, so the column and the workbench roster answer
      // from the same canvas the same way (core/roster.ts, one derivation).
      const snapshot = await ctx.client.snapshot(p.id);
      const { canvas } = snapshot;
      // Said on stderr, before the answer and in both shapes: it qualifies
      // what follows, and an agent reading `--json` off stdout needs the
      // caveat as much as a person reading the table does.
      const caveat = await rosterCaveat(ctx, p.id);
      if (caveat) console.error(`note: ${caveat}`);
      if (opts.all) {
        // The API's derivation, consumed rather than copied — `who --all` and
        // a script's `canvas.who()` must answer with one list.
        const known = await new CanvasHandle(ctx, p).who();
        if (ctx.json) return printJson(known);
        return printTable(
          known.map((n) => ({ name: n.name, id: n.id, live: n.live ? "yes" : "—" })),
        );
      }
      /**
       * **The roster tells the truth about absent agents** (phase 6,
       * journey 7). Standing agents get rows beside the live sessions —
       * `answerable` exactly when a live rc holds a connection claiming
       * them (the connection-bound fact as the canvas's HOME has it, never
       * a TTL — a replica's daemon asks the home, issue #306), `enrolled`
       * when the record stands but nobody is listening. Three readings,
       * distinguishable without knowing how any of it works.
       */
      const answeringNow = await ctx.client.rcAnswering(p.id).catch(() => null);
      const answering = new Set(answeringNow?.actorIds ?? []);
      const liveActorIds = new Set(sessions.filter((s) => s.kind !== "rc").map((s) => s.actor.id));
      // Which harness a standing agent would run on — said only for agents
      // THIS machine has an rc half for (a null half means the machine's
      // default); an agent another machine answers for gets no guess.
      const rcRows = await readRcAgents(ctx.home);
      const machineDefault = (await scanHarnesses(ctx.home)).default?.name ?? null;
      const person = await readIdentity(ctx.home).catch(() => null);
      const viewer = viewerIdOf(ctx);
      const standing = Object.values(canvas.agents ?? {})
        .filter((a) => !liveActorIds.has(a.actor.id))
        .map((a) => {
          const row = rcRows.find((r) => r.canvasId === p.id && r.actorId === a.actor.id);
          const harness = row ? (row.harness ?? machineDefault) : null;
          // The gate, in the roster — because the roster is where somebody
          // looks after a mention went unanswered, and a gate nobody can read
          // is the silent gate the sheepdog design refuses. Since owner-only
          // summons (11 Sep) an answering agent nearly always HAS one — its
          // owner — and the words are the policy its rc announced. Absent
          // only when there is nothing to qualify: everyone may ask.
          const { policy, words: listens } = gateOf(
            a,
            snapshot,
            answeringNow?.policies,
            { person, rows: rcRows, canvasId: p.id },
            viewer,
            false,
          );
          const state = answering.has(a.actor.id) ? ("answerable" as const) : ("enrolled" as const);
          return {
            actor: a.actor,
            state,
            harness,
            ...(listens ? { listens } : {}),
            ...(policy && state === "answerable" ? { policy } : {}),
          };
        });
      if (ctx.json) return printJson({ sessions, standing });
      printTable([
        ...sessions.map((s) => ({
          who: s.label ?? s.actor.name,
          // `kind` says cli-or-web; `harness` says WHICH agent. Two agents in
          // one terminal are two `cli` rows, and telling them apart is the
          // reason a person opens this table at all.
          kind: s.harness ?? s.kind,
          // Derived, never asserted: blocked (an unanswered /ask), working,
          // parked (wait's lifecycle status, readable now that statusSource
          // crosses the wire), quiet, here. The workbench renders the same
          // states from the same function. A session below edit says its
          // rung instead — *reading* — from the same map the facepile uses.
          state:
            s.capability !== undefined && !atLeast(s.capability, "edit")
              ? capabilityWord.presence[s.capability]
              : sessionState(s, canvas, Date.now()),
          cursor: s.cursor ? `${Math.round(s.cursor.x)},${Math.round(s.cursor.y)}` : "—",
          selection: s.textSelection ? `text ${s.textSelection.start}–${s.textSelection.end} on ${s.textSelection.itemId}` : String(s.selection.length || "—"),
          activity: describeActivity(s.activity),
          status: s.status ?? "—",
          seen: s.lastSeen,
        })),
        ...standing.map((a) => ({
          who: a.actor.name,
          // The same column a live agent session fills with its harness.
          kind: a.harness ?? "agent",
          state: a.state,
          cursor: "—",
          selection: "—",
          activity: "—",
          // The gate qualifies the promise rather than replacing it: "answers
          // if you comment" is false for everybody outside it, and a roster
          // that says it anyway is the thing a person acts on and is wrong.
          // …and since owner-only summons, the promise is not made at all to
          // somebody the policy leaves out: the roster must not invite a
          // summons the reader cannot make.
          status:
            (a.state === "answerable"
              ? a.policy &&
                viewer &&
                !mayWake(a.policy, viewer, snapshot.joined) &&
                // A reader on the owner's own machine is the owner's hands.
                !(person && sameActor(snapshot.joined, a.policy.owner.id, person.id))
                ? "answerable — not by you"
                : "answers if you comment"
              : "enrolled — nobody is listening right now") + (a.listens ? ` · ${a.listens}` : ""),
          seen: "—",
        })),
      ]);
    }),
  );

program
  .command("activity")
  .description("What somebody has been doing on this canvas — newest first")
  .argument("[who]", "actor id or name (default: everyone, most recent first)")
  .option("-n, --limit <n>", "how many acts to show", "10")
  .action(
    run(async (who: string | undefined, opts: { limit: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const limit = Number(opts.limit);
      if (!Number.isFinite(limit) || limit < 1) throw new Error(`--limit wants a number: ${opts.limit}`);

      // Which actors to report on. A name is what a person types; an id is what
      // an op carries — accept either, and say plainly when nobody answers.
      const everyone = collectCanvasActors(snapshot.canvas);
      for (const panelAct of panelActorsIn(snapshot.canvas)) {
        if (!everyone.some((a) => a.id === panelAct.id)) everyone.push(panelAct);
      }
      const actors = who
        ? everyone.filter(
            (a) =>
              a.id === who ||
              a.id === panelActorId(who) ||
              actorNameIn(snapshot.names, a).toLowerCase() === who.toLowerCase() ||
              a.name.toLowerCase() === who.toLowerCase(),
          )
        : everyone;
      if (who && actors.length === 0) {
        throw new Error(`nobody on ${p.title} answers to ${who} (isocan who --all)`);
      }

      // The API's assembly, shared with `canvas.activity()` — the WHO filter
      // above is the CLI's own affordance, the shaping is one spelling.
      const rows = activityRows(snapshot, actors, limit);

      if (ctx.json) return printJson(rows);
      if (rows.length === 0) return printTable([]);
      printTable(
        rows.map((r) => ({
          when: r.at,
          who: r.who,
          did: r.kind,
          what: truncate(r.subject, 28),
          ...(r.itemId ? { item: r.itemId } : { item: "—" }),
          said: r.body ? truncate(r.body.replace(/\s+/g, " "), 40) : "—",
        })),
      );
    }),
  );

/** What a session says it is busy with, for a table. */
function describeActivity(activity: PresenceSession["activity"]): string {
  if (!activity) return "—";
  if ("itemId" in activity) return `working on ${activity.itemId}`;
  if ("threadId" in activity) return `on thread ${activity.threadId}`;
  return `working at ${Math.round(activity.x)},${Math.round(activity.y)}`;
}

// The list agents read to pick a free name — `KnownName` and its derivation
// live in `@isocan/api` now (`CanvasHandle.who()`), consumed above, because a
// script asking "who has touched this canvas" must get the same answer as
// `isocan who --all` (iso-api phase 2).

// ---------- waiting on collaborators ----------

function describeEntry(entry: import("@isocan/core").LogEntry): string {
  const op = entry.envelope.op;
  const who = entry.envelope.actor.name;
  switch (op.type) {
    case "thread.create": {
      const where = op.anchorItemId
        ? `on ${op.anchorItemId}`
        : `at ${Math.round(op.x)},${Math.round(op.y)}`;
      return `${who} started thread ${op.threadId} (${where}): "${op.comment.body}"`;
    }
    case "thread.reply":
      return `${who} replied on ${op.threadId}: "${op.comment.body}"`;
    case "thread.setAnchor":
      return op.anchorItemId
        ? `${who} anchored thread ${op.threadId} to ${op.anchorItemId}`
        : `${who} detached thread ${op.threadId} (at ${Math.round(op.x)},${Math.round(op.y)})`;
    case "thread.setMain":
      return op.threadId
        ? `${who} made ${op.threadId} the main thread`
        : `${who} cleared the main thread`;
    case "agent.enroll":
      return `${who} enrolled ${op.agent.name} — answerable on this canvas`;
    case "agent.invite":
      return `${who} brought ${op.agent.name} here from a bench — answerable on this canvas`;
    case "agent.withdraw":
      return `${who} dismissed ${op.actorId} — no longer answering here`;
    case "agent.ceiling":
      return op.ceiling
        ? `${who} capped ${op.actorId} at ${op.ceiling} — notes, replies and reactions only`
        : `${who} lifted ${op.actorId}'s ceiling`;
    default: {
      const target =
        (op as { itemId?: string }).itemId ?? (op as { threadId?: string }).threadId ?? "";
      return `${who} — ${op.type}${target ? ` ${target}` : ""}`;
    }
  }
}

/**
 * The wake IS the status: the moment `wait` returns with a summons, land the
 * agent's presence on the summoning canvas — cursor at the thread, status
 * "reading your comment…" — before it runs a single command. This closes the
 * silent stretch between "summoned" and "first op" without the agent having
 * to remember anything; the daemon retires the status when the reply lands.
 */
async function landPresence(
  ctx: Ctx,
  entry: WatchedLogEntry,
  snap: () => Promise<CanvasSnapshotResponse>,
): Promise<void> {
  const op = entry.envelope.op as { threadId: string; comment?: { items?: string[] } };
  const snapshot = await snap();
  const thread = snapshot.canvas.threads[op.threadId];
  const target = threadTargetItem(snapshot.canvas, thread, op.comment?.items);
  const cursor = target ? itemCenter(target) : thread ? threadLocus(snapshot, thread) : null;
  const patch: import("@isocan/core").UpdateSessionRequest = {
    status: "reading your comment…",
    statusSource: "lifecycle",
    // Claim the thread, not just the spot: the person who asked is looking at
    // the thread, and "somebody's cursor is near that pin" is a guess the
    // renderer should not have to make. This is what puts "reading your
    // comment…" under their message a second after they send it.
    activity: { kind: "working", threadId: op.threadId },
    onThread: op.threadId,
    ...(cursor ? { cursor } : {}),
  };
  const active = await readSessionFile(ctx.home, ctx.actor.id);
  if (active && active.canvasId === entry.canvasId) {
    return touchSession(ctx, entry.canvasId, patch);
  }
  // Summoned to a canvas the session isn't on: move over, keeping the label
  // the human knows this agent by.
  if (active) await ctx.client.endSession(active.canvasId, active.sessionId).catch(() => {});
  const created = await ctx.client.createSession(entry.canvasId, ctx.actor, active?.label, ctx.harness ?? undefined);
  await writeSessionFile(ctx.home, ctx.actor.id, {
    canvasId: entry.canvasId,
    sessionId: created.sessionId,
    ...(active?.label !== undefined ? { label: active.label } : {}),
  });
  await ctx.client.updateSession(entry.canvasId, created.sessionId, patch);
}

program
  .command("wait")
  .description(
    "Block until someone comments for you on this canvas — the agent's feedback loop",
  )
  .option("--all-ops", "wake on any operation by another actor, not just comments")
  .option(
    "--item <ref>",
    "only wake on changes touching this item (repeatable) — implies --all-ops",
    (value: string, prev: string[]) => [...prev, value],
    [],
  )
  .option(
    "--op <type>",
    'only wake on these operations, e.g. item.addVersion or "item.*" (repeatable) — implies --all-ops',
    (value: string, prev: string[]) => [...prev, value],
    [],
  )
  .option(
    "--in <area>",
    "only wake on changes inside this area (repeatable) — an item there, or a thread pinned there; implies --all-ops",
    (value: string, prev: string[]) => [...prev, value],
    [],
  )
  .option("--timeout <sec>", "give up after this many seconds (exit code 2)")
  .option(
    "--since <seq>",
    "start from this oplog position instead of your stored cursor (a repair tool — it also resets the stored cursor)",
  )
  .addHelpText(
    "after",
    `
The wait is on ONE canvas — this directory's (#60), or the one --canvas or
--since names. An agent belongs to the canvas of the directory it works in,
and that canvas is where the human reaches it.

A comment wakes you when it @-mentions you (identity name or session label),
lands in a MAIN thread (\`comment main\`), or lands in a thread you wrote
in or were mentioned in. Everything else — including comments that mention
nobody — is ether: visible in \`tail\`, but not actionable. --all-ops wakes
on everything.

--item, --op and --in narrow which CHANGES wake you, so a watcher does not
spend a turn deciding it does not care:

  isocan wait --item itm_abc --op item.addVersion --json --timeout 900
  isocan wait --in "Sketches" --op "thread.*" --json --timeout 900

A summons still wakes you through any filter. Being told to stop is not noise,
and an agent you cannot reach is worse than one that wakes too often — the
JSON says which it was (\`reason\`: "summons" or "change").

Run this in the FOREGROUND, as one tool call: the call returning is your
wake-up. Detached (\`nohup\`, \`&\`, output redirected to a file you poll) it
still holds your cursor but cannot wake you — a file is not a notification.
Size --timeout to the longest call your harness allows. Exit 2 is silence,
not dismissal: park again. A wait that expires never means the collaboration
is over — only the human saying so does.

Your place in the log outlives the process: the daemon keeps a cursor per
actor per canvas, so a park that is killed — mid-gap, mid-turn, however —
resumes exactly where it left off when you park again. Nothing lands in a
gap unseen, and --since is a repair tool, not something to remember. An
entry handed to a turn that died before finishing comes back flagged
\`redelivered\` — you may already have answered it; check the thread before
answering twice. One park per actor per canvas: parking again adopts the
cursor, and the older park exits 3 ("another park adopted this actor's
cursor") — that exit means stand down, not park again.

While parked, the cursor you left on the canvas says "waiting for you…";
waking on a summons then moves your presence for you: your cursor lands on
the thread that woke you, showing "reading your comment…" until your next
command or reply. No \`session start\` needed after a wake.`,
  )
  .action(
    run(async (
      opts: { allOps?: boolean; timeout?: string; since?: string; item: string[]; op: string[]; in: string[] },
      cmd: Command,
    ) => {
      const ctx = await ctxOf(cmd);
      // ONE canvas, always (#60): the --canvas/--since one, or whatever
      // this directory resolves to. There is no home-wide mode — an agent
      // belongs to the canvas of the directory it works in, and its canvas
      // is where the human reaches it.
      const p = await resolveCanvas(ctx);
      // Seed from the watch route itself — the very call the loop will live
      // on — even when --since already names the position. Proving it works
      // HERE is what keeps a wait that cannot poll from ever advertising
      // itself as parked: it dies before it touches presence.
      // Item refs are resolved ONCE, here: a filter naming something that does
      // not exist is a typo, and finding out by waiting forever is the worst
      // way to learn it.
      const snapshot = await ctx.client.snapshot(p.id);
      const wantedItems = opts.item.map((ref) => resolveItem(snapshot, ref).id);
      const wantedTypes = opts.op;
      // Areas by name, resolved once like items: a lane that does not exist is a
      // typo, and finding out by waiting forever is the worst way to learn it.
      const wantedAreas = opts.in.map((ref) => {
        const area = snapshot.project.groupMode === "groups" ? resolveCanvasGroupRef(snapshot.canvas, ref, true) : findArea(snapshot.canvas, ref);
        if (!area) throw new Error(`no area called "${ref}" here — \`isocan area ls\` lists them`);
        return area.id;
      });
      const filtered = wantedItems.length > 0 || wantedTypes.length > 0 || wantedAreas.length > 0;
      const seeded = (await ctx.client.watchLog({ only: [p.id] })).cursors;
      /**
       * **The durable cursor** (on-demand phase 1). The daemon keeps one row
       * per actor per canvas, so the park's place in the log is no longer a
       * `let` that dies with the process — a killed park resumes exactly, and
       * `--since` is a repair tool rather than required knowledge. Claiming
       * ADOPTS the row (one reader, newest wins): the lease below is what a
       * delivery or advance must carry, and a refusal means another park has
       * taken over and this one stands down (exit 3).
       *
       * `redeliverUpTo` is the third door's mechanism: entries a previous
       * park handed to a turn that left no trace come back FLAGGED, never as
       * new — the turn may already have answered them.
       */
      let lease: string | null = null;
      let redeliverUpTo: number | null = null;
      let start =
        opts.since !== undefined
          ? Number(opts.since)
          : (seeded[p.id] ?? (await ctx.client.snapshot(p.id)).lastSeq);
      try {
        const claim = await ctx.client.parkClaim({
          canvasId: p.id,
          actorId: ctx.actor.id,
          ...(opts.since !== undefined ? { since: Number(opts.since) } : {}),
        });
        lease = claim.parkId;
        start = claim.cursor;
        redeliverUpTo = claim.redeliverUpTo;
      } catch (err) {
        // A daemon from before the row existed: park the old way — the
        // in-process cursor — rather than refusing to park at all.
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      }
      let cursors: Record<string, number> = { [p.id]: start };
      // Called with `return` from inside the loop, so the presence teardown
      // in the `finally` below still runs — a displaced park must not leave
      // a "waiting" cursor behind on its way out.
      const standDown = () => {
        console.error(
          "wait: another park adopted this actor's cursor — it is answering now. " +
            "Standing down; do not park again unless that park is yours to replace.",
        );
        process.exitCode = 3;
      };
      const deadline = opts.timeout ? Date.now() + Number(opts.timeout) * 1000 : null;

      // Waiting is presence: show it, and keep it alive while parked. The
      // canvas session — the cursor the human actually sees — says it is
      // waiting. Torn down on every way out — a canvas must never show an
      // agent listening when no process is.
      const session = await readSessionFile(ctx.home, ctx.actor.id);
      // Retract everything the wait advertised. The canvas status is sticky
      // text on a session that outlives us — nothing clears it but this. A
      // wake that landed a handoff status is the one exception: that claim
      // is now the truth, and the daemon retires it when the reply lands.
      let woken = false;
      const stopPresence = async () => {
        if (session && !woken) {
          // Don't resurrect an expired session just to blank it: if it is
          // gone, nothing is left claiming to wait. (Re-read the file: the
          // heartbeat may have revived the session under a new id.)
          const active = await readSessionFile(ctx.home, ctx.actor.id);
          if (active) {
            await ctx.client
              .updateSession(active.canvasId, active.sessionId, { status: null })
              .catch(() => {});
          }
        }
      };
      for (const signal of ["SIGINT", "SIGTERM"] as const) {
        process.once(signal, () => {
          void stopPresence().finally(() => process.exit(signal === "SIGINT" ? 130 : 143));
        });
      }
      const say = async (status: string) => {
        // The visible cursor must say it too: a parked agent whose canvas
        // session read as silent (or worse, "working") is exactly the lie
        // this narration exists to prevent. touchSession also keeps that
        // session alive for the whole park instead of letting it expire.
        if (session) {
          await touchSession(ctx, session.canvasId, { status, statusSource: "lifecycle" }).catch(
            () => {},
          );
        }
      };

      // Names I answer to: identity name, plus my session label if any.
      const selfNames = namesFor(ctx.actor, session?.label ?? null);

      // The flags, restated as the rule grammar core's `dispatchReason`
      // reads — the same `AgentRules` an enrolment stores, so this park and
      // the rc's dispatch apply ONE composition: mentioned / main-thread /
      // in-your-thread pierces any filter, your own ops never wake you, and
      // filters narrow the changes. `--all-ops` is the `["*"]` spelling.
      const waitRules: AgentRules | undefined = filtered
        ? { items: wantedItems, ops: wantedTypes, ...(wantedAreas.length ? { areas: wantedAreas } : {}) }
        : opts.allOps
          ? { ops: ["*"] }
          : undefined;

      // Null while the daemon is answering; the moment it stopped, otherwise.
      let offlineSince: number | null = null;
      let complained = false;

      /**
       * **The first idle point** (auto-upgrade phase 4). An agent waiting for
       * feedback is idle by definition, so this is the one moment in a
       * session when swapping the build under it costs nobody anything.
       *
       * Checked on every lap rather than once at the top, because a park lasts
       * minutes to hours and the home moves during it — a single check when
       * the park opened would miss every build cut while the agent was
       * actually waiting, which is all of them.
       *
       * It runs CONCURRENTLY with the long-poll and never blocks it. That is
       * why `installBuild` spawns instead of `spawnSync`: a synchronous npm
       * install here would stop the poll answering and stop the presence
       * heartbeat beating, and the canvas would show a frozen agent for a
       * minute as a side effect of keeping itself current.
       */
      const install = await whichInstall(path.resolve(myRoot()), ctx.home);
      // The build this park is running out of: cleanup deleting it would not
      // stop this process, it would break it mid-park.
      const parkedOn = shaOfRoot(ctx.home, myRoot());
      let upgraded: string | null = null;
      let upgrading = false;
      const considerUpgrade = () => {
        if (upgrading || upgraded) return;
        upgrading = true;
        void (async () => {
          const health = await ctx.client.healthz().catch(() => null);
          upgraded = await autoUpgrade({
            home: ctx.home,
            install,
            health,
            spec: INSTALL_SPEC,
            ...(parkedOn ? { protect: [parkedOn] } : {}),
          });
        })()
          .catch(() => {})
          .finally(() => {
            upgrading = false;
          });
      };

      try {
        await say("waiting for you…");

        for (;;) {
          considerUpgrade();
          const remaining = deadline === null ? Infinity : deadline - Date.now();
          if (remaining <= 0) {
            // Exit 2 is silence, not dismissal. Say so on the way out: an
            // agent that reads "timed out" as "we're done here" is the most
            // common way a session dies with nobody deciding to end it.
            if (upgraded) console.error(upgraded);
            console.error(
              "wait: timed out with no feedback — nobody came yet. Park again; " +
                "the session ends when the human says so, not when a wait expires.",
            );
            process.exitCode = 2;
            return;
          }
          const window = Math.max(1, Math.min(30_000, remaining === Infinity ? 30_000 : remaining));
          /**
           * **A daemon that goes away mid-park is not the end of the park.**
           *
           * This is a LONG-POLL against the local daemon — always, even for a
           * canvas whose home is elsewhere, because the CLI's one address is
           * `127.0.0.1`. So anything that restarts that daemon severs the
           * connection under a parked agent: `isocan restart`, an upgrade, a
           * laptop waking up. Before this, the fetch rejected and the whole
           * command exited 1 with `error: fetch failed` — an agent that had
           * done nothing wrong, told nothing useful, and dropped out of a
           * session it was supposed to be holding. Found the hard way: a
           * developer restarting a daemon all afternoon knocked every parked
           * agent off, and one of them wrote its own retry loop to survive.
           *
           * A connection-level failure is therefore a PAUSE, not an end. The
           * cursors are unchanged, so nothing is missed on the way back —
           * `watchLog` resumes exactly where it was, and the ops written while
           * the daemon was down are still in the log to be read.
           *
           * The deadline is still the deadline: retrying cannot outlive the
           * `--timeout` the caller asked for, so a daemon that never comes
           * back still ends the park on time rather than hanging forever.
           */
          let batch;
          try {
            batch = await ctx.client.watchLog({ cursors, waitMs: window, only: [p.id] });
            // Back after a gap: say so, and put presence back. The daemon that
            // went away took the session with it, so the canvas has been
            // showing nothing where this agent should be.
            if (offlineSince !== null) {
              const gap = Math.round((Date.now() - offlineSince) / 1000);
              console.error(`wait: daemon back after ${gap}s — still parked, nothing missed`);
              offlineSince = null;
              await say("waiting for you…");
            }
          } catch (err) {
            // The daemon ANSWERING with a refusal is a different thing
            // entirely and must not be retried into a loop — an `ApiError`
            // means somebody was there to say no. Only a connection that
            // never got an answer is a blip.
            if (err instanceof ApiError) {
              /**
               * **Withdrawn** (roles journey 3 step 2): an owner removed this
               * badge from the canvas while it was parked, and the watch
               * said so rather than falling silent. Exit 4, its own code
               * beside 2 (silence) and 3 (displaced), because the answer to
               * "what now?" is different again: do not park here again
               * unless an owner lets you back in. Presence is retracted in
               * the `finally` below, as on every other way out.
               */
              if (err.code === NOT_ADMITTED && err.reason === WITHDRAWN) {
                if (upgraded) console.error(upgraded);
                console.error(
                  `wait: ${WITHDRAWN} — ${err.message}. This park is over; do not park on ` +
                    "this canvas again unless an owner lets you back in.",
                );
                if (ctx.json) printJson({ reason: WITHDRAWN, canvasId: p.id });
                process.exitCode = 4;
                return;
              }
              /**
               * **The home took this canvas down** (operator phase 2; journey
               * 4 step 2: *Sonia's `isocan wait` exits at once with the same
               * sentence and a non-zero status, and she does not re-park*).
               *
               * The same shape as `withdrawn` above and the same exit code,
               * and both of those are deliberate: the answer to "what now?" is
               * the same one — this park is over, do not come back on your own
               * — and an agent that branched on a new number would be an agent
               * that had to be taught something to behave correctly.
               *
               * What is NOT the same is the message, and it is the home's
               * rather than this file's: `err.message` is the sentence, with
               * the date, the reason and the address to write to. Printing a
               * sentence of our own here would be the CLI explaining, to a
               * person it cannot see, an act it did not witness.
               */
              if (err.code === NOT_ADMITTED && err.reason === TAKEN_DOWN) {
                if (upgraded) console.error(upgraded);
                console.error(
                  `wait: ${TAKEN_DOWN} — ${err.message} This park is over; nothing you wrote ` +
                    "is lost, and do not park on this canvas again.",
                );
                if (ctx.json) printJson({ reason: TAKEN_DOWN, canvasId: p.id, error: err.message });
                process.exitCode = 4;
                return;
              }
              /**
               * **This badge was ended while it was parked** (operator phase
               * 4; journey 7 step 3: *his parked wait exits*). The same shape
               * and the same exit code as the two above, for the same reason:
               * this park is over and the agent must not come back on its
               * own. The message is the home's — the tombstone's sentence,
               * with the date and, when the operator ended it, the reason and
               * the address to write to. Not `withdrawn`: nobody removed this
               * badge from a canvas, it was ended everywhere at once, and the
               * next command this machine runs meets the 401 that says so.
               */
              if (err.code === NOT_ADMITTED && err.reason === ENDED) {
                if (upgraded) console.error(upgraded);
                console.error(
                  `wait: ${ENDED} — ${err.message} This park is over; this badge is not ` +
                    "recognised here any more.",
                );
                if (ctx.json) printJson({ reason: ENDED, canvasId: p.id, error: err.message });
                process.exitCode = 4;
                return;
              }
              throw err;
            }
            /**
             * **A park that outlives its daemon brings it back.**
             *
             * Retrying a dead socket forever was half a fix. It stopped the
             * park exiting on a restart, which was the reported bug — but if
             * nothing else happened to run a command, nothing ever started
             * the daemon again, and the agent sat in a silent loop looking
             * parked while hearing nothing. Which is the same failure as
             * before wearing a calmer face, and harder to notice: the first
             * version at least said `error: fetch failed`.
             *
             * Every other verb in this CLI auto-starts the daemon it needs.
             * A park is the one command that runs for minutes with no daemon
             * of its own to lean on, so it is the one that most needs to.
             * `ensureDaemon` no-ops when something is already answering, so
             * this costs a health check per retry and nothing else.
             */
            if (offlineSince === null) offlineSince = Date.now();
            await ctx.client.ensureDaemon().catch(() => {});
            // …and say it out loud, once, after long enough that a restart
            // is not worth mentioning. Silence is what made this look like a
            // healthy park; three seconds of it is a fact worth one line.
            if (!complained && Date.now() - offlineSince > 3000) {
              complained = true;
              console.error(
                "wait: the daemon stopped answering — retrying, and starting it if it is gone. " +
                  "Still parked; nothing that lands meanwhile is missed.",
              );
            }
            await new Promise((r) => setTimeout(r, 400));
            continue;
          }
          cursors = batch.cursors;
          const snaps = new Map<string, Promise<CanvasSnapshotResponse>>();
          const snapOf = (canvasId: string) => () => {
            let pending = snaps.get(canvasId);
            if (!pending) snaps.set(canvasId, (pending = ctx.client.snapshot(canvasId)));
            return pending;
          };
          const matches: WatchedLogEntry[] = [];
          let summoned = false;
          for (const entry of batch.entries) {
            const op = entry.envelope.op;
            // THE routing composition, imported (core's `dispatchReason`,
            // phase 4): self never wakes, a summons pierces any filter, a
            // change is taken when the rules ask. The snapshot is fetched
            // only when the decision needs canvas state — a comment's
            // thread, or an item filter.
            const needCanvas =
              op.type === "thread.create" ||
              op.type === "thread.reply" ||
              (waitRules?.items?.length ?? 0) > 0 ||
              (waitRules?.areas?.length ?? 0) > 0;
            const snapshot = needCanvas ? await snapOf(entry.canvasId)() : null;
            const isAgent = op.type === "thread.create" || op.type === "thread.reply"
              ? await makeWaitAgentChecker(ctx.client, snapshot)
              : undefined;
            const reason = dispatchReason(
              op,
              entry.envelope.actor.id,
              {
                actorId: ctx.actor.id,
                names: selfNames,
                rules: waitRules,
                ...(isAgent ? { isAgent } : {}),
                ...(snapshot?.joined !== undefined ? { joined: snapshot.joined } : {}),
              },
              snapshot?.canvas ?? null,
            );
            if (!reason) continue;
            if (reason !== "change") summoned = true;
            matches.push(entry);
          }
          if (matches.length > 0) {
            // Record the delivery BEFORE anything is shown or advertised: a
            // lease refusal here means another park owns this actor's cursor
            // now, and this one must vanish without emitting a single entry —
            // two parks both presenting the same comment as new is the exact
            // failure the row exists to prevent. Any other failure is fatal
            // for the same reason in mirror: a wake the row never heard about
            // would come back unmarked next time.
            if (lease) {
              try {
                await ctx.client.parkDelivered({
                  canvasId: p.id,
                  actorId: ctx.actor.id,
                  parkId: lease,
                  tip: cursors[p.id] ?? 0,
                });
              } catch (err) {
                if (err instanceof ApiError && err.code === PARK_ADOPTED_CODE) {
                  return standDown();
                }
                throw err;
              }
            }
            // Entries a previous park handed to a turn that died carry the
            // flag: the turn may already have answered them.
            const flagged =
              redeliverUpTo === null
                ? matches
                : matches.map((m) =>
                    m.seq <= redeliverUpTo ? { ...m, redelivered: true } : m,
                  );
            // A summons (a comment for me) lands presence on its canvas
            // automatically — cursor on the thread, "reading your comment…"
            // — so the canvas never goes silent between wake and first op.
            const summons = matches.find(
              (m) =>
                m.envelope.op.type === "thread.create" ||
                m.envelope.op.type === "thread.reply",
            );
            if (summons) {
              woken = await landPresence(ctx, summons, snapOf(summons.canvasId)).then(
                () => true,
                () => false,
              );
            }
            // The documented loop parks with --json, so the nudge the
            // human-readable branch prints below has to live here too —
            // otherwise the agents who follow the skill are the only ones
            // who never get told what comes next.
            if (ctx.json) {
              return printJson({
                cursors,
                entries: flagged,
                reason: summoned ? "summons" : "change",
                /**
                 * **The wake carries the upgrade** (auto-upgrade phase 4), in
                 * the same message as the feedback it woke for, because an
                 * agent reads one payload and then acts. A separate channel
                 * would be a notice nobody read. `agent-guide.md` ships inside
                 * the build, so the line tells the agent to re-read it.
                 */
                ...(upgraded ? { upgraded } : {}),
                next: summoned
                  ? "reply on the thread, then `isocan wait` again — a lap ends parked"
                  : "do the work the change asks for, then `isocan wait` again — a lap ends parked",
              });
            }
            if (upgraded) console.error(upgraded);
            for (const entry of flagged) {
              const again = entry.redelivered
                ? " (delivered before — you may already have answered; check the thread)"
                : "";
              console.log(`${describeEntry(entry)}${again}`);
              const op = entry.envelope.op;
              if (op.type === "thread.create" || op.type === "thread.reply") {
                console.log(`  → isocan comment reply ${op.threadId} "…"`);
              }
            }
            if (woken && summons) {
              console.log(
                `(your cursor already sits on that thread — it shows ` +
                  `"reading your comment…" until your next command or reply)`,
              );
            }
            return;
          }
          // Nothing matched: settle the noise so no future park re-reads it.
          // A lease refusal is the displaced park finding out; any other
          // failure is survivable — the next claim merely re-scans noise.
          if (lease) {
            try {
              await ctx.client.parkAdvance({
                canvasId: p.id,
                actorId: ctx.actor.id,
                parkId: lease,
                to: cursors[p.id] ?? 0,
              });
            } catch (err) {
              if (err instanceof ApiError && err.code === PARK_ADOPTED_CODE) {
                return standDown();
              }
            }
          }
          await say("waiting for you…"); // heartbeat between polls
        }
      } finally {
        // Woken, timed out, or thrown out by a daemon that cannot watch —
        // every way out of the loop retracts the presence it advertised.
        await stopPresence();
      }
    }),
  );

/**
 * **Standing agents** (agents-on-demand phase 2). Two spellings of one
 * machinery, and the split IS the vocabulary (decided 2026-08-30): `isocan
 * rc` is what a person types, `isocan agent` is what an agent types — same
 * verbs, different words, so who may do what is legible in what they type.
 *
 * The agent's verb is the containment: `isocan agent add` takes no --canvas
 * and no --dir, both come from where the agent already stands, so an agent
 * can only ever add an agent beside itself. Where the person's word for an
 * add is checked (decided 2026-08-30): in the open — every add is an op in
 * the log with the adding agent as author, narrated live by a running rc,
 * and withdrawal is one gesture away; a mechanical gate waits for phase 4,
 * where a summoned turn gives it something real to anchor to.
 */

/**
 * **`--listen` / `--to`, as a person types it** — `me`, `everyone`, or a
 * comma-separated list of names and ids (which may itself contain `me`).
 *
 * Resolved against the UNION of the canvases the gate is being written to,
 * not one canvas at a time, because the gate is a fact about the agent
 * rather than about a room: `listens to Dion` must mean the same person on
 * all twenty of them or it means nothing. A name that resolves nowhere is a
 * refusal naming the flag — a gate quietly written with an unresolvable
 * name is a gate that admits nobody, which is the silent failure this
 * whole feature exists to avoid.
 *
 * Returns the `listen` array to store: `["*"]` for everyone, said
 * explicitly rather than by deleting the field, so `rc listen --to
 * everyone` is legible as a decision in the op log.
 */
async function resolveListen(
  ctx: Ctx,
  canvasIds: readonly string[],
  spec: string,
  /** `--until`, already resolved to an instant — written into each name
   *  (`spellListen`) rather than beside them, so a reader that has never
   *  heard of expiry admits nobody rather than everybody. */
  until?: string | null,
): Promise<ListenEntry[]> {
  const wanted = spec
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "");
  if (wanted.length === 0) throw new Error("--listen wants somebody: `me`, `everyone`, or names");
  if (wanted.length === 1 && wanted[0]!.toLowerCase() === "everyone") return [LISTEN_ANYONE];
  if (wanted.some((w) => w.toLowerCase() === "everyone")) {
    throw new Error('"everyone" is the whole answer or none of it — it cannot be one name in a list');
  }
  // Only walked when a name actually needs resolving: `--listen me` is the
  // common case and costs nothing.
  const needsNames = wanted.some((w) => w.toLowerCase() !== "me");
  const known: { id: string; name: string }[] = [];
  if (needsNames) {
    for (const canvasId of canvasIds) {
      // The registry, not just who has written here: the person a gate names
      // is very often somebody who has done nothing on this canvas yet — the
      // owner who enrolled the agent five seconds ago, most of all.
      for (const [id, name] of actorNamesOn(await ctx.client.snapshot(canvasId))) {
        known.push({ id, name });
      }
    }
  }
  const ids: string[] = [];
  for (const who of wanted) {
    if (who.toLowerCase() === "me") {
      ids.push(ctx.actor.id);
      continue;
    }
    const hit = known.find((a) => a.id === who || a.name.toLowerCase() === who.toLowerCase());
    if (!hit) {
      throw new Error(
        `nobody on ${canvasIds.length === 1 ? "this canvas" : "these canvases"} answers to "${who}" ` +
          "— `isocan who --all` lists them; an actor id also works",
      );
    }
    ids.push(hit.id);
  }
  return [...new Set(ids)].map((id) => spellListen(id, until));
}

/** Both add verbs land here; `contained` is the agent spelling's rule. */
/**
 * The enrolment's two moves plus its records, shared by the verbs and the
 * rc's web-ask handler (agent-custody mechanism 2): claim the actor
 * first-claim on THIS machine's badge, prepare the rc half, enroll it, and
 * seed its cursor at the enrolment op. Whoever calls this is the machine that
 * answers for the agent — which is the custody design in one sentence.
 */
async function mintAndEnrol(
  ctx: Ctx,
  canvasId: string,
  name: string,
  opts: {
    cwd: string;
    harness: string | null;
    model?: string | null | undefined;
    rules?: unknown;
    say?: (line: string) => void;
    /** What one run may spend (`RcAgentRow.budget`). */
    budget?: RcAgentRow["budget"];
  },
): Promise<Actor> {
  // An actor this badge still holds under the key the name derives moves to
  // the machine key first (agent-key.ts), so re-enrolling it resumes it
  // rather than meeting its own old claim as somebody else's.
  const say = opts.say ?? ((line: string) => console.error(line));
  for (const line of keysMovedLines(await moveToMachineKeys(ctx.client, ctx.home, { only: name }))) say(line);
  // The actor is minted through the same claim everything else uses, keyed
  // per NAME on this badge by a key only this machine derives — so
  // re-enrolling Sian after a withdrawal hands the same Sian back, history
  // intact; so does enrolling Sian on a SECOND canvas from this machine
  // (standing agents, phase 1): one machine, one Sian, standing wherever she
  // is enrolled. A name worn by somebody else is
  // refused by the registry rather than silently doubled. Phase 3 rebinds the actor to
  // its adapter-born session key when a session first exists.
  const claimed = await ctx.client.claimActor({
    type: "actor.claim",
    // The SAME key the rc's injected environment will present when this
    // agent's sessions run (agent-key.ts): the mint claim IS the session
    // binding, so a CLI-added agent needs no rebinding, ever.
    sessionKey: await machineAgentKey(ctx.home, name),
    name,
  });
  const agent = claimed.envelope.actor;
  const trimmedModel = opts.model?.trim() || null;
  const enrolled = await withPreparedRcAgent(ctx.home, {
    canvasId,
    actorId: agent.id,
    name: agent.name,
    harness: opts.harness,
    ...(trimmedModel ? { model: trimmedModel } : {}),
    cwd: opts.cwd,
    sessionId: null,
    ...(opts.budget ? { budget: opts.budget } : {}),
  }, () => ctx.client.sendOp(canvasId, ctx.actor, {
    type: "agent.enroll",
    agent,
    ...(opts.rules !== undefined ? { rules: opts.rules } : {}),
  }));
  // Publishing can immediately wake the rc, so its configuration already
  // exists. Seed the durable cursor at enrolment, as before.
  await ctx.client
    .parkClaim({ canvasId, actorId: agent.id, seedAt: enrolled.seq })
    .catch(() => {});
  // **And the bench records what this machine now has** (the bench, phase 3).
  // Last, and best-effort by construction: this is the one funnel every
  // enrolment on this machine passes through, so the registry fills itself —
  // but the registry must never be able to break the act it records, so
  // `noteOnBench` cannot throw, never retries, and never creates the personal
  // canvas it would write to. A person who has never made one enrols exactly
  // as they did before phase 3.
  await noteOnBench(ctx, agent.name, { actorId: agent.id, harness: opts.harness, model: trimmedModel }, say);
  return agent;
}

async function enrolAgent(
  cmd: Command,
  name: string,
  opts: { dir?: string; harness?: string; model?: string; rules?: string; listen?: string },
  contained: boolean,
): Promise<void> {
  const ctx = await ctxOf(cmd);
  if (contained && canvasRefOf(cmd.optsWithGlobals() as { canvas?: string; project?: string }, null) !== undefined) {
    throw new Error(
      "`isocan agent add` enrolls beside itself — no --canvas. Pointing anywhere is a person's gesture: `isocan rc add`.",
    );
  }
  const p = await resolveCanvas(ctx);
  const cwd = path.resolve(opts.dir ?? process.cwd());
  // The rc half's harness: a flag (rc add), else the enrolling caller's own
  // — an agent enrolls an agent like itself — else null, "not yet said".
  const harness = opts.harness ?? ctx.harness ?? null;
  const model = opts.model?.trim() || null;
  // Re-enrolling an agent that already stands here (for instance to set
  // `--harness` or `--dir` via `rc add <name>`) must preserve its
  // existing routing rules and `listen` grant unless `--rules` or `--listen`
  // explicitly changes them.
  const snap = await ctx.client.snapshot(p.id);
  const existing = Object.values(snap.canvas.agents ?? {}).find(
    (a) => a.actor.name.toLowerCase() === name.toLowerCase(),
  );
  const handed: unknown = opts.rules !== undefined ? JSON.parse(opts.rules) : existing?.rules;
  // `--listen` is sugar over the same field `--rules` writes by hand, laid
  // ON TOP of it, so the two flags together are legible rather than a race:
  // the specific flag wins the key it names, and nothing else is touched.
  const listen = opts.listen !== undefined ? await resolveListen(ctx, [p.id], opts.listen) : undefined;
  const rules: unknown =
    listen === undefined
      ? handed
      : { ...(handed && typeof handed === "object" ? handed : {}), listen };
  const agent = await mintAndEnrol(ctx, p.id, name, { cwd, harness, model, rules });
  // Whose word will wake it, said at the moment it is decided: this
  // machine's person is its owner (owner-only summons), and with no
  // `--listen` the owner is the only one it answers.
  const person = (await readIdentity(ctx.home).catch(() => null)) ?? ctx.actor;
  const policy = answerPolicy(rulesOf(rules), { owner: person }, undefined);
  const named = policy.listen.length > 0 && !policy.listen.includes(LISTEN_ANYONE)
    ? nameResolver(snap)
    : () => undefined;
  const gate =
    policyWords(policy, (id) => (id === person.id ? person.name : named(id)), ctx.actor.id) ??
    "listens to everyone";
  if (ctx.json) {
    return printJson({
      enrolled: agent,
      canvasId: p.id,
      ...(model ? { model } : {}),
      ...(listen ? { listen } : {}),
      policy,
    });
  }
  console.log(
    `enrolled ${agent.name}${model ? ` (${model})` : ""} — answerable on "${p.title}" · ${gate}. ` +
      "A running `isocan rc` picks this up without a restart; nothing runs until something arrives." +
      (policy.listen.length === 0
        ? ` Nobody else's word wakes it — \`isocan rc listen ${agent.name} --to <names|everyone>\` widens that.`
        : ""),
  );
}

/** Both remove verbs land here — the standing goes, the history stays. */
async function withdrawAgent(cmd: Command, name: string, contained: boolean): Promise<void> {
  const ctx = await ctxOf(cmd);
  if (contained && canvasRefOf(cmd.optsWithGlobals() as { canvas?: string; project?: string }, null) !== undefined) {
    throw new Error(
      "`isocan agent remove` withdraws beside itself — no --canvas. Pointing anywhere is a person's gesture: `isocan rc remove`.",
    );
  }
  const p = await resolveCanvas(ctx);
  const snapshot = await ctx.client.snapshot(p.id);
  const agents = snapshot.canvas.agents ?? {};
  const row = Object.values(agents).find(
    (a) => a.actor.id === name || a.actor.name.toLowerCase() === name.toLowerCase(),
  );
  if (!row) {
    const standing = Object.values(agents).map((a) => a.actor.name);
    throw new Error(
      `no standing agent "${name}" on "${p.title}"` +
        (standing.length > 0 ? ` — standing here: ${standing.join(", ")}` : " — nobody is enrolled here"),
    );
  }
  await ctx.client.sendOp(p.id, ctx.actor, { type: "agent.withdraw", actorId: row.actor.id });
  await removeRcAgent(ctx.home, p.id, row.actor.id);
  if (ctx.json) return printJson({ withdrawn: row.actor, canvasId: p.id });
  console.log(
    `dismissed ${row.actor.name} — the standing is withdrawn, the history untouched.`,
  );
}

const agentCommand = program
  .command("agent")
  .description("Standing agents, spoken by an agent — add or dismiss one beside yourself")
  .addHelpText(
    "after",
    `
The agent spelling of \`isocan rc\`'s verbs, and the syntax is the
containment: no --canvas, no --dir — the agent you add lives on THIS
directory's canvas, beside you. Add one when a person asks you to; the add
is an op everyone can read, and a running \`isocan rc\` narrates it.`,
  );

agentCommand
  .command("add <name>")
  .description("Enrol an agent beside yourself — on this canvas, in this directory")
  .option("--harness <name>", "how its sessions start: claude-code, pi, codex, antigravity (default: yours, else unsaid)")
  .option("--model <id>", "pin this agent's model, spelled as its harness spells it (e.g. claude-opus-5-5) — see `isocan --agent-help agents`")
  .option("--rules <json>", "routing rules, stored as handed over (interpreted from phase 4)")
  .option("--listen <who>", "whose word wakes it besides its owner: names/ids comma-separated, or everyone (default: its owner alone — the person whose rc answers)")
  .action(
    run(async (name: string, opts: { harness?: string; model?: string; rules?: string; listen?: string }, cmd: Command) =>
      enrolAgent(cmd, name, opts, true),
    ),
  );

agentCommand
  .command("remove <name>")
  .description("Withdraw an agent's standing here — on a person's word")
  .action(run(async (name: string, _opts: unknown, cmd: Command) => withdrawAgent(cmd, name, true)));

agentCommand
  .command("rules [name]")
  .description("What an agent answers for here, and why — the routing rules, readable in one place")
  .action(
    run(async (name: string | undefined, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const snapshot = await ctx.client.snapshot(p.id);
      const agents = Object.values(snapshot.canvas.agents ?? {});
      const wanted = name
        ? agents.filter((a) => a.actor.name.toLowerCase() === name.toLowerCase() || a.actor.id === name)
        : agents;
      if (name && wanted.length === 0) throw new Error(`no standing agent "${name}" on "${p.title}"`);
      // Whose word wakes each — the answering rc's announced policy first,
      // this machine's own reading of an agent it answers for next (`gateOf`).
      const answeringNow = await ctx.client.rcAnswering(p.id).catch(() => null);
      const here = { person: await readIdentity(ctx.home).catch(() => null), rows: await readRcAgents(ctx.home), canvasId: p.id };
      const gates = new Map(
        wanted.map((a) => [a.actor.id, gateOf(a, snapshot, answeringNow?.policies, here, viewerIdOf(ctx), true)]),
      );
      if (ctx.json) {
        return printJson(
          wanted.map((a) => {
            const gate = gates.get(a.actor.id);
            return { actor: a.actor, rules: rulesOf(a.rules), ...(gate?.policy ? { policy: gate.policy } : {}) };
          }),
        );
      }
      if (wanted.length === 0) {
        console.log(`nobody is enrolled on "${p.title}"`);
        return;
      }
      for (const a of wanted) {
        const rules = rulesOf(a.rules);
        const parts: string[] = [];
        if (rules.items?.length) parts.push(`changes touching ${rules.items.join(", ")}`);
        if (rules.ops?.length) parts.push(`ops: ${rules.ops.join(", ")}`);
        // The gate is said FIRST and separately, not folded into the filter
        // list: it answers a different question (who, not what), and it is
        // the one line that explains a mention going unanswered.
        const gate = gates.get(a.actor.id)?.words ?? null;
        console.log(
          `${a.actor.name} — ${gate ? `${gate}; ` : ""}` +
            `${parts.length > 0 ? parts.join("; ") : "comments addressed to them (the default)"}`,
        );
      }
      // The standing truths, once — they hold through every rule set, and
      // "readable in one place" means the exceptions are readable too.
      console.log(
        "(always: a comment naming an agent — or landing in the Chat, or in a thread they are part of — " +
          "comes through any rule set; an agent's own ops never wake it. A gate is the exception that " +
          "outranks all of it: outside it, nothing wakes them and nothing is charged — and the gate is " +
          "its owner alone unless its owner widens it, `isocan rc listen <name> --to <names|everyone>`)",
      );
    }),
  );

/**
 * **The pointer an agent wears** (agent pointers, 30 Sep 2026: *"select an
 * emoji… so I can have a dog emoji for"* an agent).
 *
 * Not a new op: an agent's pointer IS its mark — the same `actor.setMark`
 * `identity --mark` sends for yourself, with the agent's id in it. The home
 * decides whether you may (`ownsAgent` in core): an actor this machine holds,
 * or an agent one of your own surfaces holds. The web's "Pointer" pill sends
 * exactly this op.
 */
agentCommand
  .command("mark <name> <emoji>")
  .description("Choose the emoji an agent of yours wears — on its face and as its pointer; `none` clears it")
  .action(
    run(async (name: string, emoji: string, _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const mark = parseFaceMark(emoji);
      const p = await resolveCanvas(ctx);
      const snapshot = await ctx.client.snapshot(p.id);
      const wanted = name.trim();
      // Standing agents first — the roster a person reads — then anybody the
      // canvas has a name for, which is where a session agent that was never
      // enrolled is found. An id always works.
      const known = [
        ...Object.values(snapshot.canvas.agents ?? {}).map((a) => a.actor),
        ...[...actorNamesOn(snapshot)].map(([id, known]) => ({ id, name: known })),
      ];
      const agent = known.find((a) => a.id === wanted || a.name.toLowerCase() === wanted.toLowerCase());
      if (!agent) {
        throw new Error(
          `nobody on "${p.title}" answers to "${name}" — \`isocan who --all\` lists them; an actor id also works`,
        );
      }
      try {
        await ctx.client.sendOp(null, ctx.actor, { type: "actor.setMark", actorId: agent.id, mark });
      } catch (err) {
        if (!(err instanceof ApiError) || err.code !== "not-your-actor") throw err;
        throw new Error(
          `${agent.name} is not yours to mark — only its owner can: the person whose own machine ` +
            "enrolled it, or the agent itself (`isocan identity --mark`)",
        );
      }
      if (ctx.json) return printJson({ actor: agent, mark });
      console.log(
        mark === null
          ? `${agent.name} wears its initial again, and its pointer is the robot every agent gets`
          : `${agent.name} now wears ${mark} — on its face, and as its pointer`,
      );
    }),
  );

program
  .command("harness")
  .description("Which coding harnesses this machine can run agents on, and the default")
  .addHelpText(
    "after",
    `
A fact about this machine, read without a daemon: every harness isocan
knows — builtin, or declared in ~/.isocan/config.json under acpAdapters or
harnessVars — with whether its executable is on the PATH, where the rc
would get its ACP bridge, whether it could run here, whether a model
pinned with \`--model\` reaches it (a harness with no door for one runs its
own default), and which one an agent enrolled with no harness named runs
on. --json adds \`runnable\` and \`pinsModel\` fields so an agent presenting
the choice need not derive them.`,
  )
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const home = paths.isocanHome();
      const scan = await scanHarnesses(home);
      const sandbox = await scanSandbox(home);
      if ((cmd.optsWithGlobals() as { json?: boolean }).json) {
        return printJson({
          harnesses: scan.rows,
          default: scan.default?.name ?? null,
          source: scan.source,
          ...(scan.ignored ? { ignored: scan.ignored } : {}),
          // What a fenced rc would hold with here, or why it could not —
          // read before offering `--sandbox` to a person, the same way
          // `runnable` is read before offering a harness.
          sandbox: { can: sandbox.can, engine: sandbox.engine, ...(sandbox.why ? { why: sandbox.why } : {}) },
        });
      }
      printTable(
        scan.rows.map((r) => ({
          harness: r.name,
          installed: r.installed === null ? "?" : r.installed ? "yes" : "no",
          adapter: r.adapter ?? "none",
          runnable: r.runnable ? "yes" : "no",
          model: r.pinsModel ? "pins" : "own",
          default: r.default ? "yes" : "",
        })),
      );
      console.log(scan.default ? defaultLine(scan) : noDefaultLine(scan));
      console.log(
        sandbox.can
          ? `a fenced rc would hold with srt on ${sandbox.engine} (\`isocan rc --sandbox\`)`
          : `this machine cannot fence an adapter: ${sandbox.why}`,
      );
    }),
  );

const rcCommand = program
  .command("rc")
  .description("Answer for this canvas's enrolled agents — a person's long-running command")
  .addHelpText(
    "after",
    `
Bare \`isocan rc\` takes no arguments: the directory's binding supplies the
canvas, the enrolment records supply the roster. Starting it spawns nothing
— it enables. It narrates events as they happen (an enrolment, a
withdrawal, a summons); the roster is read where rosters are read,
\`isocan who\`. Ctrl-C stops answering for everyone; the enrolments survive
to its next start.

An agent enrolled without a harness named runs on this machine's default:
the only harness installed here, or the one \`--default-harness <name>\` picked
(kept in ~/.isocan/config.json as defaultHarness). With two installed and
none picked, a terminal start asks; a start with no terminal refuses and
names the flag. \`isocan harness\` prints what is installed and runnable.

A summoned agent's environment is a list, not your shell: what a process
needs (PATH, HOME, locale, proxies), isocan's own variables, and each
vendor's namespace (ANTHROPIC_*, CLAUDE_*, OPENAI_*, CODEX_*, GEMINI_*, PI_*).
Anything else you export stays behind. A harness that needs more is named
once in ~/.isocan/config.json: {"adapterEnv": ["MY_VAR", "MY_PREFIX_*"]}.
Permission prompts are answered for the one call only; an option that
would outlast the turn (a standing rule, a mode switch) is refused and said.

Whose word starts a turn is yours to say, because the turn spends your
tokens here: an agent answers only you (and anything this machine speaks
as) until you widen it — \`isocan rc listen <name> --to <names|everyone>\`.
Somebody else's mention is answered in its thread by isocan, naming you and
that command; nothing starts and nothing counts against the ceiling. The rc
tells the canvas whose word each agent takes, so the tray and \`isocan who\`
can say it before anybody asks.

--sandbox goes further and fences the adapter from outside the harness, so
the limit holds whatever the harness does: it writes only its own directory,
~/.isocan and /tmp, reads nothing else of your home, and reaches only this
daemon and its harness's API. It needs srt on the PATH (npm i -g
@anthropic-ai/sandbox-runtime) and, on Linux, bubblewrap and socat; asking
for a fence this machine cannot build is refused rather than run open.
{"sandbox": true} in ~/.isocan/config.json is the standing answer, and
--unsandboxed overrides it. sandboxDomains, sandboxRead and sandboxWrite
there add what the derived policy cannot know. \`isocan harness\` says
whether this machine could fence at all.

An agent never starts an rc — inside a harness session this refuses, and
the agent's spelling of the verbs is \`isocan agent\`.`,
  );

rcCommand
  .command("add <name>")
  .description("Enrol an agent — the person's point-anywhere form")
  .option("--dir <path>", "the agent's working directory (default: here)")
  .option("--harness <name>", "how its sessions start: claude-code, pi, codex, antigravity (default: yours, else unsaid)")
  .option("--model <id>", "pin this agent's model, spelled as its harness spells it (e.g. claude-opus-5-5) — see `isocan --agent-help agents`")
  .option("--rules <json>", "routing rules, stored as handed over (interpreted from phase 4)")
  .option("--listen <who>", "whose word wakes it besides its owner: names/ids comma-separated, or everyone (default: its owner alone — the person whose rc answers)")
  .action(
    run(async (name: string, opts: { dir?: string; harness?: string; model?: string; rules?: string; listen?: string }, cmd: Command) =>
      enrolAgent(cmd, name, opts, false),
    ),
  );

/**
 * **`isocan rc listen <name> --to <who>` — the gate, changed everywhere at
 * once** (the sheepdog design's *"whom it listens to"*, on the machine's
 * own agents).
 *
 * The gate lives in canvas state, on the enrolment, because a person who
 * mentions an agent that will not answer them must be able to SEE why —
 * the design's first failure mode is a silent gate, and a machine-local
 * setting is silent by construction. But a gate is a fact about the AGENT,
 * not about a room, so a person must never have to type it twenty times:
 * this verb writes the same gate to every canvas the agent stands on, and
 * `--canvas` narrows it to one when that is really what was meant.
 *
 * What it is NOT: the sheepdog's on/off switch. That one is flipped from a
 * phone, in a hurry, and N ops with a failure in the middle would leave a
 * pet half asleep — which is exactly why the design puts it in a kennel
 * record at the home rather than on the enrolments. `listen` changes
 * rarely and reads on every surface, so the enrolment is the right home
 * for it and the wrong home for the switch.
 *
 * **Since owner-only summons (11 Sep 2026) this is how an agent is WIDENED.**
 * With nothing written, an agent answers only the person whose rc runs it;
 * `--to` adds people, `--to everyone` makes it a team's agent, `--to me`
 * puts it back. The rc honours the gate only when its owner wrote it, so
 * this verb is the person's and refuses inside a harness session, like bare
 * `isocan rc`: consent to spend somebody's tokens is not an agent's to give.
 */
rcCommand
  .command("listen <name>")
  .description("Whose word wakes an agent — read it, or widen or narrow it everywhere they stand")
  .option("--to <who>", "names/ids comma-separated, everyone, or me (only you — the default); omit to read what stands")
  .option(
    "--until <when>",
    "how long the grant lasts: tonight, 7d, 24h, a date, or never (the default — it stands until you change it)",
  )
  .addHelpText(
    "after",
    `
An agent answers only its owner — the person whose \`isocan rc\` runs it,
since a summoned turn spends that person's tokens on that person's machine —
and the agents that person's machine speaks as. Nobody else's word wakes it
until the owner says so here. A mention from outside the gate is answered in
its thread by isocan, saying whose word the agent takes and this command.

Without --to this reads: one line per canvas this machine's records say the
agent stands on, and what its gate says there. With --to it writes the same
gate to all of them, so a gate cannot mean two things in two rooms.

Outside the gate nothing happens at all: an op from somebody it does not
admit is not a summons, is not a change, and is never counted against the
agent's hourly ceiling. A mention pierces every other filter; it does not
pierce this one.

A grant may run out. \`--until\` writes how long beside the name it grants
to; when it lapses the agent refuses in the same words as a gate that never
had it, plus one saying it lapsed, and the gate is back where it was with
nobody having to remember. Without --until a grant stands until you change
it.

  isocan rc listen Scout --to Usama         you and Usama
  isocan rc listen Scout --to everyone      anyone admitted here — a team's agent
  isocan rc listen Scout --to me            only you again (the default)
  isocan rc listen Scout --to Usama --until 7d       a week, then it lapses
  isocan --canvas <ref> rc listen Scout --to Usama    one canvas only`,
  )
  .action(
    run(async (name: string, opts: { to?: string; until?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      if (opts.until !== undefined && opts.to === undefined) {
        throw new Error("`--until` says how long a grant lasts — it wants a `--to` to grant");
      }
      if (opts.to !== undefined && (await harnessSessions(ctx.home)).length > 0) {
        throw new Error(
          "`isocan rc listen --to` is the owner's gesture — it decides whose word may spend their tokens — and " +
            "this is a harness session. Tell the person the command; reading (no --to) is fine from here.",
        );
      }
      const person = (await readIdentity(ctx.home).catch(() => null)) ?? ctx.actor;
      const pointed = canvasRefOf(cmd.optsWithGlobals() as { canvas?: string; project?: string }, null) !== undefined;
      // Where this agent stands, from the machine's own records — the same
      // set `rc --all` answers on. Pointing at one canvas narrows it, for
      // the person who really does want one room to differ.
      const rows = (await readRcAgents(ctx.home)).filter(
        (r) => r.name.toLowerCase() === name.toLowerCase(),
      );
      const canvasIds = pointed ? [(await resolveCanvas(ctx)).id] : [...new Set(rows.map((r) => r.canvasId))];
      if (canvasIds.length === 0) {
        throw new Error(
          `this machine has no enrolment for "${name}" — \`isocan rc add ${name}\` stands one up, ` +
            "and only the machine that answers for an agent can speak for its gate",
        );
      }
      const canvases = await ctx.client.listCanvases();
      const titleOf = (id: string) => canvases.find((c) => c.id === id)?.title ?? id;

      if (opts.to === undefined) {
        const read: {
          canvas: string;
          canvasId: string;
          listens: string;
          until?: string;
          policy?: RcPolicy;
        }[] = [];
        const allRows = await readRcAgents(ctx.home);
        for (const canvasId of canvasIds) {
          const snapshot = await ctx.client.snapshot(canvasId);
          const record = Object.values(snapshot.canvas.agents ?? {}).find(
            (a) => a.actor.name.toLowerCase() === name.toLowerCase(),
          );
          // Read as this machine's rc reads it — the owner is this machine's
          // person — so what is printed here is what a summons will meet.
          const gate = record
            ? gateOf(record, snapshot, undefined, { person, rows: allRows, canvasId }, viewerIdOf(ctx), true)
            : null;
          // How long each named grant has left, beside the gate rather than
          // inside its words: `policyWords` is the one wording every surface
          // shares, and a timed grant nobody can SEE is the silent gate in a
          // slower form — it lapses and the person is left guessing.
          const timed = listenGrants(gate?.policy?.listen)
            .filter((g) => g.until !== undefined)
            .map((g) => `${nameResolver(snapshot)(g.id) ?? g.id} ${untilWords(g.until!)}`)
            .join(", ");
          read.push({
            canvas: titleOf(canvasId),
            canvasId,
            listens: record ? (gate?.words ?? "everyone") : "— not enrolled here",
            ...(timed ? { until: timed } : {}),
            ...(gate?.policy ? { policy: gate.policy } : {}),
          });
        }
        if (ctx.json) return printJson(read);
        return printTable(
          read.map((r) => ({ canvas: r.canvas, listens: r.listens, ...(r.until ? { until: r.until } : {}) })),
        );
      }

      const until = opts.until === undefined ? null : listenUntil(opts.until);
      const listen = await resolveListen(ctx, canvasIds, opts.to, until);
      const written: string[] = [];
      for (const canvasId of canvasIds) {
        const snapshot = await ctx.client.snapshot(canvasId);
        const record = Object.values(snapshot.canvas.agents ?? {}).find(
          (a) => a.actor.name.toLowerCase() === name.toLowerCase(),
        );
        if (!record) continue;
        // Re-enrolment updates the record in place (`agent.enroll`), so the
        // gate rides the op everybody already reads. The other rule keys are
        // carried through untouched: this verb owns one key.
        await ctx.client.sendOp(canvasId, ctx.actor, {
          type: "agent.enroll",
          agent: record.actor,
          rules: { ...rulesOf(record.rules), listen },
        });
        written.push(titleOf(canvasId));
      }
      const policy = answerPolicy({ listen }, { owner: person }, undefined);
      const firstNames = nameResolver(await ctx.client.snapshot(canvasIds[0]!));
      const gate =
        policyWords(policy, (id) => (id === person.id ? person.name : firstNames(id)), viewerIdOf(ctx)) ??
        "listens to everyone";
      if (ctx.json) return printJson({ agent: name, listen, canvases: written, policy });
      if (written.length === 0) {
        throw new Error(
          `"${name}" has rc records here but no standing on ${canvasIds.length === 1 ? "that canvas" : "any of those canvases"} — ` +
            "the home half is the authority, and `isocan rc` reaps records it no longer backs",
        );
      }
      console.log(
        `${name} ${gate}${until ? ` ${untilWords(until)}` : ""} — on ${written.length} canvas${written.length === 1 ? "" : "es"} (${written.join(", ")}). ` +
          "A running `isocan rc` reads this on its next lap; nothing needs restarting.",
      );
    }),
  );

rcCommand
  .command("remove <name>")
  .description("Withdraw an agent's standing on this canvas")
  .action(run(async (name: string, _opts: unknown, cmd: Command) => withdrawAgent(cmd, name, false)));

rcCommand
  .command("turn <name> <prompt...>")
  .description("Start one turn in an enrolled agent and read its stopReason (phase 3 plumbing)")
  .addHelpText(
    "after",
    `
The machinery dispatch (phase 4) will drive on a summons, driven by hand:
spawn the agent's ACP adapter, resume its session (or start one), send the
prompt, narrate the turn, print the stopReason. The session survives this
process — the resume handle is stored in the enrolment's rc half, and a
handle that fails to load twice is replaced by a fresh session rather than
an error. Adapters: claude-code, pi, codex and antigravity ship known — each
the ACP registry's current bridge, fetched on first use (Antigravity's is a
300 MB binary and wants GEMINI_API_KEY); others are declared in
~/.isocan/config.json as {"acpAdapters": {"<harness>": ["cmd", "arg"]}}.

--sandbox fences the adapter the way a fenced rc does, which is the way to
try a policy against one agent before starting an rc with it.`,
  )
  .option("--sandbox", "fence the adapter: its own directory, ~/.isocan, /tmp, this daemon and its harness's API")
  .option("--codex-sandbox", "opt in to Codex tool sandboxing; exact daemon host and configured domains, no escalation")
  .option("--unsandboxed", "run the adapter with your own reach, overriding config.json's sandbox")
  .action(
    run(async (name: string, promptWords: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      // A person's verb, like bare rc: an agent puppeting another agent's
      // turns is not a gesture this phase grants.
      if ((await harnessSessions(ctx.home)).length > 0) {
        throw new Error(
          "`isocan rc turn` is a person's verb, and this is a harness session — an agent reaches " +
            "another agent by commenting, not by driving its turns.",
        );
      }
      const p = await resolveCanvas(ctx);
      const snapshot = await ctx.client.snapshot(p.id);
      const record = Object.values(snapshot.canvas.agents ?? {}).find(
        (a) => a.actor.name.toLowerCase() === name.toLowerCase() || a.actor.id === name,
      );
      if (!record) throw new Error(`no standing agent "${name}" on "${p.title}"`);
      // The rc half: where and how. Missing (a web add, no rc ever parked
      // here) means this process supplies them, the same adoption the
      // parked rc makes.
      let row = (await readRcAgents(ctx.home)).find(
        (r) => r.canvasId === p.id && r.actorId === record.actor.id,
      );
      if (!row) {
        row = {
          canvasId: p.id,
          actorId: record.actor.id,
          name: record.actor.name,
          harness: null,
          cwd: process.cwd(),
          sessionId: null,
        };
        await upsertRcAgent(ctx.home, row);
      }
      const spec = await adapterFor(ctx.home, row.harness, process.env, row.model);
      if (!spec) {
        throw new Error(
          row.harness === null
            ? `${record.actor.name} named no harness, and ${noDefaultLine(await scanHarnesses(ctx.home))}`
            : `no ACP adapter is known for harness "${row.harness}" — declare one in ~/.isocan/config.json: ` +
                `{"acpAdapters": {"${row.harness}": ["command", "arg"]}}`,
        );
      }
      // The binding: make the machine badge answer for the enrolled actor
      // under the key the injected environment presents. For a CLI-added
      // agent this is the mint claim resuming (a no-op); for a web-added
      // one it is the one rebinding the spike showed is needed.
      const agentKey = await machineAgentKey(ctx.home, record.actor.name);
      await ctx.client.claimActor({
        type: "actor.claim",
        sessionKey: agentKey,
        as: record.actor.id,
      });

      // The fence, if this machine was asked for one (`sandbox.ts`). The
      // line still names the harness's own command: what the person wants to
      // read is which bridge started, with what is holding it beside it.
      // `optsWithGlobals`, not this command's own options: `rc` declares
      // --sandbox too, and commander gives a flag to the ancestor that
      // declares it — so `rc turn --sandbox` lands on the parent and this
      // command's own opts come through empty.
      const fence = await fenceSpec(
        ctx,
        spec,
        row,
        await sandboxAsked(ctx.home, cmd.optsWithGlobals() as { sandbox?: boolean; unsandboxed?: boolean }),
        await codexSandboxAsked(ctx.home, cmd.optsWithGlobals() as { codexSandbox?: boolean; unsandboxed?: boolean }),
      );
      console.error(
        rcLine(
          "",
          `${record.actor.name} · starting ${spec.harness} (${spec.command})${fenceNote(fence)} in ${row.cwd}`,
        ),
      );
      const agent = await AcpAgentProcess.spawn(fence.spec, {
        cwd: row.cwd,
        env: adapterEnv(p.id, agentSessionOf(agentKey), { pass: await passedEnv(ctx.home), keys: await storedAgentKeys(ctx.home) }),
      });
      try {
        const session = await agent.ensureSession(row.cwd, row.sessionId);
        console.error(
          rcLine(
            "",
            session.resumed
              ? `${record.actor.name} · session ${session.sessionId} resumed`
              : `${record.actor.name} · session ${session.sessionId} started${row.sessionId ? " (the stored one would not load — rebuilt)" : ""}`,
          ),
        );
        await setRcSessionId(ctx.home, p.id, record.actor.id, session.sessionId);
        const turn = await agent.prompt(session.sessionId, promptWords.join(" "), (event) => {
          if (event.kind === "chunk" && event.text) process.stdout.write(event.text);
          else if (event.kind === "tool") console.error(rcLine("", `${record.actor.name} · tool ${event.detail}`));
          else if (event.kind === "permission") console.error(rcLine("", `${record.actor.name} · permission ${event.detail}`));
        });
        process.stdout.write("\n");
        console.error(rcLine("", `${record.actor.name} · turn ended — ${turn.stopReason}`));
        if (turn.stopReason !== "end_turn") process.exitCode = 1;
      } finally {
        agent.close();
      }
    }),
  );

/**
 * **What every room of one rc shares** (standing agents, phase 2). One
 * process holds and cursors on every canvas its rows name; what must NOT
 * be per canvas lives here. The ceiling and the cycle guard are per AGENT —
 * one Percy on six canvases is one Percy's twelve turns an hour, not six
 * times a budget nobody approved — so the guard state is keyed by actor and
 * handed to every room. The ACP session is per agent too: a summons on any
 * canvas resumes the same conversation, with `ISOCAN_CANVAS` saying which
 * canvas asked. Auto-upgrade runs once for the process, and Ctrl-C stands
 * every announcement down.
 */
interface Fence {
  spec: AdapterSpec;
  /** What holds this agent in: srt around a local adapter, Codex's own
   * sandbox, or nothing. */
  holding: "srt" | "codex" | null;
}

/**
 * **The fence, applied to one spawn** (`sandbox.ts`). Both dispatch paths —
 * a person's `rc turn` and a summons — come through here, so there is no
 * door that fences and no door that forgets. Asked for and not buildable is
 * a refusal, said in the words of what is missing.
 */
async function fenceSpec(
  ctx: Ctx,
  spec: AdapterSpec,
  row: RcAgentRow,
  asked: boolean,
  nativeCodex = false,
): Promise<Fence> {
  if (asked && nativeCodex) throw new Error("Choose --sandbox or --codex-sandbox; nested fences are not supported");
  if (nativeCodex && spec.harness === "codex") return { spec: await codexSandboxSpec(spec, ctx.home, ctx.client.base), holding: "codex" };
  if (!asked) return { spec, holding: null };
  const scan = await scanSandbox(ctx.home);
  if (!scan.can) throw new Error(noSandboxLine(scan));
  const policy = await policyFor({
    cwd: row.cwd,
    home: ctx.home,
    daemon: ctx.client.base,
    harness: spec.harness,
    sandboxRoot: scan.root,
    npx: spec.command === "npx" || spec.command.endsWith("/npx"),
  });
  const file = await writeSandboxSettings(ctx.home, `${row.canvasId}-${row.actorId}`, policy);
  return { spec: wrapSpec(spec, scan, file), holding: "srt" };
}

/** The spawn line's fence marker, so a person never has to infer which
 * boundary a turn is running behind. */
function fenceNote(fence: Fence): string {
  return fence.holding === "codex" ? ", Codex workspace sandbox (escalation refused)" : fence.holding === "srt" ? ", fenced" : "";
}

interface RcShared {
  rooms: number;
  /** Whether adapters are fenced — resolved once at start, so a refusal
   * lands before anything parks rather than at the first summons. */
  sandbox: boolean;
  codexSandbox: boolean;
  /**
   * What the rooms keep across one another (`RoomState`): the guards per
   * agent, the session handle per agent, and whose word each agent's latest
   * turn carries (owner-only summons) — per agent across rooms, so one Percy
   * on six canvases is one budget and one conversation — and what each room
   * has said. A `Map`, so nothing survives a restart, as before the room was
   * a module.
   */
  state: RoomState;
  /** Whether `--announce` asked for arrivals in the Chat for every agent this
   * run; otherwise `config.json`'s `rcAnnounce` decides per room (off when
   * absent). */
  announce: boolean;
  upgrade: { upgrading: boolean; upgraded: string | null };
  standDowns: (() => Promise<void>)[];
}

/**
 * The door (phase 2, decided at the door): `isocan rc --all` — an explicit
 * word, because a bare `rc` in an unbound directory doing something large by
 * default is what the on-demand rule frowns on. Every canvas this machine's
 * enrolment records name, plus the bound one if there is one; a canvas the
 * records name that the home no longer has is said and skipped.
 *
 * **And every canvas an agent this machine holds was brought to** (pets
 * phase 1): the same look the running rc repeats (`rc-discover.ts`), once
 * here, so a restart finds a canvas it was only ever invited to.
 */
async function rcRooms(ctx: Ctx, bound: Canvas | null, look: RcLook): Promise<Canvas[]> {
  const canvases = await ctx.client.listCanvases();
  const wanted = new Set((await readRcAgents(ctx.home)).map((row) => row.canvasId));
  if (bound) wanted.add(bound.id);
  const rooms: Canvas[] = [];
  for (const id of wanted) {
    const canvas = canvases.find((c) => c.id === id);
    if (canvas) rooms.push(canvas);
    else console.log(`rc: the records name ${id}, which this home no longer has — skipped`);
  }
  const found = await lookForInvites(ctx, canvases, look);
  for (const canvas of decide(found, new Set(rooms.map((c) => c.id)), bound?.id ?? null).open) rooms.push(canvas);
  return rooms;
}

/** What the looks keep between them (`survey` in `rc-discover.ts`). */
interface RcLook {
  stamps: Map<string, string>;
  held: string;
}

/** One look at the home: which canvases have an agent this machine holds
 * standing on them, read only where something moved since the last. */
async function lookForInvites(ctx: Ctx, canvases: Canvas[], look: RcLook) {
  const [bindings, rows] = await Promise.all([ctx.client.actorBindings().catch(() => []), readRcAgents(ctx.home)]);
  const held = heldAgents(bindings, rows, ctx.actor.id);
  return survey(canvases, held, look, async (id) => (await ctx.client.snapshot(id).catch(() => null))?.canvas.agents ?? null);
}

rcCommand
  .option("--all", "answer on every canvas this machine's enrolments name, not only this directory's — and, while running, any its agents are brought to")
  .option("--default-harness <name>", "the harness agents that named none run on — kept as config.json's defaultHarness")
  .option("--sandbox", "fence every adapter: its own directory, ~/.isocan, /tmp, this daemon and its harness's API")
  .option("--codex-sandbox", "opt in to Codex tool sandboxing; exact daemon host and configured domains, no escalation")
  .option("--unsandboxed", "run adapters with your own reach, overriding config.json's sandbox")
  .option("--announce", "also say in the Chat when an agent arrives, comes back or steps away (config.json's rcAnnounce: true, always)")
  .action(
  run(async (opts: { all?: boolean; defaultHarness?: string; sandbox?: boolean; unsandboxed?: boolean; codexSandbox?: boolean; announce?: boolean }, cmd: Command) => {
    const ctx = await ctxOf(cmd);
    /**
     * The user/agent divide, enforced (the naming door's residue, decided
     * 2026-08-30): an rc inside a harness session would block the tool call
     * until the harness kills it, while standing up a parent-of-agents no
     * person started. The divide lives in the vocabulary; this is the
     * vocabulary holding.
     */
    const sessions = await harnessSessions(ctx.home);
    if (sessions.length > 0) {
      throw new Error(
        "`isocan rc` is a person's verb, and this is a harness session — a bare rc here would block " +
          "this turn until the harness kills it. Your spelling of its verbs is `isocan agent`.",
      );
    }
    const look: RcLook = { stamps: new Map(), held: "" };
    const bound = opts.all ? await resolveCanvas(ctx).catch(() => null) : null;
    const rooms = opts.all ? await rcRooms(ctx, bound, look) : [await resolveCanvas(ctx)];
    if (rooms.length === 0) {
      throw new Error("`isocan rc --all` found no canvas to answer on — nothing is enrolled from this machine yet (`isocan rc add <name>` on a bound canvas)");
    }
    await settleDefaultHarness(ctx, rooms, opts.defaultHarness);
    // This badge's agents still claimed under the key their names derive
    // move to this machine's own keys (agent-key.ts) before any room claims
    // under them. Quiet when there is nothing to move.
    const moved = await moveToMachineKeys(ctx.client, ctx.home).catch((err: Error) => {
      console.log(`rc: could not move agents to this machine's own keys — ${err.message}`);
      return null;
    });
    if (moved) for (const line of keysMovedLines(moved)) console.log(`rc: ${line}`);
    /**
     * The fence, settled before anything parks — and refused here if it was
     * asked for and cannot be built, because a machine missing `bwrap`
     * discovered at the first summons is an agent already running unfenced.
     */
    const fence = await sandboxAsked(ctx.home, opts);
    const nativeCodex = await codexSandboxAsked(ctx.home, opts);
    if (fence && nativeCodex) throw new Error("Choose --sandbox or --codex-sandbox; nested fences are not supported");
    const sandboxScan = await scanSandbox(ctx.home);
    if (fence && !sandboxScan.can) throw new Error(noSandboxLine(sandboxScan));
    // Only when it holds: the start stays three lines otherwise (see
    // `sandboxLine`), and `isocan harness` is where "could this machine
    // fence?" is answered.
    if (fence) console.log(`rc: ${sandboxLine(sandboxScan)}`);
    const shared: RcShared = {
      rooms: rooms.length,
      sandbox: fence,
      codexSandbox: nativeCodex,
      state: rollMemory(ctx.home, mapState()),
      announce: opts.announce === true,
      upgrade: { upgrading: false, upgraded: null },
      standDowns: [],
    };
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      process.once(signal, () => {
        void Promise.all(shared.standDowns.map((down) => down())).finally(() =>
          process.exit(signal === "SIGINT" ? 130 : 143),
        );
      });
    }
    if (rooms.length > 1) console.log(`rc: answering on ${rooms.length} canvases — one process, one budget per agent`);
    // A room that fails ends the rc, as when every room was one `Promise.all`;
    // a room that is closed (below) just stops.
    let fail: (err: unknown) => void = () => {};
    const failed = new Promise<never>((_, reject) => {
      fail = reject;
    });
    const parked = new Map<string, () => Promise<void>>();
    const open = (p: Canvas) => {
      parked.set(p.id, async () => {});
      runRcRoom(ctx, p, shared, (close) => {
        if (parked.has(p.id)) parked.set(p.id, close);
      }).catch(fail);
    };
    for (const p of rooms) open(p);
    /**
     * **The rc hears invites** (pets phase 1). Only under `--all`: a plain
     * `rc` answers for one canvas, the directory's, and its room already
     * takes up whoever is brought there. Every `discoverEvery()` it looks
     * again; a canvas an agent it holds was brought to gets a room, said in
     * the words the start uses, and a room where nobody it holds stands any
     * more is closed — what a restart would do, since the room's own reap
     * took its rows. A look that fails is said and tried again next time.
     */
    if (opts.all) {
      void (async () => {
        for (;;) {
          await new Promise((resolve) => setTimeout(resolve, discoverEvery()));
          try {
            const found = await lookForInvites(ctx, await ctx.client.listCanvases(), look);
            const { open: opening, close } = decide(found, new Set(parked.keys()), bound?.id ?? null);
            for (const id of close) {
              const stop = parked.get(id);
              parked.delete(id);
              console.log(rcLine("", `no longer answering on "${found.get(id)!.canvas.title}" — nobody this machine holds stands there now`));
              await stop?.();
            }
            for (const p of opening) {
              shared.rooms += 1;
              open(p);
            }
          } catch (err) {
            console.log(rcLine("", `could not look for canvases to answer on — ${(err as Error).message} (trying again)`));
          }
        }
      })();
    }
    await failed;
  }),
);

/**
 * **What an unnamed harness means here, settled before anything parks**
 * (see `harnesses.ts`). The scan is narrated every start, in one line. A
 * decision is asked for only when one is NEEDED — an enrolled agent on one
 * of these canvases has no harness named — and only where somebody can
 * answer: a terminal asks; a launchd start refuses and names the flag,
 * because a guess in a log is the silent wrong harness with a different
 * face. `--harness` answers either way, and the answer is kept.
 */
async function settleDefaultHarness(ctx: Ctx, rooms: Canvas[], flag: string | undefined): Promise<void> {
  let scan = await scanHarnesses(ctx.home);
  if (flag !== undefined) {
    const pick = scan.rows.find((r) => r.name === flag);
    if (!pick?.runnable) {
      const runnable = scan.rows.filter((r) => r.runnable).map((r) => r.name);
      throw new Error(
        `--default-harness ${flag}: ${pick ? "not runnable here" : "not a harness this machine knows"}` +
          (runnable.length > 0 ? ` — runnable: ${runnable.join(", ")}` : " — nothing is") +
          " (`isocan harness` lists them)",
      );
    }
    await setDefaultHarness(ctx.home, flag);
    scan = await scanHarnesses(ctx.home);
  }
  if (scan.default) {
    console.log(`rc: ${defaultLine(scan)}`);
    return;
  }
  // Nothing settled it. Is a decision needed — any agent here with no
  // harness named (a row saying null, or no row yet: the web's adds)?
  const rows = await readRcAgents(ctx.home);
  const unnamed: string[] = [];
  for (const p of rooms) {
    const roster = (await ctx.client.snapshot(p.id)).canvas.agents ?? {};
    for (const record of Object.values(roster)) {
      const row = rows.find((r) => r.canvasId === p.id && r.actorId === record.actor.id);
      if (!row || row.harness === null) unnamed.push(record.actor.name);
    }
  }
  if (unnamed.length === 0) {
    const runnable = scan.rows.filter((r) => r.runnable).length;
    if (runnable > 0) console.log(`rc: ${noNeedLine(scan)}`);
    else console.log(`rc: ${noDefaultLine(scan)}`);
    return;
  }
  const runnable = scan.rows.filter((r) => r.runnable).map((r) => r.name);
  const who = unnamed.length === 1 ? unnamed[0]! : `${unnamed.length} agents (${unnamed.join(", ")})`;
  if (runnable.length < 2 || !process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(`${who} named no harness, and ${noDefaultLine(scan)}`);
  }
  console.log(`rc: ${who} named no harness, and ${runnable.length} are runnable here. Which should such agents run on?`);
  runnable.forEach((name, i) => console.log(`  ${i + 1}. ${name}`));
  const readline = await import("node:readline/promises");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      const answer = (await rl.question(`rc: harness [1-${runnable.length}]: `)).trim();
      const chosen = runnable[Number(answer) - 1] ?? runnable.find((n) => n === answer);
      if (chosen) {
        await setDefaultHarness(ctx.home, chosen);
        console.log(`rc: ${defaultLine(await scanHarnesses(ctx.home))}`);
        return;
      }
    }
  } finally {
    rl.close();
  }
}

/**
 * **One shape for every rc line** (#82). The log used to be prompts and raw
 * adapter lines side by side, every one prefixed `rc:` — a word that said
 * nothing, since nothing else writes to this terminal. Now: a clock, the
 * room when there is more than one, and `who · what` for anything an agent
 * did, so a turn's lines read as one story even when two agents interleave.
 */
function rcLine(tag: string, text: string): string {
  return `${new Date().toTimeString().slice(0, 8)}  ${tag ? `${tag} ` : ""}${text}`;
}

/**
 * **The laptop's host of the room** (docs/projects/room/design.md). One
 * canvas's whole rc is `runRoom` in `@isocan/rc` now — holds, cursors,
 * dispatch, narration — and this builds what it runs over from `ctx`, sharing
 * with sibling rooms only what `RcShared` says. What stays here, by name: the
 * upgrade window, the sandbox fence, the harness scan, the session pointer
 * file loaned to the agent's own CLI, and the daemon restart. Never returns.
 */
async function runRcRoom(
  ctx: Ctx,
  p: Canvas,
  shared: RcShared,
  opened?: (close: () => Promise<void>) => void,
): Promise<never> {
  const tag = shared.rooms > 1 ? `[${p.title}]` : "";
  const print = (line: string) => console.log(rcLine(tag, line));
  const rcCwd = process.cwd();
  /** The limits (on-demand phase 5): a ceiling on turns per agent per hour,
   * and a bound on agent-to-agent chains. `config.json`'s `rcLimits` hook
   * overrides either. */
  const limitsConfig = await readConfigFile<{
    rcLimits?: { turnsPerHour?: number; agentChain?: number };
    rcAnnounce?: boolean | string[];
  }>(ctx.home);
  const announce = announceRule(limitsConfig.rcAnnounce, shared.announce, p.id);
  const origin = (await ctx.homeOf(p.id).catch(() => null)) ?? ctx.client.base;

  /**
   * **The auto-upgrade window, restored** (the design's open question,
   * settled at on-demand phase 4's door): `considerUpgrade` lost its park when
   * summoned sessions stopped parking — but the rc IS the parked process
   * now, and its quiet laps are the idle point. Same machinery as `wait`'s:
   * concurrent, never blocking the poll. Considered as each lap's poll goes
   * out (`routes` below), and one upgrade per PROCESS, not per room: the
   * state is shared, so six rooms' quiet laps are one consideration.
   */
  const install = await whichInstall(path.resolve(myRoot()), ctx.home);
  const parkedOn = shaOfRoot(ctx.home, myRoot());
  const considerUpgrade = () => {
    const state = shared.upgrade;
    if (state.upgrading || state.upgraded) return;
    state.upgrading = true;
    void (async () => {
      const health = await ctx.client.healthz().catch(() => null);
      state.upgraded = await autoUpgrade({
        home: ctx.home,
        install,
        health,
        spec: INSTALL_SPEC,
        ...(parkedOn ? { protect: [parkedOn] } : {}),
      });
      if (state.upgraded) print(`${state.upgraded}`);
    })()
      .catch(() => {})
      .finally(() => {
        state.upgrading = false;
      });
  };
  /**
   * **The daemon restart.** The room retries a poll that lost its
   * connection; on this machine the daemon it lost is one we can start, so a
   * lap's poll that fails without an answer starts it — once at a time, in
   * the background, while the room says so and retries.
   */
  let restarting: Promise<void> | null = null;
  const restart = () => {
    restarting ??= ctx.client
      .ensureDaemon()
      .catch(() => {})
      .finally(() => {
        restarting = null;
      });
  };
  const routes = new Proxy(ctx.client, {
    get(target, prop) {
      if (prop === "watchLog") {
        return async (request: import("@isocan/core").WatchLogRequest, signal?: AbortSignal) => {
          if (request.cursors) considerUpgrade();
          try {
            return await target.watchLog(request, signal);
          } catch (err) {
            if (!(err instanceof ApiError) && !signal?.aborted) restart();
            throw err;
          }
        };
      }
      const value = Reflect.get(target, prop, target) as unknown;
      return typeof value === "function" ? value.bind(target) : value;
    },
  });

  const room = runRoom({
    routes,
    canvas: p,
    owner: ctx.actor,
    origin,
    cwd: rcCwd,
    rows: fileRcRows(ctx.home),
    adapterFor: async (row) => {
      const spec = await adapterFor(ctx.home, row.harness, process.env, row.model);
      if (!spec) {
        throw new Error(
          row.harness === null
            ? `${row.name} named no harness, and ${noDefaultLine(await scanHarnesses(ctx.home))}`
            : `no ACP adapter for harness "${row.harness}" — config.json's acpAdapters hook declares one`,
        );
      }
      return { harness: spec.harness, open: (turn) => openAdapter(ctx, p, shared, spec, row, turn) };
    },
    enrol: async (ask) => {
      // A template ask (proposed: `templates`) prepares the agent's
      // directory first — a module loaded HERE answers to the id or the ask
      // is refused by name — and that directory is the cwd.
      const prepared = ask.template
        ? await prepareFromTemplate(ctx.home, p.id, ask.name, ask.template, ask.args ?? {})
        : null;
      // **A template ask for an agent already standing here, on this
      // machine, is a refresh** (critique phase 4): the directory was just
      // written afresh, so the row takes it and the template's budget, and
      // no op is sent — what `CliHost.enrol`'s `reuse` does. Only a template
      // ask: the web rings for a standing name only when a module said
      // `reuse`, and a bare add of a worn name still meets the claim's refusal.
      const standing = prepared
        ? Object.values((await ctx.client.snapshot(p.id)).canvas.agents ?? {}).find((a) => a.actor.name.toLowerCase() === ask.name.toLowerCase())
        : undefined;
      const row = standing ? (await readRcAgents(ctx.home)).find((r) => r.canvasId === p.id && r.actorId === standing.actor.id) : undefined;
      let actorId: string;
      if (prepared && standing && row) {
        await upsertRcAgent(ctx.home, { ...row, cwd: prepared.dir, ...(prepared.budget ? { budget: prepared.budget } : {}) });
        print(`${ask.name} stands here already — its directory is written afresh from ${ask.template}`);
        actorId = standing.actor.id;
      } else {
        actorId = (await mintAndEnrol(ctx, p.id, ask.name, { cwd: prepared?.dir ?? rcCwd, harness: prepared?.harness ?? null, say: print, ...(prepared?.budget ? { budget: prepared.budget } : {}) })).id;
      }
      // The face the template says it wears. This machine's badge holds the
      // agent's actor, which a browser's never does — so the colour is set
      // here or nowhere (`actor.setColor` repaints only actors a badge claims).
      if (prepared?.color) {
        await ctx.client.sendOp(null, ctx.actor, { type: "actor.setColor", actorId, color: prepared.color }).catch((err: unknown) => {
          print(`${ask.name}'s colour was not set — ${err instanceof Error ? err.message : String(err)}`);
        });
      }
    },
    agentKey: (name) => machineAgentKey(ctx.home, name),
    narrate: print,
    state: shared.state,
    ...(announce ? { announce } : {}),
    limits: {
      turnsPerHour: limitsConfig.rcLimits?.turnsPerHour ?? 12,
      agentChain: limitsConfig.rcLimits?.agentChain ?? 3,
    },
    clock: { now: () => Date.now() },
    sleep: (ms, signal) =>
      new Promise<void>((resolve) => {
        if (signal.aborted) return resolve();
        const done = () => {
          clearTimeout(timer);
          signal.removeEventListener("abort", done);
          resolve();
        };
        const timer = setTimeout(done, ms);
        signal.addEventListener("abort", done, { once: true });
      }),
  });
  const standDown = () => room.stop();
  shared.standDowns.push(standDown);
  // Closed by the host (pets phase 1): out of the Ctrl-C list, and stopped.
  opened?.(async () => {
    const at = shared.standDowns.indexOf(standDown);
    if (at >= 0) shared.standDowns.splice(at, 1);
    await room.stop();
  });
  await room.done;
  return new Promise<never>(() => {});
}

/**
 * **One turn's adapter, on this machine**: the session pointer loaned, the
 * fence applied, and the spawn — the laptop's half of `RoomHarness.open`.
 */
async function openAdapter(
  ctx: Ctx,
  p: Canvas,
  shared: RcShared,
  spec: AdapterSpec,
  row: RcAgentRow,
  turn: RoomTurn,
): Promise<RoomAdapter> {
  const actorId = row.actorId;
  const reclaimLoan = async () => {
    const left = await readSessionFile(ctx.home, actorId);
    if (left && left.canvasId === p.id) {
      if (turn.face && left.sessionId !== turn.face) {
        await ctx.client.endSession(p.id, left.sessionId).catch(() => {});
      }
      await writeSessionFile(ctx.home, actorId, null).catch(() => {});
    }
  };
  if (turn.face) {
    // The face's id goes into the actor's session pointer file — the
    // loan that makes the agent's OWN CLI commands presence-visible
    // inside the turn: `narrate` finds a session and speaks, and every
    // op carries a clientId, so the cursor traces the real work. This
    // is the same wiring `session start` does for a direct agent; a
    // summoned one just has it done for it. Taken back in `close` below:
    // a dangling pointer would have the actor's NEXT direct command
    // revive a face nobody ended.
    const before = await readSessionFile(ctx.home, actorId);
    if (before && !(before.canvasId === p.id && before.sessionId === turn.face)) {
      await ctx.client.endSession(before.canvasId, before.sessionId).catch(() => {});
    }
    await writeSessionFile(ctx.home, actorId, {
      canvasId: p.id,
      sessionId: turn.face,
      ...(turn.threadId ? { onThread: turn.threadId, onThreadAt: new Date().toISOString() } : {}),
    }).catch(() => {});
  }
  let agent: AcpAgentProcess;
  try {
    // The fence, if the rc was started with one (`sandbox.ts`). The start
    // was already refused if it could not be built here, so this cannot
    // fail for want of `bwrap` at the doorbell.
    const fence = await fenceSpec(ctx, spec, row, shared.sandbox, shared.codexSandbox);
    turn.narrate(`${spec.harness}${fenceNote(fence)}`);
    agent = await AcpAgentProcess.spawn(fence.spec, {
      cwd: row.cwd,
      env: adapterEnv(p.id, agentSessionOf(await machineAgentKey(ctx.home, row.name)), { pass: await passedEnv(ctx.home), keys: await storedAgentKeys(ctx.home) }),
      narrate: turn.narrate,
    });
  } catch (err) {
    await reclaimLoan();
    throw err;
  }
  return {
    ensureSession: (cwd, stored) => agent.ensureSession(cwd, stored),
    prompt: (sessionId, text, onEvent) => agent.prompt(sessionId, text, onEvent),
    cancel: (sessionId) => agent.cancel(sessionId),
    close: async () => {
      agent.close();
      // The loan comes back: whatever session the pointer names on this
      // canvas ends with the turn (the CLI inside may have revived an
      // expired face under a NEW id — end that one too, not just ours),
      // and the pointer itself is removed so nothing dangles.
      await reclaimLoan();
    },
  };
}

program
  .command("tail")
  .description("Print recent operations; -f follows the live stream")
  .option("-f, --follow", "keep streaming new operations as they land")
  .option("-n, --lines <n>", "recent entries to show first (default 10)")
  .option("--archived", "include what gc compacted — the full history, from seq 1")
  .action(
    run(async (opts: { follow?: boolean; lines?: string; archived?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const printEntry = (entry: import("@isocan/core").LogEntry) => {
        if (ctx.json) return console.log(JSON.stringify(entry));
        const cause = entry.cause ? ` [${entry.cause.kind} of #${entry.cause.targetSeq}]` : "";
        console.log(`#${entry.seq}  ${entry.envelope.ts}  ${describeEntry(entry)}${cause}`);
      };
      // The archive is the history gc compacted, never deleted — asking for
      // it means asking for the WHOLE record, so without an explicit -n the
      // default ten-line window does not apply: truncating an archive replay
      // to its tail would be the live log again, with extra steps.
      const archived = opts.archived ? await ctx.client.getArchivedLog(p.id) : [];
      const all = [...archived, ...(await ctx.client.getLog(p.id, 0))];
      const shown =
        opts.lines !== undefined
          ? all.slice(-Number(opts.lines))
          : opts.archived
            ? all
            : all.slice(-10);
      for (const entry of shown) printEntry(entry);
      let seq = all.length > 0 ? all[all.length - 1]!.seq : 0;
      if (!opts.follow) return;
      for (;;) {
        const entries = await ctx.client.getLog(p.id, seq, 30_000);
        for (const entry of entries) printEntry(entry);
        if (entries.length > 0) seq = entries[entries.length - 1]!.seq;
      }
    }),
  );

program
  .command("timeline")
  .description("Where the seams are — the canvas's history as a track you could scrub")
  .option("-w, --width <n>", "how many buckets to draw (default 48)")
  .option("--majors", "just the seams, one per line")
  .action(
    run(async (opts: { width?: string; majors?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      // Archive first, then live — `buildRecap`'s contract, and for the same
      // reason: the story predates the live log on any canvas old enough to
      // have been compacted.
      const archived = await ctx.client.getArchivedLog(p.id);
      const live = await ctx.client.getLog(p.id, 0);
      const entries = [...archived, ...live];
      if (entries.length === 0) return console.log("nothing has happened here yet");
      const marks = majors(entries);
      if (opts.majors) {
        if (ctx.json) return printJson(marks);
        for (const m of marks) console.log(majorLine(m));
        return console.log(`\n${marks.length} seams across ${entries.length} entries`);
      }
      const buckets = track(entries, Number(opts.width ?? 48));
      if (ctx.json) return printJson({ entries: entries.length, buckets });
      /**
       * **The bar is drawn from WEIGHT, not from count** — which is the whole
       * point of the significance function. Forty moves and one birth are not
       * the same afternoon, and a histogram of raw entries would say they
       * were.
       */
      const peak = Math.max(...buckets.map((b) => b.weight), 1);
      const BLOCKS = " ▁▂▃▄▅▆▇█";
      const bar = buckets
        .map((b) => BLOCKS[Math.min(8, Math.round((b.weight / peak) * 8))])
        .join("");
      // A seam gets a tick under its own column, so the two lines read as one
      // picture rather than as a chart and a legend.
      const ticks = buckets.map((b) => (b.majors.length > 0 ? "\u2502" : " ")).join("");
      console.log(bar);
      console.log(ticks);
      console.log(
        `seq ${buckets[0]!.fromSeq}–${buckets[buckets.length - 1]!.toSeq} · ` +
          `${entries.length} entries · ${marks.length} seams` +
          (archived.length > 0 ? ` · ${archived.length} from the archive` : ""),
      );
      for (const m of marks.slice(-8)) console.log(`  ${majorLine(m)}`);
      if (marks.length > 8) console.log(`  … ${marks.length - 8} earlier — --majors for all`);
    }),
  );

program
  .command("lens [who]")
  .description("What somebody has MADE, across every canvas — grouped, and read-only")
  .option("--by <how>", "canvas (default), day, or kind")
  .option("--kind <kind>", "only this kind of thing")
  .option("--within <hours>", "only what was made in the last N hours")
  .option("--untouched", "only what nobody else has touched since")
  .option("-n, --limit <n>", "how many things to show (default 40)")
  .action(
    run(async (
      who: string | undefined,
      opts: { by?: string; limit?: string; kind?: string; within?: string; untouched?: boolean },
      cmd: Command,
    ) => {
      const ctx = await ctxOf(cmd);
      /**
       * **A lens, and deliberately not a canvas.**
       *
       * `docs/research/2026-08-30-standing-agents.md` is blunt about why: an
       * item's x/y belong to the canvas it is on, so a view gathering an
       * agent's work from five canvases holds REFERENCES and cannot hold the
       * items. Position is derived here — by canvas, by day, by kind — and
       * nothing is stored, which is what makes it safe to regenerate and
       * impossible to drag into an inconsistent state.
       */
      const canvases = await ctx.client.listCanvases();
      const sources: LensSource[] = [];
      for (const canvas of canvases) {
        const snap = await ctx.client.snapshot(canvas.id);
        sources.push({ canvasId: canvas.id, canvasTitle: canvas.title, canvas: snap.canvas });
      }
      const subjects = lensSubjects(sources);
      if (!who) {
        if (ctx.json) return printJson(subjects);
        if (subjects.length === 0) return console.log("nobody has made anything here yet");
        console.log("who to look at — `isocan lens <who>`\n");
        const labels = lensSubjectLabels(subjects);
        /* The one present-tense fact in a list of past-tense ones, and the
           same words the app's roster prints — from `lensLiveWords`, so
           neither surface invents its own phrasing for "standing by". */
        /* An older daemon has no such route, and the honest answer to "who
           is live" from a daemon that cannot say is silence — which is what
           `lensLiveWords` already renders for an empty set. Not a swallowed
           error: the same nothing, by the same rule. */
        const { where } = await ctx.client.presenceWhere().catch(() => ({ where: [] }));
        for (const s of subjects) {
          const said = lensLiveWords(lensLive(where, s.id));
          console.log(`  ${labels.get(s.id)}${said ? ` — ${said}` : ""}`);
        }
        return;
      }
      const wanted = subjects.find(
        (s) => s.id === who || s.name.toLowerCase().startsWith(who.toLowerCase()),
      );
      if (!wanted) throw new Error(`nobody here called "${who}" has made anything`);
      const by = (opts.by ?? "canvas") as LensBy;
      if (!["canvas", "day", "kind"].includes(by)) {
        throw new Error(`not an arrangement: ${by} — canvas, day, kind`);
      }
      /**
       * The same three narrowings the app offers, from the same function —
       * `isocan lens --kind screen` and the app's chip have to mean one thing
       * or the surfaces disagree about what an agent has been doing.
       */
      const within = opts.within === undefined ? undefined : Number(opts.within);
      if (within !== undefined && (!Number.isFinite(within) || within <= 0)) {
        throw new Error(`--within wants hours: ${opts.within}`);
      }
      const filter: LensFilter = {
        ...(opts.kind ? { kind: opts.kind } : {}),
        ...(within === undefined ? {} : { withinHours: within }),
        ...(opts.untouched ? { untouched: true } : {}),
      };
      const everything = lensEntries(sources, wanted.id);
      const all = filterLens(everything, filter, Date.now());
      if (all.length === 0 && everything.length > 0) {
        // A narrowed lens that matches nothing reads exactly like an agent who
        // has made nothing, and the kinds that ARE there is the useful half.
        const kinds = lensKinds(everything).map((k) => `${k.kind} (${k.count})`);
        return console.log(
          `nothing of ${wanted.name}'s matches that — they have ${kinds.join(", ")}`,
        );
      }
      const groups = lensGroups(all.slice(0, Number(opts.limit ?? 40)), by);
      if (ctx.json) return printJson({ actor: wanted, total: all.length, groups });
      if (all.length === 0) return console.log(`${wanted.name} has not made anything here`);
      const nowMs = Date.now();
      for (const group of groups) {
        console.log(`\n${group.label}`);
        for (const e of group.entries) {
          const touched = e.editedSince ? " ·edited since" : "";
          console.log(
            `  ${truncate(e.title, 34).padEnd(34)} ${e.kind.padEnd(9)} ${ago(e.at, nowMs).padStart(4)}${touched}`,
          );
        }
      }
      const spread = new Set(all.map((e) => e.canvasId)).size;
      const live = lensLive(
        (await ctx.client.presenceWhere().catch(() => ({ where: [] }))).where,
        wanted.id,
      );
      /* Named rather than counted, for the same reason the app names them:
         "on a canvas now" invites exactly one question, and the canvas
         somebody is sitting on is often not one of the ones listed above. */
      const titleOf = new Map(canvases.map((c) => [c.id, c.title]));
      const at = lensLiveList(live)
        .map((l) => `${l.state === "here" ? "" : "standing by on "}${titleOf.get(l.canvasId) ?? l.canvasId}`)
        .join(", ");
      console.log(
        `\n${wanted.name} made ${all.length} thing${all.length === 1 ? "" : "s"} across ` +
          `${spread} canvas${spread === 1 ? "" : "es"}${at ? ` · now on ${at}` : ""} — ${LENS_REFUSAL}`,
      );
    }),
  );

program
  .command("history [who]")
  .description("What somebody has been doing across every canvas here — newest first")
  .option("-n, --limit <n>", "how many acts to show (default 20)")
  .option("--canvas <ref>", "just one canvas")
  .action(
    run(async (who: string | undefined, opts: { limit?: string; canvas?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      /**
       * **Step one of the standing-agents plan** — the cross-canvas fold over
       * what is already recorded. No new state: every canvas's log already
       * says who did what and when, and until now the only way to read it was
       * one canvas at a time (`isocan activity`), which is the wrong shape for
       * the question people actually ask about an agent that works in several
       * places.
       *
       * `docs/research/2026-08-30-standing-agents.md` puts this first
       * deliberately: *"useful immediately, and it is the thing that tells you
       * whether standing agents are worth the rest of this."*
       */
      const canvases = await ctx.client.listCanvases();
      const only = opts.canvas
        ? canvases.filter((c) => c.id === opts.canvas || c.title === opts.canvas)
        : canvases;
      const names = await ctx.client.actorNames();
      const wanted = who?.toLowerCase();
      const logs: LensLog[] = [];
      for (const canvas of only) {
        logs.push({
          canvasId: canvas.id,
          canvasTitle: canvas.title,
          entries: await ctx.client.getLog(canvas.id, 0),
        });
      }
      /**
       * The same fold the app's lens runs, from core — this used to be a
       * second implementation of it, sorted and counted here by hand, which
       * is the drift the isomorphism law exists to stop. What differs is the
       * SELECTION, and that is now what gets passed: name or id, and a prefix
       * is enough, because an agent's name is a thing somebody types, not
       * pastes. Names resolve against the desk's current roster, so one agent
       * renamed twice is one agent rather than three.
       */
      const acts = lensActs(
        logs,
        (actor) =>
          !wanted ||
          actorNameIn(names, actor).toLowerCase().startsWith(wanted) ||
          actor.id === who,
        (actor) => actorNameIn(names, actor),
      );
      const shown = acts.slice(0, Number(opts.limit ?? 20));
      /**
       * **Where they stand** (standing agents, phase 4). When `who` names ONE
       * actor, the acts are led by a row per canvas they are enrolled on,
       * acted on, or are on right now — the strongest true state, what they
       * did there, how much of it was talking, and when the last was. The
       * fold is core's `lensStanding`, from the rosters, the logs and
       * presence the daemon already holds; the rc's own holds say which
       * standings are actually answerable. No new state.
       */
      const candidates = wanted
        ? [...new Set(logs.flatMap((l) => l.entries.map((e) => e.envelope.actor)).map((a) => [a.id, actorNameIn(names, a)] as const))]
            .filter(([id, name]) => name.toLowerCase().startsWith(wanted) || id === who)
            .map(([id]) => id)
        : [];
      const rosters: LensSource[] = [];
      for (const canvas of only) {
        const snap = await ctx.client.snapshot(canvas.id).catch(() => null);
        if (snap) rosters.push({ canvasId: canvas.id, canvasTitle: canvas.title, canvas: snap.canvas });
      }
      // An enrolled agent that has done nothing yet is still somebody with a
      // standing, so the roster's names count as candidates too. One match
      // is a subject; several is a prefix that needs more letters.
      const ids = new Set(candidates);
      if (wanted) {
        for (const r of rosters) {
          for (const row of Object.values(r.canvas.agents ?? {})) {
            if (actorNameIn(names, row.actor).toLowerCase().startsWith(wanted) || row.actor.id === who) ids.add(row.actor.id);
          }
        }
      }
      const subjectId = ids.size === 1 ? [...ids][0]! : null;
      let standing: ReturnType<typeof lensStanding> = [];
      if (subjectId) {
        const { where } = await ctx.client.presenceWhere().catch(() => ({ where: [] }));
        const live = lensLive(where, subjectId);
        const answerable = new Set<string>();
        for (const r of rosters) {
          if (!r.canvas.agents?.[subjectId]) continue;
          const answering = await ctx.client.rcAnswering(r.canvasId).catch(() => null);
          if (answering?.actorIds.includes(subjectId)) answerable.add(r.canvasId);
        }
        standing = lensStanding(rosters, acts, live, answerable, subjectId);
      }
      if (ctx.json) return printJson({ total: acts.length, acts: shown, ...(subjectId ? { actorId: subjectId, standing } : {}) });
      if (acts.length === 0 && standing.length === 0) {
        return console.log(who ? `nothing here by "${who}"` : "nothing has happened yet");
      }
      const nowMs = Date.now();
      if (standing.length > 0) {
        console.log(`${actorNameIn(names, { id: subjectId!, name: subjectId! })} stands on ${standing.length} canvas${standing.length === 1 ? "" : "es"}:`);
        printTable(
          standing.map((row) => ({
            canvas: truncate(row.canvasTitle, 28),
            state: standingWords(row) ?? (row.acts > 0 ? "acted here, not enrolled" : "—"),
            acts: String(row.acts),
            replies: String(row.replies),
            last: row.lastAct ? ago(row.lastAct, nowMs) || "just now" : "—",
          })),
        );
        console.log("");
      }
      if (shown.length === 0) return;
      printTable(
        shown.map((a) => ({
          when: ago(a.ts, nowMs) || "just now",
          who: a.actor,
          did: opWords(a.op) ?? a.op,
          canvas: truncate(a.canvasTitle, 28),
        })),
      );
      /* The count is the point of a cross-canvas view: "12 of 340, across 6
         canvases" is the shape of somebody's week. */
      /* And the shape from core too, so "across 6 canvases" is counted once
         rather than agreeing by coincidence with the page that says it. */
      const { canvases: where } = lensShape(acts);
      console.log(
        `\n${shown.length} of ${acts.length}, across ${where} canvas${where === 1 ? "" : "es"}`,
      );
    }),
  );

program
  .command("at <seq>")
  .description("The canvas as it stood at that point in its history — the scrubber, in words")
  .option("--items", "list the items that existed then")
  .action(
    run(async (seqArg: string, opts: { items?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const seq = Number(seqArg);
      if (!Number.isFinite(seq) || seq < 0) {
        throw new Error(`not a seq: ${seqArg} — \`isocan timeline\` shows the range`);
      }
      // Archive first, then live — the same contract `timeline` and
      // `buildRecap` hold, and for the same reason: on a canvas old enough to
      // have been compacted, the story predates the live log, and folding
      // from the live log alone would replay a history missing its beginning.
      const archived = await ctx.client.getArchivedLog(p.id);
      const live = await ctx.client.getLog(p.id, 0);
      const entries = [...archived, ...live];
      const range = span(entries);
      if (!range) return console.log("nothing has happened here yet");
      /**
       * **`at` is the same fold the daemon runs**, from core, so this and the
       * web scrubber agree about the past by construction rather than by two
       * implementations staying in step. The research's rule for the
       * significance function — *"the CLI must mark the same majors the web
       * does"* — is the same rule one level along: they must also RENDER the
       * same past.
       */
      const { state, skipped } = past(entries, seq);
      if (ctx.json) return printJson({ seq, span: range, state, skipped });
      if (!state) {
        return console.log(
          `nothing yet at #${seq} — this canvas was born at #${range.first}`,
        );
      }
      const items = Object.values(state.canvas.items);
      const where =
        seq >= range.last
          ? "now"
          : `#${seq} of #${range.last} — ${range.last - seq} entries ago`;
      printKeyValues({
        at: where,
        title: state.project.title,
        description: state.project.description || "(none)",
        items: String(items.length),
        threads: String(Object.keys(state.canvas.threads).length),
        trash: String(state.canvas.trash.length),
      });
      /**
       * **What would not replay, named.**
       *
       * A canvas that collected non-finite geometry before the reducer
       * checked still carries those entries, and the fold skips them rather
       * than throwing. Saying nothing would make this print a slightly wrong
       * past with total confidence — the shape `lessons.md` keeps catching.
       */
      for (const s2 of skipped) {
        console.log(`  skipped #${s2.seq} (${s2.kind}) — ${s2.why}`);
      }
      if (!opts.items) return;
      if (items.length === 0) return console.log("\n(no items yet)");
      console.log("");
      printTable(
        items.map((i) => ({
          id: i.id,
          title: truncate(i.title, 40),
          at: `${Math.round(i.x)},${Math.round(i.y)}`,
        })),
      );
    }),
  );

program
  .command("whatsnew")
  .description("What changed, for the person using this — one entry per day, newest first")
  .option("-n, --days <n>", "how many days to show (default 5)")
  .action(
    run(async (opts: { days?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { days } = await ctx.client.news();
      if (ctx.json) return printJson({ days });
      if (days.length === 0) {
        /* Not an error. A home with no notes is a home with nothing to say,
           and the same sentence covers a stripped install that shipped no
           docs — both are "nothing to tell you" rather than a failure. */
        return console.log("nothing noted yet");
      }
      for (const day of days.slice(0, Number(opts.days ?? 5))) {
        console.log(`\n${day.title}`);
        for (const item of day.items) console.log(`  · ${item}`);
      }
    }),
  );

program
  .command("recap")
  .description("The whole history at decaying resolution — old spans summarized, recent ops verbatim")
  .option("-n, --recent <n>", "recent entries to keep verbatim (default 10)")
  .action(
    run(async (opts: { recent?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      // The full record, archive first: buildRecap's contract is "oldest
      // first, archive then live", and the archive's count is what lets the
      // header say how much of the story predates the live log.
      const archived = await ctx.client.getArchivedLog(p.id);
      const live = await ctx.client.getLog(p.id, 0);
      const snap = await ctx.client.snapshot(p.id);
      const recap = buildRecap([...archived, ...live], {
        verbatim: Number(opts.recent ?? 10),
        archived: archived.length,
        canvas: snap.canvas,
      });
      if (ctx.json) return printJson(recap);
      if (recap.total === 0) return console.log("nothing has happened here yet");
      const day = (ts: string) => ts.slice(0, 10);
      console.log(
        `${recap.total} ops` +
          (recap.archived > 0 ? ` (${recap.archived} archived)` : "") +
          ` — summarized spans first, then the last ${recap.recent.length} verbatim`,
      );
      for (const w of recap.windows) {
        const when = day(w.fromTs) === day(w.toTs) ? day(w.fromTs) : `${day(w.fromTs)}…${day(w.toTs)}`;
        const who = w.actors
          .slice(0, 3)
          .map((a) => `${a.name} (${a.ops})`)
          .join(", ");
        // Three items titled "Acme Dashboard" is one name to a reader, not a
        // stutter — dedupe the display names, then take three.
        const what = [...new Set(w.items.map((i) => i.title ?? i.id))].slice(0, 3).join(", ");
        console.log(
          `#${w.fromSeq}–#${w.toSeq}  ${when}  ${w.count} ops` +
            (w.comments > 0 ? `, ${w.comments} comments` : "") +
            `  ${who}` +
            (what ? `  on ${what}` : ""),
        );
      }
      for (const entry of recap.recent) {
        console.log(`#${entry.seq}  ${entry.envelope.ts}  ${describeEntry(entry)}`);
      }
      if (recap.windows.length > 0) {
        console.log(`(any span at full resolution: isocan tail --archived — the record is all there)`);
      }
    }),
  );

// ---------- evals ----------

/**
 * **Stage 1 of the eval programme** (`docs/projects/evals/plan.md`), and it is
 * deliberately a REPORT rather than a score.
 *
 * The plan's own warning is the reason: "most eval work fails by starting at
 * 'pick a metric', which is a hypothesis nobody tested about work nobody
 * characterised." So this prints distributions and rows. Whoever reads them
 * can see how few there are, which is the finding on a young canvas.
 *
 * Local by default and by nature: it reads this machine's replica and writes
 * nothing anywhere. Comment text never leaves — Stage 6 puts it on the list of
 * what is never sent on any setting — which is also why there is no `--post`
 * and no canvas write here, only stdout.
 */
const evals = program
  .command("evals")
  .description("What people ask agents for here, and what happened next — a local report, no score")
  .addHelpText(
    "after",
    `
Two reads over data this canvas already has:

  isocan evals corpus     every ask, its outcome, and the ops it produced
  isocan evals pairs      version stacks where somebody kept an earlier take

Neither writes anything, to the canvas or anywhere else. \`--json\` on either
for the whole structure.

**Attribution is labelled, and one of the three labels is a guess.** An op is
tied to an ask by \`anchor\` (the thread is pinned to that item), by
\`reference\` (the ask or its answer named it), or by \`window\` (the agent
that was asked did it before anyone spoke again). Only the first two are
established; \`window\` is reported so the numbers are not empty and labelled
so it cannot be mistaken for the others.
`,
  );

evals
  .command("corpus", { isDefault: true })
  .description("Every ask on this canvas, its outcome, and the ops attributed to it")
  .option("-n, --recent <n>", "show only the last n asks (default 20)")
  .action(
    run(async (opts: { recent?: string }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      // Archive first, then live — `buildRecap`'s contract, and for the same
      // reason: the asks worth studying are the old ones, and `gc` compacts
      // them out of the live log.
      const archived = await ctx.client.getArchivedLog(p.id);
      const live = await ctx.client.getLog(p.id, 0);
      const snap = await ctx.client.snapshot(p.id);
      // Who is an agent, beyond the roster: the registry records the harness
      // of every claim, so an interactive agent's receipts in the Chat are
      // replies here, not asks. A daemon from before the route answers
      // nothing, and the corpus falls back to the roster alone, as before.
      const kinds = await ctx.client.actorKinds().catch(() => ({}) as Record<string, "agent">);
      const corpus = buildCorpus(snap.canvas, [...archived, ...live], Object.keys(kinds));
      if (ctx.json) return printJson(corpus);

      const s = corpus.summary;
      if (s.asks === 0) {
        return console.log("nobody has asked an agent for anything here yet");
      }
      console.log(
        `${s.asks} asks — ${s.answered} answered, ${s.cancelled} cancelled, ${s.silent} silent`,
      );
      console.log(
        `${s.addressed} named somebody, ${s.broadcast} reached everybody through the Chat` +
          // Said out loud rather than left for the reader to infer, because
          // the two numbers look equally solid and are not: with nobody
          // enrolled, an agent's own receipt in the Chat is indistinguishable
          // from a question and is counted as one.
          (s.broadcastUnfiltered && s.broadcast > 0
            ? " — an upper bound: the home knows no agent here, so agents' own replies may be in it"
            : ""),
      );
      console.log(
        `${s.opsAttributed} ops attributed (${s.opsByAnchorOrReference} by anchor or reference, ` +
          `${s.opsAttributed - s.opsByAnchorOrReference} by window — a guess), ${s.opsUndone} later undone`,
      );
      if (s.commands.length > 0) {
        console.log(`commands: ${s.commands.map((c) => `/${c.name} ${c.count}`).join(", ")}`);
      }
      // The classifier's reading, with its silent count beside each kind —
      // "which kind of ask goes unanswered" is the Stage 1 question. It is a
      // reading of words, not a label: the research note reports how often
      // it agrees with a person, and the caveat travels with the number.
      console.log(
        `kinds (a classifier's reading — see docs/research/2026-09-03-what-people-ask-agents-for.md): ` +
          s.categories.map((c) => `${c.name} ${c.count}${c.silent > 0 ? ` (${c.silent} silent)` : ""}`).join(", "),
      );
      console.log("");
      const budget = Number(opts.recent ?? 20);
      for (const ask of corpus.asks.slice(-budget)) {
        // One line of the ask, not the whole thing: a corpus is read for its
        // shape, and the text is on the canvas for anyone who wants it.
        const said = ask.body.replace(/\s+/g, " ").slice(0, 60);
        const how = ask.produced.length === 0
          ? "no ops"
          : `${ask.produced.length} ops (${ask.produced.filter((o) => o.how !== "window").length} established)`;
        console.log(
          `${ask.at.slice(0, 16).replace("T", " ")}  ${ask.outcome.padEnd(9)} ${ask.category.padEnd(11)} ${how.padEnd(24)} ` +
            `${ask.askedBy.name}: ${said}`,
        );
      }
      if (corpus.asks.length > budget) {
        console.log(`\n(${corpus.asks.length - budget} older — -n for more, --json for all)`);
      }
    }),
  );

evals
  .command("converge")
  .description("What the night's converge lane landed here, and whether people kept it — the trust battery's first reading")
  .action(
    run(async (_opts: Record<string, never>, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const snap = await ctx.client.snapshot(p.id);
      const report = harvestConverge(snap.canvas);
      if (ctx.json) return printJson(report);
      if (report.landings.length === 0) {
        return console.log("the converge lane has landed nothing here yet — `node scripts/converge-night.mjs --canvas <ref>` runs one night");
      }
      const rate = report.acceptRate === null ? "no verdicts yet" : `accept rate ${Math.round(report.acceptRate * 100)}%`;
      console.log(`${report.landings.length} landings — ${report.kept} kept, ${report.reverted} reverted, ${report.standing} standing · ${rate}`);
      for (const l of report.landings) {
        console.log(`  ${l.landedAt.slice(0, 16).replace("T", " ")}  ${l.status.padEnd(9)} ${l.title} (${l.itemId}) v ${l.versionId}`);
      }
    }),
  );

evals
  .command("pairs")
  .description("Version stacks and copy picks where somebody chose between alternatives — the labels Stage 4 needs")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const archived = await ctx.client.getArchivedLog(p.id);
      const live = await ctx.client.getLog(p.id, 0);
      const snap = await ctx.client.snapshot(p.id);
      // Whose choice: the registry knows which actors are agents, and a
      // pair an agent made keeping its own earlier take is not the human
      // label Stage 4 is after — the calibration harness reads this field.
      const kinds = await ctx.client.actorKinds().catch(() => ({}) as Record<string, string>);
      const pairs = harvestPreferences(snap.canvas, [...archived, ...live]).map((pair) => ({
        ...pair,
        chosenByKind: kinds[pair.chosenById] === "agent" ? ("agent" as const) : ("person" as const),
      }));
      if (ctx.json) return printJson(pairs);
      if (pairs.length === 0) {
        // The empty answer is the finding, so it says what would fill it
        // rather than just reporting nothing.
        return console.log(
          "no preference pairs here yet — a pair is somebody making an EARLIER version\n" +
            "current again while later ones existed, or picking a copy voice over its\n" +
            "siblings (`choose`, `words mix`, `wire voice --pick`), which is what choosing\n" +
            "between alternatives looks like in the log.",
        );
      }
      console.log(`${pairs.length} preference pairs`);
      for (const pair of pairs) {
        if (pair.kind === "copy") {
          console.log(
            `${pair.chosenAt.slice(0, 16).replace("T", " ")}  ${pair.chosenBy}${pair.chosenByKind === "agent" ? " (an agent)" : ""} kept copy "${pair.stance ?? pair.chosen}" (${pair.how ?? "choose"}) ` +
              `over ${pair.against.map((s) => JSON.stringify(s)).join(", ")} on ${pair.title}`,
          );
          continue;
        }
        console.log(
          `${pair.chosenAt.slice(0, 16).replace("T", " ")}  ${pair.chosenBy}${pair.chosenByKind === "agent" ? " (an agent)" : ""} kept ${pair.chosen} ` +
            `over ${pair.against.length} on ${pair.title}`,
        );
      }
    }),
  );

// ---------- undo/redo & trash ----------

program
  .command("undo")
  .description("Undo your last operation (undo is per-actor — never a collaborator's)")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const entry = await ctx.client.undo(p.id, ctx.actor);
      /**
       * **This names ONE op even when a whole gesture was undone**, and that
       * is knowingly left. `isocan choose` undoes a version and two deletions;
       * this says "applied item.removeVersion".
       *
       * It is terse rather than wrong, and the honest fix is not cheap. The
       * engine returns the LAST entry it wrote as a receipt, and the inverse
       * entries carry NO group — redo works from the undo stack's target
       * sequence rather than from the log's grouping. Making this line count
       * the gesture means either changing that return shape or writing groups
       * onto inverses, and writing groups onto inverses touches what
       * `nextUndoGroup` sees for an actor. That is the undo path, changed for
       * a message.
       *
       * What closes the gap in the meantime is the command that made the
       * gesture: `isocan choose` says "one undo takes it all back" as it
       * does it, which is where the expectation belongs.
       */
      console.log(`undid: applied ${entry.envelope.op.type}`);
    }),
  );

program
  .command("redo")
  .description("Redo your last undone operation")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const p = await resolveCanvas(ctx);
      const entry = await ctx.client.redo(p.id, ctx.actor);
      console.log(`redid: applied ${entry.envelope.op.type}`);
    }),
  );

/** One GC report as the lines a person reads. Shared by the one-canvas sweep
 * and the home-wide one's totals: a home-wide sweep is the same measurement
 * added up, so it must not grow a second vocabulary for it. */
function gcLines(report: GcReport): Record<string, string> {
  const verb = report.dryRun ? "would sweep" : "swept";
  return {
    oplog: `${report.retainedEntries} entries kept, ${report.droppedEntries} ${report.dryRun ? "would be archived" : "archived"}`,
    reachable: `${report.reachableBlobs} blobs (${formatBytes(report.reachableBytes)})`,
    [verb]: `${report.sweptBlobs} blobs (${formatBytes(report.sweptBytes)})`,
    ...(report.skippedRecentBlobs > 0
      ? { "skipped (too recent)": String(report.skippedRecentBlobs) }
      : {}),
  };
}

program
  .command("gc")
  .description("Reclaim storage: compact the oplog and sweep unreachable blobs")
  .option("--dry-run", "report what would be freed without deleting anything")
  .option("--keep-ops <n>", "how many recent operations to keep undoable (default 500)")
  .option(
    "--keep-versions <n>",
    "first prune every item's stack to its newest N versions (not undoable; needs --force)",
  )
  .option("--force", "confirm --keep-versions")
  // One act, one place: collecting a home is the same act as collecting a
  // canvas, over a different set, so it is a flag on this verb rather than a
  // second one. `--all` also names no canvas, which is the point — it is the
  // command to run in a directory bound to nothing.
  .option("--all", "sweep every canvas you are admitted to at this home, not just this one")
  .action(
    run(
      async (
        opts: {
          dryRun?: boolean;
          keepOps?: string;
          keepVersions?: string;
          force?: boolean;
          all?: boolean;
        },
        cmd: Command,
      ) => {
      const ctx = await ctxOf(cmd);
      const request = {
        ...(opts.dryRun ? { dryRun: true } : {}),
        ...(opts.keepOps !== undefined ? { keepOps: Number(opts.keepOps) } : {}),
      };
      /**
       * `--keep-versions` is `version prune --all` run first, so one command
       * says "bound this canvas": stacks to N, log to the horizon, bytes
       * swept. The prune is an OP and the sweep is maintenance, which is why
       * it is a flag here and not a field in `GcRequest` — the collector must
       * never write history. Per canvas only: a home-wide prune is a bigger
       * decision than a flag should carry.
       */
      if (opts.keepVersions !== undefined) {
        const keep = Number(opts.keepVersions);
        if (!Number.isInteger(keep) || keep < 1) {
          throw new Error(`--keep-versions wants a whole number of at least 1, not "${opts.keepVersions}"`);
        }
        if (opts.all) throw new Error("--keep-versions prunes one canvas — drop --all, or run it per canvas");
        const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
        const work = Object.values(snapshot.canvas.items)
          .map((item) => ({ item, dropping: prunedVersions(item, keep).length }))
          .filter(({ dropping }) => dropping > 0);
        const dropping = work.reduce((n, w) => n + w.dropping, 0);
        if (dropping > 0 && !opts.dryRun) {
          if (!opts.force) {
            throw new Error(
              `pruning ${dropping} version${dropping === 1 ? "" : "s"} across ${work.length} item${work.length === 1 ? "" : "s"} is not undoable — re-run with --force`,
            );
          }
          for (const { item } of work) {
            await sendOp(ctx, p.id, { type: "item.pruneVersions", itemId: item.id, keep });
          }
        }
        if (!ctx.json) {
          console.log(
            opts.dryRun
              ? `would prune ${dropping} version${dropping === 1 ? "" : "s"} across ${work.length} item${work.length === 1 ? "" : "s"}`
              : `pruned ${dropping} version${dropping === 1 ? "" : "s"} across ${work.length} item${work.length === 1 ? "" : "s"}`,
          );
        }
      }
      if (opts.all) {
        const home = await ctx.client.gcHome(request);
        if (ctx.json) return printJson(home);
        printTable(
          home.canvases.map((row) => ({
            canvas: row.canvasId,
            // A canvas that threw is a row, not a missing row: the sweep went
            // on without it, and the thing worth seeing is which one it was.
            swept: row.report
              ? `${row.report.sweptBlobs} blobs (${formatBytes(row.report.sweptBytes)})`
              : `failed: ${row.error ?? "unknown"}`,
            archived: row.report ? String(row.report.droppedEntries) : "",
          })),
        );
        console.log("");
        return printKeyValues({
          canvases: String(home.canvases.length),
          ...gcLines(home.totals),
        });
      }
      const p = await resolveCanvas(ctx);
      const report = await ctx.client.gc(p.id, request);
      if (ctx.json) return printJson(report);
      printKeyValues(gcLines(report));
    }),
  );

const trash = program.command("trash").description("List, restore, or permanently empty deleted items");

trash
  .command("ls")
  .alias("list")
  .description("List trashed items")
  .action(
    run(async (_opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { snapshot } = await canvasAndSnapshot(ctx);
      if (ctx.json) return printJson(snapshot.canvas.trash);
      printTable(
        snapshot.canvas.trash.map((t) => ({
          id: t.item.id,
          title: truncate(t.item.title, 30),
          deleted: `${t.deletedAt} by ${t.deletedBy.name}`,
        })),
      );
    }),
  );

trash
  .command("restore <items...>")
  .description("Restore trashed item(s)")
  .action(
    run(async (refs: string[], _opts: unknown, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      const ids = [...new Set(refs.map((ref) => resolveTrashed(snapshot, ref).item.id))];
      if (ids.length === 1) {
        await sendOp(ctx, p.id, { type: "item.restore", itemId: ids[0]! });
      } else {
        await sendOp(ctx, p.id, { type: "items.restore", itemIds: ids });
      }
      console.log(`restored ${ids.join(", ")}`);
    }),
  );

trash
  .command("empty")
  .description("Empty the trash (requires --force; not undoable)")
  .option("--force", "confirm")
  .action(
    run(async (opts: { force?: boolean }, cmd: Command) => {
      const ctx = await ctxOf(cmd);
      const { canvas: p, snapshot } = await canvasAndSnapshot(ctx);
      if (!opts.force) {
        throw new Error(
          `emptying the trash (${snapshot.canvas.trash.length} items) is not undoable — re-run with --force`,
        );
      }
      await sendOp(ctx, p.id, { type: "trash.empty" });
      console.log("trash emptied");
    }),
  );

// `--agent-help` is answered before commander parses anything, so it means the
// same thing wherever it is typed (`isocan --agent-help`, `isocan comment
// --agent-help`): stop, and print how to work here. Nothing above this line
// has run anything — the definitions are registrations only. The word after
// it, when there is one, is a topic or a verb (`--agent-help sharing`,
// `--agent-help=wait`, `--agent-help all`) — see `agent-guide.ts`.
const agentHelpAt = process.argv.slice(2).findIndex((a) => a === "--agent-help" || a.startsWith("--agent-help="));
if (agentHelpAt >= 0) {
  const argv = process.argv.slice(2);
  const flag = argv[agentHelpAt]!;
  const next = argv[agentHelpAt + 1];
  const topic = flag.includes("=") ? flag.slice(flag.indexOf("=") + 1) : next && !next.startsWith("-") ? next : undefined;
  const modules: ModuleGuide[] = [
    ...CLI_MODULES.map((m) => ({ name: m.core.name, guide: m.guide })),
    ...runtimeModules.flatMap((m) => (m.guide ? [{ name: m.name, guide: m.guide }] : [])),
  ];
  // The guide is a quarter of a megabyte of text: loaded on this flag only,
  // so `--version` and every verb read none of it (test/cli-bundle.test.ts).
  void import("./agent-guide.ts").then(({ agentHelp }) => {
    const answer = agentHelp(topic, modules);
    process.stdout.write(answer.out);
    process.stderr.write(answer.err);
    process.exitCode = answer.code;
  });
} else {
  program.parseAsync().catch((err: unknown) => {
    console.error(`error: ${(err as Error).message}`);
    process.exit(1);
  });
}

/**
 * The size a file itself declares, or null when only a renderer could know.
 *
 * An SVG carries a viewBox and a PNG or JPEG carries its dimensions a few
 * bytes into the header. An HTML page carries nothing: its size is whatever a
 * browser decides when it lays the thing out, which is why `isocan fit` asks
 * for `--size` there rather than guessing a number and calling it measured.
 */
/** A text node's words as they stand — its current version's markdown. */
async function currentText(ctx: Ctx, canvasId: string, item: Item): Promise<string> {
  const version = item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions.at(-1);
  return version ? (await ctx.client.downloadBlob(canvasId, version.blobHash)).toString("utf8") : "";
}

async function intrinsicSize(
  ctx: Ctx,
  canvasId: string,
  item: Item,
): Promise<{ width: number; height: number } | null> {
  const version = item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions.at(-1);
  if (!version) return null;
  const cap = (w: number, h: number) => ({
    width: Math.max(80, Math.min(2400, Math.round(w))),
    height: Math.max(80, Math.min(2400, Math.round(h))),
  });
  if (version.mimeType === "image/svg+xml") {
    const bytes = await ctx.client.downloadBlob(canvasId, version.blobHash);
    const box = drawingViewBox(bytes.toString("utf8"));
    return box ? cap(box.maxX - box.minX, box.maxY - box.minY) : null;
  }
  if (version.mimeType === "image/png" || version.mimeType === "image/jpeg") {
    const bytes = await ctx.client.downloadBlob(canvasId, version.blobHash);
    const size = version.mimeType === "image/png" ? pngSize(bytes) : jpegSize(bytes);
    return size ? cap(size.width, size.height) : null;
  }
  return null;
}

/** IHDR is always the first chunk of a PNG. */
function pngSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 24 || b[1] !== 0x50 || b[2] !== 0x4e || b[3] !== 0x47) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Walk the JPEG segments to the frame header that carries the dimensions. */
function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1]!;
    const length = (b[i + 2]! << 8) | b[i + 3]!;
    // SOF0..SOF15, skipping the four that are not frame headers.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: (b[i + 5]! << 8) | b[i + 6]!, width: (b[i + 7]! << 8) | b[i + 8]! };
    }
    i += 2 + length;
  }
  return null;
}

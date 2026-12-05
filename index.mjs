/**
 * **`import { connect } from "isocan"`** — the package's module entry
 * (iso-api phase 4; docs/projects/iso-api/design.md, "Distribution").
 *
 * The release branch ships TypeScript sources, so this is the bin's own trick
 * worn as a module: register tsx, register the workspace loader, and hand back
 * `@isocan/api`'s surface. Registration is process-global — acceptable for an
 * agent's script, and stated in the design; if it ever bites a real consumer,
 * the lever is a release-time compile, not a cleverer loader.
 *
 * The re-export is dynamic and NAMED, not `export * from`, because it cannot
 * be otherwise: static imports resolve while the module graph links, before
 * any line here runs, so a static re-export would look for `@isocan/api`
 * before the loader that knows where it lives exists. The name list is held
 * to the real surface by `packages/api/test/entry.test.ts`, which fails the
 * suite when the two drift.
 *
 * Types do not come through here at all — the manifest's `types` condition
 * points straight at `packages/api/src/index.ts`, so an editor reads the
 * sources this module runs.
 */
import { register as registerLoader } from "node:module";
import { register } from "tsx/esm/api";
register();
registerLoader("./packages/cli/bin/workspace-loader.mjs", import.meta.url);

const api = await import("@isocan/api");

export const {
  // connect.ts — the public surface
  connect,
  claimSession,
  Home,
  CanvasHandle,
  activityRows,
  buildComment,
  readContextSummary,
  linkedCanvasesOf,
  contextHome,
  automaticSourceClient,
  contextPinPort,
  // context-pin.ts — copy one piece of an inherited source into a local pin
  readPinSource,
  pinFromSource,
  readDesignAudit,
  designAuditPort,
  readCanvasDesignAudit,
  designAuditInput,
  readDesignAuditAdvisory,
  auditDesignSource,
  readDesignSourceAudit,
  designAuditFails,
  repairDesignScreen,
  repairDesignItem,
  // questionnaire.ts / questionnaire-reader.ts — shared typed questions, receipts and exact references
  askDesignQuestions,
  answerDesignQuestions,
  readDesignQuestions,
  readDesignReference,
  questionnairePort,
  questionnaireFailureStatus,
  questionnaireSubmissionIds,
  // design-request.ts / design-request-reader.ts — one workflow through either entrance
  designSystemPort,
  readDesignSystem,
  projectDesignSystem,
  parseDesignProjection,
  prepareDesignReconciliation,
  reconcileDesignProjection,
  writeDesignDirection,
  readGoverningDesign,
  designRecipes,
  readDesignRecipe,
  designRequestPort,
  readDesignRequests,
  readDesignWorkflow,
  startDesignRequest,
  changeDesignRequest,
  publishDesignReceipt,
  readDesignRequestReference,
  designDecisionPort,
  readDesignComparisons,
  prepareDesignDecision,
  publishDesignComparison,
  respondDesignComparison,
  submitDesignDecision,
  readDesignComparisonReference,
  waitForFeedback,
  waitForResolvedFeedback,
  // canvas-groups.ts — explicit membership and resolved dry-run reports
  CanvasGroups,
  resolveCanvasGroupRef,
  insertedItemBox,
  nodeCopyBytes,
  // routes.ts / client.ts — the typed routes and the daemon lifecycle
  ApiError,
  OPERATIONS_ROUTE,
  // Shared review artifacts, exact prepared repairs and native continuation.
  DESIGN_REVIEW_PROPERTY,
  parseDesignReviewOutput,
  parseDesignReviewObservations,
  designReviewSourceAudit,
  parseDesignReviewRun,
  parseDesignVerifierOffer,
  designReviewSemantic,
  designReviewReadings,
  readDesignReviewReference,
  readDesignReviews,
  prepareDesignReviewStart,
  prepareDesignReviewStep,
  prepareDesignVerifierOffer,
  prepareDesignReviewHandoff,
  prepareDesignReviewRepair,
  prepareDesignReviewCompletion,
  prepareDesignReviewReceipt,
  validatePreparedDesignReviewWrite,
  submitDesignReviewWrite,
  designReviewPort,
  readDesignCraft,
  checkDesignCraft,
  parseDesignCraftPacket,
  inspectDesignCraftPackage,
  exportDesignCraft,
  checkDesignCraftDirectory,
  parseDesignRepairBasis,
  validatePreparedDesignRepair,
  captureDesignRepair,
  prepareDesignRepair,
  submitDesignRepair,
  DaemonClient,
  DaemonRoutes,
  platformFetch,
  resolveBase,
  baseForCwd,
  shaOfRoot,
  // ctx.ts — which home, which canvas
  DEFAULT_MODE,
  resolveCtx,
  resolveCanvas,
  resolveCanvasRef,
  sourceContextForCanvas,
  resolveDeclared,
  matchRef,
  ensureDirBinding,
  homeAddressOf,
  readHomeRecord,
  // identity.ts / harness.ts — which actor
  HOME_CLAIM_KEY,
  adoptIdentity,
  becomeHomePerson,
  builtinHarnesses,
  claimSessionIdentity,
  findSessionIdentity,
  harnessSessions,
  harnessVars,
  harnessVarsFor,
  isBadgeUpstream,
  noIdentityHere,
  readIdentity,
  reclaimIdentity,
  requireIdentity,
  resolveExplicitIdentity,
  resolveIdentity,
  resolveOwnerActor,
  resolved,
  retireStrandedIdentities,
  writeIdentity,
  // direct.ts — speaking to a canvas's home when it lives elsewhere
  DIRECT_VAR,
  refuseDaemonVerb,
  // export.ts — backups: read a canvas out of a home, hand it back
  exportCanvases,
  exportItem,
  importExport,
  readManifest,
  exportedCanvasIds,
  wholeLog,
  // @isocan/core — the address helpers: compose, read, is-it-this-machine
  canvasUrlWithPass,
  isLoopbackBase,
  parseCanvasAddress,
} = api;

import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import "./chunk-SW7R7OKA.mjs";
import {
  DaemonClient
} from "./chunk-56WCPGE4.mjs";
import {
  readBadge
} from "./chunk-4NCCY7HN.mjs";
import "./chunk-P4JIX2QW.mjs";
import "./chunk-BR26K5XK.mjs";
import "./chunk-2RSJFP7S.mjs";
import "./chunk-WJENONKO.mjs";
import "./chunk-HHOFM2RG.mjs";
import "./chunk-4RQBBBAC.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-XFLHEMLN.mjs";
import "./chunk-62S3VUCJ.mjs";
import "./chunk-236HKTFA.mjs";
import "./chunk-VYWK2R7B.mjs";
import "./chunk-W6L3MGRM.mjs";
import "./chunk-FDPI33OU.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-BHEEXSKZ.mjs";
import {
  normalizeHomeUrl
} from "./chunk-BGD6QDP2.mjs";
import "./chunk-5NDVMWWX.mjs";
import "./chunk-GUY4UN4O.mjs";
import "./chunk-K4TDP4L5.mjs";
import "./chunk-XQT7HWLH.mjs";
import "./chunk-JYOOXWJZ.mjs";

// packages/cli/src/personal-capture.ts
async function personalCaptureOwner(clientHome, home, canvasId, actor) {
  const badge = await readBadge(clientHome, home);
  if (!badge) throw new Error("Private capture requires your existing owner credential at the canvas's authoritative home.");
  const direct = new DaemonClient(home, clientHome);
  const status = await direct.personalStatus(actor.id, void 0, canvasId);
  if (normalizeHomeUrl(status.home) !== normalizeHomeUrl(home) || ![status.source, ...status.preserved].some((source) => source?.canvasId === canvasId && source.state === "live")) {
    throw new Error("This home could not verify that the selected person owns this private canvas.");
  }
  return { badge, actor };
}
export {
  personalCaptureOwner
};

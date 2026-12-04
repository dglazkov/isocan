import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import "./chunk-WJ2S7MPK.mjs";
import {
  DaemonClient
} from "./chunk-UGUPP3OC.mjs";
import {
  readBadge
} from "./chunk-DTOISCG6.mjs";
import "./chunk-7SV2HVTY.mjs";
import "./chunk-AJUTBBNY.mjs";
import "./chunk-3FW3KZ2E.mjs";
import "./chunk-GONI2U32.mjs";
import "./chunk-4IHOXTAY.mjs";
import "./chunk-WBEINJW7.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-XFLHEMLN.mjs";
import "./chunk-62S3VUCJ.mjs";
import "./chunk-236HKTFA.mjs";
import "./chunk-LJBB7SOR.mjs";
import "./chunk-HHGJX3GQ.mjs";
import "./chunk-VZHKN2DP.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-PU7EMEH3.mjs";
import {
  normalizeHomeUrl
} from "./chunk-VDG6B63E.mjs";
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

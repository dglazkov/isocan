import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import "./chunk-S7KCSKKE.mjs";
import {
  DaemonClient
} from "./chunk-EWGXCUOF.mjs";
import {
  readBadge
} from "./chunk-IBCYM6WM.mjs";
import "./chunk-7A7WQ5MZ.mjs";
import "./chunk-X2WW52IS.mjs";
import "./chunk-BV6XDL5R.mjs";
import "./chunk-6QLRPBTC.mjs";
import "./chunk-JMACKBLQ.mjs";
import "./chunk-DDZEWN3F.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-XFLHEMLN.mjs";
import "./chunk-Y27L7MIL.mjs";
import "./chunk-236HKTFA.mjs";
import "./chunk-R6EWU6JE.mjs";
import "./chunk-KDBGI7TC.mjs";
import "./chunk-5GKGYHIT.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-WUUN7SAH.mjs";
import {
  normalizeHomeUrl
} from "./chunk-4ZGNNSK5.mjs";
import "./chunk-5NDVMWWX.mjs";
import "./chunk-GUY4UN4O.mjs";
import "./chunk-K4TDP4L5.mjs";
import "./chunk-SMGYTQAI.mjs";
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

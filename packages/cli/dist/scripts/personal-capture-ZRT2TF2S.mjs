import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import "./chunk-FVKEUHOL.mjs";
import "./chunk-QZ3BWUHZ.mjs";
import {
  DaemonClient
} from "./chunk-PNSKXUTW.mjs";
import {
  readBadge
} from "./chunk-576LNOPM.mjs";
import "./chunk-2ZAY35XO.mjs";
import "./chunk-WWHU2T7U.mjs";
import "./chunk-NFGIMBIQ.mjs";
import "./chunk-JIMWMOJF.mjs";
import "./chunk-X5LQKRUE.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-INA3JE2N.mjs";
import "./chunk-GIX4YCR3.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-5OFKO2YC.mjs";
import "./chunk-S3GVMAN5.mjs";
import "./chunk-MI6AZV54.mjs";
import "./chunk-OUU6V4OT.mjs";
import {
  normalizeHomeUrl
} from "./chunk-DPDXKYS2.mjs";
import "./chunk-7OLMWXEB.mjs";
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

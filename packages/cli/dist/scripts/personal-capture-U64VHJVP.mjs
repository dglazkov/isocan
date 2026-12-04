import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import "./chunk-IF2MAWKI.mjs";
import "./chunk-LIEOF2DE.mjs";
import {
  DaemonClient
} from "./chunk-J2QKOOJU.mjs";
import {
  readBadge
} from "./chunk-53RODQY4.mjs";
import "./chunk-2ZAY35XO.mjs";
import "./chunk-NGG5X56T.mjs";
import "./chunk-3DPTGNTI.mjs";
import "./chunk-RC5RNFPM.mjs";
import "./chunk-4G6COPOE.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-6TTKHGHH.mjs";
import "./chunk-BSBGXIZ2.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-OHTRFZKQ.mjs";
import "./chunk-BONLXE5X.mjs";
import "./chunk-CZ6R5UIM.mjs";
import "./chunk-OUU6V4OT.mjs";
import {
  normalizeHomeUrl
} from "./chunk-MLWLSWCC.mjs";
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

import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import "./chunk-N5JYPOKM.mjs";
import "./chunk-A3AQGODX.mjs";
import {
  DaemonClient
} from "./chunk-UW34FZMK.mjs";
import {
  readBadge
} from "./chunk-EKZRL4RL.mjs";
import "./chunk-2ZAY35XO.mjs";
import "./chunk-M5KRCDAP.mjs";
import "./chunk-5EWTJSR2.mjs";
import "./chunk-XNA3Y6US.mjs";
import "./chunk-B7ZXBFWS.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-PH53J2VI.mjs";
import "./chunk-T4H3DCK4.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-4K23OQG4.mjs";
import "./chunk-CU5T2U6F.mjs";
import "./chunk-FJYYI7J5.mjs";
import "./chunk-OUU6V4OT.mjs";
import {
  normalizeHomeUrl
} from "./chunk-U5L42644.mjs";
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

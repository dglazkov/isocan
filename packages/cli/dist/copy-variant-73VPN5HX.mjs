import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import {
  applyCopy,
  validateCopyPayload
} from "./chunk-E4BCEWTC.mjs";
import "./chunk-VKPGAB7X.mjs";
import "./chunk-XBCICSRJ.mjs";
import {
  readWire,
  renderWire
} from "./chunk-QUUJ4CZT.mjs";
import {
  wireCopyFile
} from "./chunk-OFPLUO72.mjs";
import "./chunk-SGXD6ULG.mjs";
import "./chunk-CL2V5CYE.mjs";
import "./chunk-VK3MKXRI.mjs";
import "./chunk-62S3VUCJ.mjs";
import "./chunk-236HKTFA.mjs";
import {
  FIDELITY_PROP
} from "./chunk-BGD6QDP2.mjs";
import "./chunk-5NDVMWWX.mjs";
import "./chunk-GUY4UN4O.mjs";
import "./chunk-K4TDP4L5.mjs";
import "./chunk-XQT7HWLH.mjs";
import "./chunk-JYOOXWJZ.mjs";

// packages/modules/wireframe/src/copy-variant.ts
function wireCopyVariant(html, edits, by, sourceId) {
  const spec = readWire(html);
  if (!spec) throw new Error("this wireframe's spec could not be read");
  const file = wireCopyFile(html, edits);
  if (!file.ok) throw new Error(file.reason);
  const next = applyCopy(spec, validateCopyPayload(spec, file.file), by);
  return { html: renderWire({ ...next, variantOf: sourceId }), properties: { [FIDELITY_PROP]: "wireframe" } };
}
export {
  wireCopyVariant
};
